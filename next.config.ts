import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const DAY_SECONDS = 24 * 60 * 60;

const withPWA = withPWAInit({
  dest: "public",
  register: true,
  sw: "sw.js",
  // En développement, public/dev-sw.js fournit le support hors ligne ;
  // en production, next-pwa génère public/sw.js avec le précache et les fallbacks.
  disable: process.env.NODE_ENV === "development" && process.env.ENABLE_PWA !== "true",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  cacheStartUrl: true,
  dynamicStartUrl: true,
  dynamicStartUrlRedirect: "/boutique",
  fallbacks: {
    document: "/~offline",
  },
  publicExcludes: [
    "!icons/**/*",
    "!manifest.json",
    // Captures marketing lourdes : inutiles pour le fonctionnement hors ligne
    "!img/design*.png",
  ],
  workboxOptions: {
    skipWaiting: true,
    clientsClaim: true,
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      // API : réseau d'abord, cache local ensuite (données consultables hors ligne)
      {
        urlPattern: /\/api\/.*/i,
        handler: "NetworkFirst",
        options: {
          cacheName: "sidibe-api-v2",
          networkTimeoutSeconds: 4,
          expiration: {
            maxEntries: 300,
            maxAgeSeconds: 7 * DAY_SECONDS,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
      // Assets Next.js (JS/CSS) : réseau d'abord pour rester à jour, cache hors ligne
      {
        urlPattern: /\/_next\/static\/.*/i,
        handler: "NetworkFirst",
        options: {
          cacheName: "sidibe-static-v2",
          networkTimeoutSeconds: 3,
          expiration: {
            maxEntries: 400,
            maxAgeSeconds: 30 * DAY_SECONDS,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
      // Images, polices et icônes
      {
        urlPattern: /\.(?:png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|eot)(?:\?.*)?$/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "sidibe-media-v2",
          expiration: {
            maxEntries: 300,
            maxAgeSeconds: 30 * DAY_SECONDS,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
      // Pages, navigations et requêtes RSC Next.js
      {
        urlPattern: /^https?.*/i,
        handler: "NetworkFirst",
        options: {
          cacheName: "sidibe-pages-v2",
          networkTimeoutSeconds: 5,
          expiration: {
            maxEntries: 200,
            maxAgeSeconds: 30 * DAY_SECONDS,
          },
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
    ],
  },
});

const nextConfig: NextConfig = {
  turbopack: {},
  async redirects() {
    return [
      { source: '/dashboard/admin', destination: '/', permanent: false },
      { source: '/dashboard', destination: '/', permanent: false },
    ];
  },
  async rewrites() {
    // Les URLs d'icônes classiques renvoient toujours l'icône courante (logo/icône PWA).
    return {
      beforeFiles: [
        { source: '/favicon.ico', destination: '/api/settings/app-icon/32' },
        { source: '/favicon-32x32.png', destination: '/api/settings/app-icon/32' },
        { source: '/apple-touch-icon.png', destination: '/api/settings/app-icon/180' },
        { source: '/apple-touch-icon-precomposed.png', destination: '/api/settings/app-icon/180' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default withPWA(nextConfig);
