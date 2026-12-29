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
  '.svg': 'image/svg+xml',
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
};

/** Sert un fichier d'icône PWA enregistré dans public/uploads (ou repli tmp). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawFile = searchParams.get('file');
    if (!rawFile) {
      return NextResponse.json({ success: false, error: 'Paramètre file requis' }, { status: 400 });
    }

    const safeName = path.basename(rawFile);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = ALLOWED_EXTENSIONS[ext] || 'application/octet-stream';

    const candidates = [
      path.join(getPrimaryUploadsDir(), safeName),
      path.join(getFallbackUploadsDir(), safeName),
    ];
    const foundPath = candidates.find((p) => fs.existsSync(p));
    if (!foundPath) {
      return NextResponse.json({ success: false, error: 'Icône introuvable' }, { status: 404 });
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
    console.error('Erreur lecture icône PWA:', error);
    return NextResponse.json({ success: false, error: 'Erreur lecture icône PWA' }, { status: 500 });
  }
}

function saveIconDataUrl(dataUrl: unknown, prefix: string): string {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw new Error('Format Data URL image invalide');
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Format Data URL image invalide');
  }
  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) {
    throw new Error("L'icône est vide");
  }
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error("L'icône ne doit pas dépasser 8 Mo");
  }

  const detectedMime = detectImageMime(buffer, mime);
  const ext = mimeToExtension(detectedMime) || MIME_TO_EXT[mime] || '.png';
  const fileName = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}${ext}`;

  try {
    const uploadsDir = getPrimaryUploadsDir();
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
    return `/api/settings/pwa-icon?file=${encodeURIComponent(fileName)}`;
  } catch {
    return dataUrl;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { icon512DataUrl, icon192DataUrl } = body || {};

    if (!icon512DataUrl || !icon192DataUrl) {
      return NextResponse.json(
        { success: false, error: 'Les icônes 512x512 et 192x192 sont obligatoires' },
        { status: 400 }
      );
    }

    const pwaIconUrl = saveIconDataUrl(icon512DataUrl, 'pwa-icon-512');
    const pwaIcon192Url = saveIconDataUrl(icon192DataUrl, 'pwa-icon-192');

    // L'icône de l'application et le logo de l'entreprise restent synchronisés :
    // partout où le logo est affiché (sidebar, header, login, boutique, PDF...)
    // la nouvelle icône apparaît immédiatement.
    const settings = writeSettings({ pwaIconUrl, pwaIcon192Url, logoUrl: pwaIconUrl });

    return NextResponse.json(
      {
        success: true,
        pwaIconUrl,
        pwaIcon192Url,
        settings,
        message: 'Icône PWA mise à jour avec succès',
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erreur lors de la mise à jour de l'icône PWA";
    console.error('Erreur upload icône PWA:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
