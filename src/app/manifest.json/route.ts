import { NextResponse } from 'next/server';
import { readSettings } from '@/lib/settingsStore';
import { getDynamicIconUrl, getEffectiveAppIcons } from '@/lib/appIcon';

export const dynamic = 'force-dynamic';

export async function GET() {
  const settings = readSettings();
  const { version } = getEffectiveAppIcons(settings);

  const icon192 = getDynamicIconUrl(192, version);
  const icon512 = getDynamicIconUrl(512, version);

  const icons = [
    { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
  ];

  const shortcutIcon = [{ src: icon192, sizes: '192x192', type: 'image/png' }];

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
