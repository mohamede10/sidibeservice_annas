'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Banknote,
  TrendingDown,
  TrendingUp,
  ArrowUpRight,
  Clock,
  CheckCircle,
  Wallet,
  RefreshCw,
  Receipt,
  Store,
  AlertTriangle,
  ArrowLeftRight,
  PieChart,
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

interface PointDeVente {
  id: number;
  nom: string;
  codeBoutique?: string;
  ville?: string;
}

interface VirementRecord {
  id: number;
  reference: string;
  dateCloture: string;
  soldeReel: number;
  totalEspeces?: number;
  ecart?: number;
  statut: string;
  notes?: string;
  pointDeVente?: { id: number; nom: string; codeBoutique?: string; ville?: string };
  utilisateur?: { id: number; nom: string };
}

interface DepenseRecord {
  id: number;
  categorie: string;
  motif: string;
  montant: number;
  modePaiement: string;
  dateDepense: string;
  beneficiaire?: string | null;
  pointDeVente?: { id: number; nom: string; codeBoutique?: string };
  utilisateur?: { id: number; nom: string } | null;
}

interface Stats {
  totalVenduEspeces: number;
  totalVenduGlobal: number;
  totalDepensesEspeces: number;
  totalVireValide: number;
  totalVireEnAttente: number;
  totalVireAnnule: number;
  differenceCaisse: number;
  soldeCaisseCentrale: number;
}

interface Benefices {
  beneficeVentes: number;
  beneficeVentesNet?: number;
  beneficeStock: number;
  valeurStockVente?: number;
  valeurStockAchat?: number;
  beneficeGlobal: number;
}

type ProfitPeriod = 'day' | 'week' | 'month' | 'year';

const PROFIT_PERIODS: Array<{ id: ProfitPeriod; label: string }> = [
  { id: 'day', label: 'Jour' },
  { id: 'week', label: 'Semaine' },
  { id: 'month', label: 'Mois' },
  { id: 'year', label: 'Année' },
];

const PROFIT_PERIOD_LABELS: Record<ProfitPeriod, string> = {
  day: "Aujourd'hui",
  week: 'Cette semaine',
  month: 'Mois en cours',
  year: 'Année en cours',
};

const EMPTY_STATS: Stats = {
  totalVenduEspeces: 0,
  totalVenduGlobal: 0,
  totalDepensesEspeces: 0,
  totalVireValide: 0,
  totalVireEnAttente: 0,
  totalVireAnnule: 0,
  differenceCaisse: 0,
  soldeCaisseCentrale: 0,
};

const STATUT_VIREMENT: Record<string, { label: string; className: string }> = {
  VALIDEE: {
    label: 'Validé',
    className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
  },
  EN_ATTENTE: {
    label: 'En attente',
    className: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
  },
  ANNULEE: {
    label: 'Annulé',
    className: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
  },
};

