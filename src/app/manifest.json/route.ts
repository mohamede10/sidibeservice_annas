import { NextResponse } from 'next/server';
import { readSettings } from '@/lib/settingsStore';

export const dynamic = 'force-dynamic';

function iconType(url: string): string {
  const clean = url.split('?')[0].toLowerCase();
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}

const DEFAULT_ICONS = [
  { src: '/icons/icon-72x72.png', sizes: '72x72', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-96x96.png', sizes: '96x96', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-128x128.png', sizes: '128x128', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-144x144.png', sizes: '144x144', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-152x152.png', sizes: '152x152', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
  { src: '/icons/icon-384x384.png', sizes: '384x384', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
];

export async function GET() {
  const settings = readSettings();
  const icon512 = settings.pwaIconUrl || '/icons/icon-512x512.png';
  const icon192 = settings.pwaIcon192Url || '/icons/icon-192x192.png';
  const isCustom = icon512 !== '/icons/icon-512x512.png' || icon192 !== '/icons/icon-192x192.png';

  const icons = isCustom
    ? [
        { src: icon192, sizes: '192x192', type: iconType(icon192), purpose: 'any maskable' },
        { src: icon512, sizes: '512x512', type: iconType(icon512), purpose: 'any maskable' },
      ]
    : DEFAULT_ICONS;

  const shortcutIcon = [{ src: icon192, sizes: '192x192', type: iconType(icon192) }];

  const manifest = {
    name: 'Sidibe Multi-Services',
    short_name: 'Sidibe Services',
    description:
      "Boutique en ligne & application officielle de Sidibe Multi-Services. Décoration d'intérieur, rideaux luxueux, draps & parures de lit, tapis et mobilier en Guinée.",
    id: '/boutique',
    start_url: '/boutique?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#090d16',
    theme_color: '#f59e0b',
    lang: 'fr',
    categories: ['shopping', 'business', 'lifestyle'],
    icons,
    shortcuts: [
      {
        name: 'Boutique en ligne',
        short_name: 'Boutique',
        description: 'Explorer le catalogue et commander',
        url: '/boutique',
        icons: shortcutIcon,
      },
      {
        name: 'Point de Vente (POS)',
        short_name: 'Caisse',
        description: 'Ouvrir la caisse enregistreuse',
        url: '/pos',
        icons: shortcutIcon,
      },
      {
        name: 'Ventes du jour',
        short_name: 'Ventes',
        description: 'Voir les ventes du jour',
        url: '/ventes',
        icons: shortcutIcon,
      },
      {
        name: 'Catalogue & Stock',
        short_name: 'Produits',
        description: 'Gérer le catalogue de produits',
        url: '/produits',
        icons: shortcutIcon,
      },
    ],
    screenshots: [
      {
        src: '/img/design2.png',
        sizes: '1080x1920',
        type: 'image/png',
        form_factor: 'narrow',
        label: 'Boutique Sidibe Multi-Services sur mobile',
      },
      {
        src: '/img/design3.png',
        sizes: '1920x1080',
        type: 'image/png',
        form_factor: 'wide',
        label: 'Boutique Sidibe Multi-Services sur ordinateur',
      },
    ],
    prefer_related_applications: false,
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
