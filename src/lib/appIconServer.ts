import fs from 'fs';
import path from 'path';
import { getFallbackUploadsDir, getPrimaryUploadsDir, resolvePublicDir } from './settingsStore';
import { detectImageMime } from './imageMime';

export interface ResolvedIconFile {
  buffer: Buffer;
  contentType: string;
}

function readIfExists(filePath: string): Buffer | null {
  try {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
  } catch {
    // ignore
  }
  return null;
}

function decodeDataUrl(url: string): ResolvedIconFile | null {
  const match = url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  try {
    const declared = match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0) return null;
    return { buffer, contentType: detectImageMime(buffer, declared) };
  } catch {
    return null;
  }
}

function resolveUploadedFile(fileName: string): ResolvedIconFile | null {
  const safeName = path.basename(fileName);
  if (!safeName) return null;
  const candidates = [
    path.join(getPrimaryUploadsDir(), safeName),
    path.join(getFallbackUploadsDir(), safeName),
  ];
  for (const candidate of candidates) {
    const buffer = readIfExists(candidate);
    if (buffer) {
      return { buffer, contentType: detectImageMime(buffer, 'application/octet-stream') };
    }
  }
  return null;
}

function resolvePublicFile(publicPath: string): ResolvedIconFile | null {
  const clean = publicPath.split('?')[0].split('#')[0];
  const relative = clean.replace(/^\/+/, '');
  if (!relative || relative.includes('..')) return null;
  const buffer = readIfExists(path.join(resolvePublicDir(), relative));
  if (!buffer) return null;
  return { buffer, contentType: detectImageMime(buffer, 'application/octet-stream') };
}

/**
 * Résout une URL d'image de paramètres (route API upload, data URL ou fichier public)
 * et renvoie son contenu binaire + le vrai type MIME.
 */
export function resolveSettingsImage(url: string): ResolvedIconFile | null {
  if (!url) return null;

  if (url.startsWith('data:image/')) {
    return decodeDataUrl(url);
  }

  try {
    const parsed = new URL(url, 'http://localhost');
    const fileParam = parsed.searchParams.get('file');
    if (
      fileParam &&
      (parsed.pathname === '/api/settings/logo' || parsed.pathname === '/api/settings/pwa-icon')
    ) {
      return resolveUploadedFile(fileParam) || resolvePublicFile('/img/logo.jpeg');
    }
    if (parsed.pathname.startsWith('/api/settings/logo') || parsed.pathname.startsWith('/api/settings/pwa-icon')) {
      if (fileParam) return resolveUploadedFile(fileParam);
    }
    if (parsed.pathname.startsWith('/api/settings/app-icon')) {
      return null; // évite une récursion sur la route dynamique
    }
    return resolvePublicFile(parsed.pathname);
  } catch {
    return null;
  }
}

export function resolveMimeForSettingsImage(url: string): string {
  if (url.startsWith('data:image/')) {
    const match = url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
    if (match) {
      const buffer = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
      return detectImageMime(buffer, match[1].toLowerCase());
    }
    return 'image/png';
  }
  const resolved = resolveSettingsImage(url);
  if (resolved?.contentType && resolved.contentType !== 'application/octet-stream') {
    return resolved.contentType;
  }
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}