export default function BanqueCaissePage() {
  const { user, isAdmin, activePointVenteId, hasPermission } = useAuth();
  const { showError } = useToast();

  const [virements, setVirements] = useState<VirementRecord[]>([]);
  const [depenses, setDepenses] = useState<DepenseRecord[]>([]);
  const [stats, setStats] = useState<Stats>({ ...EMPTY_STATS });
  const [totalDepenses, setTotalDepenses] = useState(0);
  const [pointsDeVente, setPointsDeVente] = useState<PointDeVente[]>([]);
  const [benefices, setBenefices] = useState<Benefices | null>(null);
  const [profitPeriod, setProfitPeriod] = useState<ProfitPeriod>('month');
  const [filterPdv, setFilterPdv] = useState<string>(
    isAdmin && activePointVenteId ? String(activePointVenteId) : ''
  );
  const [loading, setLoading] = useState(true);

  const targetPdv = !isAdmin
    ? (user?.pointVenteId || activePointVenteId || undefined)
    : (filterPdv ? Number(filterPdv) : undefined);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const params = targetPdv ? `?pointVenteId=${targetPdv}` : '';
      const rapportParams = `?period=${profitPeriod}${targetPdv ? `&pointVenteId=${targetPdv}` : ''}`;
      const [vRes, dRes, rRes] = await Promise.all([
        fetch(`/api/virements${params}`),
        fetch(`/api/depenses${params}`),
        fetch(`/api/rapports${rapportParams}`),
      ]);
      const [vJson, dJson, rJson] = await Promise.all([vRes.json(), dRes.json(), rRes.json()]);
      if (vJson.success) {
        setVirements(vJson.virements || []);
        setStats({ ...EMPTY_STATS, ...(vJson.statistiques || {}) });
        if (Array.isArray(vJson.pointsDeVente) && vJson.pointsDeVente.length > 0) {
          setPointsDeVente(vJson.pointsDeVente);
        }
      }
      if (dJson.success) {
        setDepenses(dJson.depenses || []);
        setTotalDepenses(Number(dJson.totalMontant) || 0);
      }
      if (rJson.success) {
        setBenefices(rJson.benefices || null);
      }
    } catch (err) {
      console.error(err);
      showError('Impossible de charger les statistiques Banque & Caisse.', 'Erreur réseau');
    } finally {
      setLoading(false);
    }
  }, [targetPdv, profitPeriod, showError]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const statsVirements = useMemo(() => {
    const valides = virements.filter((v) => v.statut === 'VALIDEE');
    const enAttente = virements.filter((v) => v.statut === 'EN_ATTENTE');
    const annules = virements.filter((v) => v.statut === 'ANNULEE');
    return {
      total: virements.length,
      valides: valides.length,
      enAttente: enAttente.length,
      annules: annules.length,
      montantValide: stats.totalVireValide || valides.reduce((s, v) => s + (v.soldeReel || 0), 0),
      montantEnAttente: stats.totalVireEnAttente || enAttente.reduce((s, v) => s + (v.soldeReel || 0), 0),
      montantAnnule: stats.totalVireAnnule || annules.reduce((s, v) => s + (v.soldeReel || 0), 0),
    };
  }, [virements, stats]);

  const statsDepenses = useMemo(() => {
    const parCategorie = new Map<string, { total: number; count: number }>();
    for (const d of depenses) {
      const key = d.categorie || 'DIVERS';
      const current = parCategorie.get(key) || { total: 0, count: 0 };
      current.total += Number(d.montant) || 0;
      current.count += 1;
      parCategorie.set(key, current);
    }
    const categories = Array.from(parCategorie.entries())
      .map(([categorie, value]) => ({ categorie, ...value }))
      .sort((a, b) => b.total - a.total);

    const montantListe = depenses.reduce((s, d) => s + (Number(d.montant) || 0), 0);
    const total = Math.max(totalDepenses, montantListe);
    return {
      total,
      nombre: depenses.length,
      moyenne: depenses.length > 0 ? montantListe / depenses.length : 0,
      categories,
    };
  }, [depenses, totalDepenses]);

  const dernieresOperations = useMemo(() => {
    const items: Array<
      | { kind: 'VIREMENT'; id: string; date: string; label: string; detail: string; montant: number; statut?: string }
      | { kind: 'DEPENSE'; id: string; date: string; label: string; detail: string; montant: number; statut?: string }
    > = [];
    for (const v of virements.slice(0, 10)) {
      items.push({
        kind: 'VIREMENT',
        id: `v-${v.id}`,
        date: v.dateCloture,
        label: `Virement ${v.reference}`,
        detail: `${v.pointDeVente?.nom || 'Boutique'} • ${v.utilisateur?.nom || 'Vendeur'}`,
        montant: v.soldeReel || 0,
        statut: v.statut,
      });
    }
    for (const d of depenses.slice(0, 10)) {
      items.push({
        kind: 'DEPENSE',
        id: `d-${d.id}`,
        date: d.dateDepense,
        label: `Dépense • ${d.categorie || 'DIVERS'}`,
        detail: `${d.motif || '—'} • ${d.pointDeVente?.nom || 'Boutique'}`,
        montant: d.montant || 0,
      });
    }
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 8);
  }, [virements, depenses]);

  const kpiCards = [
    {
      label: 'Total dépenses',
      value: formatCurrency(statsDepenses.total),
      sub: `${statsDepenses.nombre} opération${statsDepenses.nombre > 1 ? 's' : ''}`,
      icon: TrendingDown,
      color: 'from-rose-500/15 to-rose-600/5 border-rose-500/25 text-rose-400',
      text: 'text-rose-400',
    },
    {
      label: 'Virements validés',
      value: formatCurrency(statsVirements.montantValide),
      sub: `${statsVirements.valides} virement${statsVirements.valides > 1 ? 's' : ''}`,
      icon: CheckCircle,
      color: 'from-emerald-500/15 to-emerald-600/5 border-emerald-500/25 text-emerald-400',
      text: 'text-emerald-400',
    },
    {
      label: 'Virements en attente',
      value: formatCurrency(statsVirements.montantEnAttente),
      sub: `${statsVirements.enAttente} en attente`,
      icon: Clock,
      color: 'from-amber-500/15 to-amber-600/5 border-amber-500/25 text-amber-400',
      text: 'text-amber-400',
    },
    {
      label: 'Virements annulés',
      value: formatCurrency(statsVirements.montantAnnule),
      sub: `${statsVirements.annules} annulé${statsVirements.annules > 1 ? 's' : ''}`,
      icon: AlertTriangle,
      color: 'from-slate-500/15 to-slate-600/5 border-slate-500/25 text-slate-300',
      text: 'text-slate-300',
    },
    {
      label: 'MONTANT CAISSE ADMIN',
      value: formatCurrency(stats.soldeCaisseCentrale),
      sub: 'Virements reçus Admin',
      icon: Wallet,
      color: 'from-amber-500/15 to-amber-600/5 border-amber-500/25 text-amber-300',
      text: 'text-amber-300',
    },
    {
      label: 'Espèces en caisse',
      value: formatCurrency(stats.differenceCaisse),
      sub: `Encaissé espèces ${formatCurrency(stats.totalVenduEspeces)} − dépenses espèces − virements`,
      icon: Banknote,
      color: 'from-sky-500/15 to-sky-600/5 border-sky-500/25 text-sky-400',
      text: 'text-sky-400',
    },
  ];

  const maxCategorie = statsDepenses.categories[0]?.total || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-3">
            <span className="p-2 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Banknote className="w-6 h-6" />
            </span>
            Banque &amp; Caisse
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Statistiques des dépenses et des virements d&apos;espèces
            {!isAdmin && user?.pointVenteNom ? ` • ${user.pointVenteNom}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {hasPermission('bank_manage') && (
            <Link
              href="/depenses"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 hover:bg-rose-500/25 text-rose-300 text-sm font-bold transition-colors"
            >
              <TrendingDown className="w-4 h-4" />
              Dépenses &amp; Charges
            </Link>
          )}
          {hasPermission('bank_view') && (
            <Link
              href="/virements"
              className="flex items-center gap-2 px-4 py-3 rounded-xl ui-btn-primary text-sm font-bold transition-all"
            >
              <ArrowUpRight className="w-4 h-4" />
              Virement
            </Link>
          )}
          <button
            onClick={fetchStats}
            title="Actualiser"
            className="p-3 rounded-2xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filtre boutique (admin) / notice boutique affectée */}
      {!isAdmin ? (
        <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 flex items-center gap-2.5">
          <Store className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>
            Boutique Affectée : <strong className="text-amber-400 font-bold">{user?.pointVenteNom || 'Ma Boutique'}</strong>. Les statistiques affichées concernent uniquement votre boutique.
          </span>
        </div>
      ) : (
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Store className="w-4 h-4 text-amber-400" />
            <span className="text-slate-300 font-semibold">Filtrer par Boutique :</span>
            <select
              value={filterPdv}
              onChange={(e) => setFilterPdv(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400 font-medium"
            >
              <option value="">Toutes les Boutiques (Global)</option>
              {pointsDeVente.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nom}
                  {b.codeBoutique ? ` (${b.codeBoutique})` : ''}
                  {b.ville ? ` • ${b.ville}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="text-slate-400">
            {pointsDeVente.length} boutique{pointsDeVente.length > 1 ? 's' : ''} • {statsVirements.total} virement{statsVirements.total > 1 ? 's' : ''} • {statsDepenses.nombre} dépense{statsDepenses.nombre > 1 ? 's' : ''}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className={`p-5 rounded-2xl border bg-gradient-to-br shadow-lg ${card.color}`}
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{card.label}</p>
              <card.icon className={`w-4 h-4 ${card.text}`} />
            </div>
            {loading ? (
              <div className="h-7 w-2/3 rounded bg-slate-800 animate-pulse" />
            ) : (
              <p className={`text-xl font-black ${card.text}`}>{card.value}</p>
            )}
            <p className="text-[11px] text-slate-400 mt-1">{card.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Bénéfices — même calcul que Rapports & Finances */}
      <div className="glass-card p-5 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Bénéfices
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Vue séparée du bénéfice vendu, du bénéfice du stock et du bénéfice total ({PROFIT_PERIOD_LABELS[profitPeriod].toLowerCase()}).
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {PROFIT_PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProfitPeriod(p.id)}
                  data-ui-tab={profitPeriod === p.id ? 'active' : 'idle'}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                    profitPeriod === p.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] px-2 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {targetPdv ? 'Boutique filtrée' : 'Toutes les boutiques'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-300">
              Bénéfice des produits vendus (reste après dépenses)
            </p>
            {loading ? (
              <div className="h-8 w-2/3 rounded bg-slate-800 animate-pulse mt-2" />
            ) : (
              <p className={`text-2xl font-black mt-2 ${(benefices?.beneficeVentesNet ?? 0) >= 0 ? 'text-blue-400' : 'text-rose-400'}`}>
                {formatCurrency(benefices?.beneficeVentesNet ?? 0)}
              </p>
            )}
            <p className="text-[11px] text-slate-400 mt-2">
              (CA ventes - coût d&apos;achat des produits vendus) - dépenses de la période.
            </p>
            {!loading && (
              <p className="text-[11px] text-slate-500 mt-1">
                Bénéfice brut ventes : {formatCurrency(benefices?.beneficeVentes ?? 0)}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
              Bénéfice des produits en stock
            </p>
            {loading ? (
              <div className="h-8 w-2/3 rounded bg-slate-800 animate-pulse mt-2" />
            ) : (
              <p className="text-2xl font-black text-amber-400 mt-2">
                {formatCurrency(benefices?.beneficeStock ?? 0)}
              </p>
            )}
            <p className="text-[11px] text-slate-400 mt-2">
              Profit potentiel si le stock actuel est vendu (prix vente - coût achat).
            </p>
            {!loading && (
              <p className="text-[11px] text-slate-500 mt-1">
                Valeur stock : {formatCurrency(benefices?.valeurStockVente ?? 0)} • Coût : {formatCurrency(benefices?.valeurStockAchat ?? 0)}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
              Bénéfice total (global)
            </p>
            {loading ? (
              <div className="h-8 w-2/3 rounded bg-slate-800 animate-pulse mt-2" />
            ) : (
              <p className={`text-2xl font-black mt-2 ${(benefices?.beneficeGlobal ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {formatCurrency(benefices?.beneficeGlobal ?? 0)}
              </p>
            )}
            <p className="text-[11px] text-slate-400 mt-2">
              Bénéfice produits en stock + bénéfice net des produits vendus (dépenses déjà déduites).
            </p>
          </div>
        </div>
      </div>

      {/* Détail statistiques */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Statistiques dépenses */}
        <div className="glass-card rounded-3xl border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <PieChart className="w-5 h-5 text-rose-400" />
              Statistiques des dépenses
            </h2>
            {hasPermission('bank_manage') && (
              <Link href="/depenses" className="text-xs font-semibold text-rose-300 hover:text-rose-200 inline-flex items-center gap-1">
                Voir les dépenses <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <p className="text-[10px] uppercase text-slate-500 font-bold">Total</p>
              <p className="text-sm font-black text-rose-400 mt-0.5">{formatCurrency(statsDepenses.total)}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <p className="text-[10px] uppercase text-slate-500 font-bold">Opérations</p>
              <p className="text-sm font-black text-white mt-0.5">{statsDepenses.nombre}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
              <p className="text-[10px] uppercase text-slate-500 font-bold">Moyenne</p>
              <p className="text-sm font-black text-amber-400 mt-0.5">{formatCurrency(statsDepenses.moyenne)}</p>
            </div>
          </div>
          {loading ? (
            <div className="h-24 rounded-xl bg-slate-800 animate-pulse" />
          ) : statsDepenses.categories.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-6">Aucune dépense enregistrée.</p>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Répartition par catégorie</p>
              {statsDepenses.categories.map((cat) => (
                <div key={cat.categorie}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300 font-semibold">{cat.categorie}</span>
                    <span className="text-slate-400">
                      {cat.count} • <strong className="text-rose-400">{formatCurrency(cat.total)}</strong>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-400"
                      style={{ width: `${maxCategorie > 0 ? Math.max(4, (cat.total / maxCategorie) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Statistiques virements */}
        <div className="glass-card rounded-3xl border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-amber-400" />
              Statistiques des virements
            </h2>
            {hasPermission('bank_view') && (
              <Link href="/virements" className="text-xs font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1">
                Voir les virements <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Validés', count: statsVirements.valides, montant: statsVirements.montantValide, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/25' },
              { label: 'En attente', count: statsVirements.enAttente, montant: statsVirements.montantEnAttente, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/25' },
              { label: 'Annulés', count: statsVirements.annules, montant: statsVirements.montantAnnule, color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/25' },
              { label: 'Total virements', count: statsVirements.total, montant: statsVirements.montantValide + statsVirements.montantEnAttente, color: 'text-sky-400', bg: 'bg-sky-500/10 border-sky-500/25' },
            ].map((item) => (
              <div key={item.label} className={`p-3 rounded-xl border ${item.bg}`}>
                <p className="text-[10px] uppercase text-slate-400 font-bold">{item.label}</p>
                <p className={`text-sm font-black mt-0.5 ${item.color}`}>{formatCurrency(item.montant)}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">{item.count} virement{item.count > 1 ? 's' : ''}</p>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">Encaissé espèces (ventes + recouvrements)</span>
            <strong className="text-emerald-400">{formatCurrency(stats.totalVenduEspeces)}</strong>
          </div>
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">Chiffre d&apos;affaires global</span>
            <strong className="text-amber-400">{formatCurrency(stats.totalVenduGlobal)}</strong>
          </div>
        </div>
      </div>

      {/* Dernières opérations */}
      <div className="glass-card rounded-3xl border border-slate-800 p-5">
        <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
          <Receipt className="w-5 h-5 text-amber-400" />
          Dernières opérations
        </h2>
        {loading ? (
          <div className="h-24 rounded-xl bg-slate-800 animate-pulse" />
        ) : dernieresOperations.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-6">Aucune opération enregistrée pour cette sélection.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Détail</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {dernieresOperations.map((op) => (
                  <tr key={op.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 text-slate-400">{formatDate(op.date)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${op.kind === 'VIREMENT' ? 'bg-amber-500/15 text-amber-400' : 'bg-rose-500/15 text-rose-400'}`}>
                        {op.kind === 'VIREMENT' ? 'Virement' : 'Dépense'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-white">{op.label}</p>
                      <p className="text-slate-500 text-[11px]">{op.detail}</p>
                    </td>
                    <td className="px-4 py-3">
                      {op.kind === 'VIREMENT' && op.statut ? (
                        <span className={`px-2 py-0.5 rounded-full font-bold ${(STATUT_VIREMENT[op.statut] || STATUT_VIREMENT.EN_ATTENTE).className}`}>
                          {(STATUT_VIREMENT[op.statut] || STATUT_VIREMENT.EN_ATTENTE).label}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-right font-black ${op.kind === 'VIREMENT' ? 'text-amber-400' : 'text-rose-400'}`}>
                      {formatCurrency(op.montant)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
