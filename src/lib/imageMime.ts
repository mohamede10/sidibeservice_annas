// Détection du vrai type MIME d'une image à partir de son contenu.
// Certains fichiers uploadés portent une extension erronée (ex: .png contenant du JPEG),
// ce qui empêche les navigateurs d'afficher correctement favicons et icônes PWA.

export function detectImageMime(buffer: Buffer, fallback = 'application/octet-stream'): string {
  if (!buffer || buffer.length === 0) return fallback;

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return 'image/gif';
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0x01 &&
    buffer[3] === 0x00
  ) {
    return 'image/x-icon';
  }

  if (
    buffer.length >= 2 &&
    buffer[0] === 0x42 &&
    buffer[1] === 0x4d
  ) {
    return 'image/bmp';
  }

  const head = buffer.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) {
    return 'image/svg+xml';
  }

  return fallback;
}

export function mimeToExtension(mime: string): string {
  const clean = mime.split(';')[0].trim().toLowerCase();
  if (clean === 'image/png') return '.png';
  if (clean === 'image/jpeg' || clean === 'image/jpg') return '.jpg';
  if (clean === 'image/webp') return '.webp';
  if (clean === 'image/gif') return '.gif';
  if (clean === 'image/svg+xml') return '.svg';
  if (clean === 'image/x-icon' || clean === 'image/vnd.microsoft.icon') return '.ico';
  if (clean === 'image/bmp') return '.bmp';
  return '';
}
