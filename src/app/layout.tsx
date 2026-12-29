//app_web_nextjs\src\app\layout.tsx
import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import './globals.css';
import DashboardLayout from '@/components/DashboardLayout';
import NumberInputWheelGuard from '@/components/NumberInputWheelGuard';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { readSettings } from '@/lib/settingsStore';
import { getDynamicIconUrl, getEffectiveAppIcons } from '@/lib/appIcon';

export async function generateMetadata(): Promise<Metadata> {
  // Les icônes et le manifeste doivent refléter les paramètres à chaque requête.
  await connection();
  const settings = readSettings();
  const { icon512, version } = getEffectiveAppIcons(settings);
  const iconUrl = (size: number) => getDynamicIconUrl(size, version);
  const manifestUrl = `/manifest.json?v=${encodeURIComponent(version)}`;

  return {
    title: 'Sidibe Multi-Services — Boutique & Gestion',
    description:
      'Boutique officielle et gestion commerciale Sidibe Multi-Services. Décoration, rideaux, linge de lit, tapis et mobilier en Guinée.',
    applicationName: 'Sidibe Multi-Services',
    manifest: manifestUrl,
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: 'Sidibe Multi-Services',
      startupImage: [
        {
          url: iconUrl(512),
          media: '(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2)',
        },
      ],
    },
    formatDetection: {
      telephone: false,
    },
    openGraph: {
      type: 'website',
      siteName: 'Sidibe Multi-Services',
      title: 'Sidibe Multi-Services — Boutique & Gestion',
      description: 'Boutique officielle et gestion commerciale multi-boutiques Sidibe Multi-Services',
    },
    icons: {
      icon: [
        { url: iconUrl(32), sizes: '32x32' },
        { url: iconUrl(192), sizes: '192x192' },
        { url: iconUrl(512), sizes: '512x512' },
      ],
      apple: [{ url: iconUrl(180), sizes: '180x180' }],
      shortcut: iconUrl(32),
    },
    other: {
      'msapplication-TileColor': '#090d16',
      'msapplication-TileImage': iconUrl(144),
      'mobile-web-app-capable': 'yes',
    },
  };
}

export const viewport: Viewport = {
  themeColor: '#f59e0b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isDev = process.env.NODE_ENV !== 'production';
  const swScript = `
    (function () {
      if (!('serviceWorker' in navigator)) return;
      if (${JSON.stringify(isDev)}) {
        // En développement, on retire les anciens service workers/caches qui
        // pourraient servir une ancienne icône ou un ancien manifeste.
        navigator.serviceWorker.getRegistrations()
          .then(function (regs) { regs.forEach(function (r) { r.unregister(); }); })
          .catch(function () {});
        if (window.caches && caches.keys) {
          caches.keys()
            .then(function (keys) { keys.forEach(function (k) { caches.delete(k); }); })
            .catch(function () {});
        }
        return;
      }
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js')
          .then(function (registration) {
            console.log('[PWA] Service Worker enregistré:', registration.scope);
          })
          .catch(function (error) {
            console.log('[PWA] Échec enregistrement SW:', error);
          });
      });
    })();
  `;

  return (
    <html lang="fr" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: swScript }} />
      </head>
      <body className="antialiased bg-[#090d16] text-slate-100" suppressHydrationWarning>
        <NumberInputWheelGuard />
        <AuthProvider>
          <ThemeProvider>
            <SettingsProvider>
              <ToastProvider>
                <DashboardLayout>{children}</DashboardLayout>
              </ToastProvider>
            </SettingsProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
