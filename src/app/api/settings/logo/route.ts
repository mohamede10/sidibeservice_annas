import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  getFallbackUploadsDir,
  getPrimaryUploadsDir,
  writeSettings,
} from '@/lib/settingsStore';
import { detectImageMime, mimeToExtension } from '@/lib/imageMime';

export const dynamic = 'force-dynamic';

const ALLOWED_EXTENSIONS: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
  'image/bmp': '.bmp',
  'image/avif': '.avif',
};

/** Sert le fichier logo uploadé dynamiquement (fonctionne aussi en mode `next start`). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawFile = searchParams.get('file');
    if (!rawFile) {
      return NextResponse.json({ success: false, error: 'Paramètre file requis' }, { status: 400 });
    }

    // Empêcher toute traversée de répertoire
    const safeName = path.basename(rawFile);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = ALLOWED_EXTENSIONS[ext] || 'application/octet-stream';

    const candidates = [
      path.join(getPrimaryUploadsDir(), safeName),
      path.join(getFallbackUploadsDir(), safeName),
    ];

    const foundPath = candidates.find((p) => fs.existsSync(p));
    if (!foundPath) {
      return NextResponse.json({ success: false, error: 'Logo introuvable' }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(foundPath);
    const detectedContentType = detectImageMime(fileBuffer, contentType);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': detectedContentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Erreur lecture logo:', error);
    return NextResponse.json({ success: false, error: 'Erreur lecture logo' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentTypeHeader = req.headers.get('content-type') || '';

    // Support optionnel JSON Data URL
    if (contentTypeHeader.includes('application/json')) {
      const body = await req.json();
      const logoDataUrl = typeof body?.logoDataUrl === 'string' ? body.logoDataUrl : '';
      if (!logoDataUrl.startsWith('data:image/')) {
        return NextResponse.json(
          { success: false, error: 'Format Data URL image invalide' },
          { status: 400 }
        );
      }
      const settings = writeSettings({ logoUrl: logoDataUrl });
      return NextResponse.json(
        {
          success: true,
          logoUrl: logoDataUrl,
          settings,
          message: 'Logo mis à jour avec succès',
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const formData = await req.formData();
    const file = formData.get('logo') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'Aucun fichier logo fourni' },
        { status: 400 }
      );
    }

    const rawExt = path.extname(file.name || '').toLowerCase();
    const mimeType = (file.type || '').toLowerCase();
    const isValidMime = mimeType.startsWith('image/');
    const isValidExt = Boolean(ALLOWED_EXTENSIONS[rawExt]);

    if (!isValidMime && !isValidExt) {
      return NextResponse.json(
        { success: false, error: 'Le fichier doit être une image valide (PNG, JPG, WEBP, SVG)' },
        { status: 400 }
      );
    }

    const ext = isValidExt ? rawExt : MIME_TO_EXT[mimeType] || '.png';
    const resolvedMime = isValidMime ? mimeType : ALLOWED_EXTENSIONS[ext] || 'image/png';
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Le fichier image sélectionné est vide' },
        { status: 400 }
      );
    }

    const detectedMime = detectImageMime(buffer, resolvedMime);
    const fileExt = mimeToExtension(detectedMime) || ext;
    const fileName = `logo_${Date.now()}${fileExt}`;
    let logoUrl = '';

    // 1. Tenter l'écriture dans public/uploads (servi via /api/settings/logo?file=...)
    try {
      const uploadsDir = getPrimaryUploadsDir();
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
      logoUrl = `/api/settings/logo?file=${encodeURIComponent(fileName)}`;
    } catch {
      // 2. Si public/ est en lecture seule (ex: Vercel), stocker en Data URL dans settings
      logoUrl = `data:${resolvedMime};base64,${buffer.toString('base64')}`;
    }

    const settings = writeSettings({ logoUrl });

    return NextResponse.json(
      {
        success: true,
        logoUrl,
        settings,
        message: 'Logo mis à jour avec succès',
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erreur lors de la mise à jour du logo';
    console.error('Erreur upload logo:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
