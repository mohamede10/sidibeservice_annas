import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getActorId } from '@/lib/actor';

const STATUTS_ATTENTE = ['EN_ATTENTE_REMISE', 'REMISE_A_CORRIGER'];

function statutDepuisMontants(montantPaye: number, montantRestant: number): string {
  if (montantRestant <= 0) return 'PAYE';
  return montantPaye > 0 ? 'PARTIEL' : 'IMPAYE';
}

export async function GET() {
  try {
    const ventes = await prisma.vente.findMany({
      where: { statutPaiement: { in: STATUTS_ATTENTE } },
      include: {
        client: { select: { id: true, nom: true, telephone: true } },
        vendeur: { select: { id: true, nom: true } },
        pointVente: { select: { id: true, nom: true, codeBoutique: true } },
        lignes: true,
        factures: true,
      },
      orderBy: { dateVente: 'desc' },
      take: 200,
    });
    return NextResponse.json({ success: true, ventes });
  } catch (error) {
    console.error('Erreur API remises GET:', error);
    return NextResponse.json({ success: false, error: 'Erreur chargement remises' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const id = parseInt(String(body?.id ?? ''), 10);
    const action = String(body?.action ?? '').toUpperCase();

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ success: false, error: 'Vente requise' }, { status: 400 });
    }
    if (!['APPROUVER', 'RENVOYER', 'CORRIGER', 'ANNULER'].includes(action)) {
      return NextResponse.json({ success: false, error: 'Action invalide' }, { status: 400 });
    }

    const vente = await prisma.vente.findUnique({
      where: { id },
      include: {
        client: true,
        vendeur: true,
        pointVente: true,
        lignes: true,
        factures: true,
      },
    });
    if (!vente) {
      return NextResponse.json({ success: false, error: 'Vente introuvable' }, { status: 404 });
    }
    if (!STATUTS_ATTENTE.includes(vente.statutPaiement)) {
      return NextResponse.json(
        { success: false, error: "Cette vente n'est pas en attente de remise" },
        { status: 400 }
      );
    }

    const acteur = getActorId(request);

    if (action === 'ANNULER') {
      await prisma.vente.update({
        where: { id },
        data: {
          statutPaiement: 'ANNULEE',
          montantRestant: 0,
          notes: `${vente.notes || ''}\n[REMISE REFUSÉE ET VENTE ANNULÉE le ${new Date().toLocaleString('fr-FR')}]`.trim(),
        },
      });
      await prisma.facture.updateMany({
        where: { venteId: id },
        data: { statut: 'ANNULEE' },
      });
      return NextResponse.json({ success: true, message: 'La vente a été annulée.' });
    }

    if (action === 'RENVOYER') {
      await prisma.vente.update({
        where: { id },
        data: {
          statutPaiement: 'REMISE_A_CORRIGER',
          notes: `${vente.notes || ''}\n[REMISE RENVOYÉE AU VENDEUR le ${new Date().toLocaleString('fr-FR')}]`.trim(),
        },
      });
      return NextResponse.json({
        success: true,
        message: 'La vente a été renvoyée au vendeur pour une nouvelle remise.',
      });
    }

    // APPROUVER (admin, remise éventuellement modifiée) ou CORRIGER (vendeur) :
    // on recalcule les montants puis on finalise stock / dette / statut.
    const remiseSaisie = body?.remise !== undefined ? Number(body.remise) : Number(vente.remise);
    const remise = Math.min(
      Math.max(0, Number.isFinite(remiseSaisie) ? Math.round(remiseSaisie) : 0),
      Math.max(0, Number(vente.sousTotal) || 0)
    );
    const total = Math.max(0, Math.round(Number(vente.sousTotal) || 0) - remise);
    const montantPaye = Math.min(Math.max(0, Number(vente.montantPaye) || 0), total);
    const montantRestant = Math.max(0, total - montantPaye);
    const statutFinal = statutDepuisMontants(montantPaye, montantRestant);
    const pvId = vente.pointVenteId ?? 1;

    await prisma.$transaction(async (tx) => {
      await tx.vente.update({
        where: { id },
        data: {
          remise,
          total,
          montantPaye,
          montantRestant,
          statutPaiement: statutFinal,
          notes: `${vente.notes || ''}\n[REMISE ${action === 'APPROUVER' ? 'VALIDÉE' : 'CORRIGÉE'} le ${new Date().toLocaleString('fr-FR')}]`.trim(),
        },
      });

      // Le stock n'avait pas été touché pendant l'attente : déduction unique ici.
      for (const ligne of vente.lignes) {
        if (!ligne.varianteId || !(Number(ligne.quantite) > 0)) continue;
        const qte = Number(ligne.quantite);

        const stockPoint = await tx.stockParPoint.findUnique({
          where: {
            varianteId_pointDeVenteId: {
              varianteId: ligne.varianteId,
              pointDeVenteId: pvId,
            },
          },
        });

        const variante = await tx.produitVariante.findUnique({
          where: { id: ligne.varianteId },
          select: { quantiteStock: true },
        });

        const stockGlobalAvant = Number(variante?.quantiteStock) || 0;
        const stockGlobalApres = Math.max(0, stockGlobalAvant - qte);
        if (variante) {
          await tx.produitVariante.update({
            where: { id: ligne.varianteId },
            data: { quantiteStock: stockGlobalApres },
          });
        }

        let stockBoutiqueAvant = stockGlobalAvant;
        if (stockPoint) {
          stockBoutiqueAvant = Number(stockPoint.quantite) || 0;
          await tx.stockParPoint.update({
            where: { id: stockPoint.id },
            data: { quantite: Math.max(0, stockBoutiqueAvant - qte) },
          });
        }

        await tx.stockMouvement.create({
          data: {
            varianteId: ligne.varianteId,
            pointDeVenteId: pvId,
            typeMouvement: 'VENTE',
            quantite: -qte,
            stockAvant: stockBoutiqueAvant,
            stockApres: Math.max(0, stockBoutiqueAvant - qte),
            motif: `Validation remise facture ${vente.reference}`,
            referenceDoc: vente.reference,
            utilisateurId: acteur,
          },
        });
      }

      // Dette client sur le reste à payer (non comptabilisée pendant l'attente).
      if (vente.clientId && montantRestant > 0) {
        await tx.client.update({
          where: { id: vente.clientId },
          data: { soldeDette: { increment: montantRestant } },
        });
      }

      await tx.facture.updateMany({
        where: { venteId: id },
        data: {
          totalFacture: total,
          remise,
          statut: statutFinal === 'PAYE' ? 'PAYEE' : 'IMPAYEE',
        },
      });
    }, { maxWait: 20000, timeout: 45000 });

    return NextResponse.json({
      success: true,
      message: `Remise de ${remise} GNF enregistrée. Facture validée (${statutFinal}).`,
      statutPaiement: statutFinal,
    });
  } catch (error: unknown) {
    console.error('Erreur traitement remise:', error);
    const message = error instanceof Error ? error.message : 'Erreur traitement remise';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
