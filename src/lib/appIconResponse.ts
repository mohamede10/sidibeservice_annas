import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { readSettings } from '@/lib/settingsStore';
import { getEffectiveAppIcons } from '@/lib/appIcon';
import { resolveSettingsImage } from '@/lib/appIconServer';

/**
 * Construit la réponse HTTP de l'icône courante de l'application (logo ou icône PWA)
 * redimensionnée en PNG carré à la taille demandée.
 */
export async function buildAppIconResponse(
  requestedSize: number,
  versionParam: string | null
): Promise<NextResponse> {
  const rawSize = Number.isFinite(requestedSize) && requestedSize > 0 ? Math.round(requestedSize) : 512;
  const size = Math.min(Math.max(rawSize, 16), 1024);

  const settings = readSettings();
  const icons = getEffectiveAppIcons(settings);
  const primaryUrl = size <= 192 ? icons.icon192 : icons.icon512;

  const resolved =
    resolveSettingsImage(primaryUrl) ||
    resolveSettingsImage(icons.icon512) ||
    resolveSettingsImage(icons.icon192) ||
    resolveSettingsImage('/img/logo.jpeg');

  if (!resolved) {
    return NextResponse.json({ success: false, error: 'Icône introuvable' }, { status: 404 });
  }

  let outputBuffer: Buffer = resolved.buffer;
  let contentType = resolved.contentType || 'image/png';

  try {
    // Convertit toujours en PNG carré exact (les navigateurs et Windows
    // attendent des icônes PWA PNG aux dimensions déclarées).
    outputBuffer = await sharp(resolved.buffer, { animated: false })
      .rotate()
      .resize(size, size, { fit: 'cover', position: 'centre' })
      .png({ compressionLevel: 9 })
      .toBuffer();
    contentType = 'image/png';
  } catch (error) {
    console.error('Erreur redimensionnement icône PWA (fallback brut):', error);
  }

  return new NextResponse(new Uint8Array(outputBuffer), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(outputBuffer.length),
      'Cache-Control': versionParam
        ? 'public, max-age=31536000, immutable'
        : 'no-store, max-age=0',
    },
  });
}
