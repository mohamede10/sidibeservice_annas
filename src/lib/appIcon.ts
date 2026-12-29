// Résolution centralisée de l'icône de l'application (logo / icône PWA).
// Utilisé côté client et côté serveur : aucun import Node ici.

export const DEFAULT_COMPANY_LOGO = '/img/logo.jpeg';
export const DEFAULT_PWA_ICON_512 = '/icons/icon-512x512.png';
export const DEFAULT_PWA_ICON_192 = '/icons/icon-192x192.png';

export interface AppIconSettings {
  logoUrl?: string;
  pwaIconUrl?: string;
  pwaIcon192Url?: string;
}

export interface EffectiveAppIcons {
  icon192: string;
  icon512: string;
  /** Version courte dérivée des URLs pour forcer le rechargement du cache navigateur. */
  version: string;
}

function isCustomPwaIcon(url?: string, defaultUrl?: string): boolean {
  return Boolean(url && url !== defaultUrl);
}

function makeVersion(icon192: string, icon512: string): string {
  const raw = `${icon192}|${icon512}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

/**
 * Icône effective de l'application :
 * 1. icône PWA dédiée si elle a été personnalisée ;
 * 2. sinon le logo de l'entreprise (qui est le logo par défaut) ;
 * 3. sinon l'icône PWA par défaut.
 */
export function getEffectiveAppIcons(settings: AppIconSettings): EffectiveAppIcons {
  const customPwa512 = isCustomPwaIcon(settings.pwaIconUrl, DEFAULT_PWA_ICON_512)
    ? settings.pwaIconUrl
    : '';
  const customPwa192 = isCustomPwaIcon(settings.pwaIcon192Url, DEFAULT_PWA_ICON_192)
    ? settings.pwaIcon192Url
    : '';
  const logo = settings.logoUrl || DEFAULT_COMPANY_LOGO;

  const icon512 = customPwa512 || customPwa192 || logo || DEFAULT_PWA_ICON_512;
  const icon192 = customPwa192 || customPwa512 || logo || DEFAULT_PWA_ICON_192;

  return {
    icon192,
    icon512,
    version: makeVersion(icon192, icon512),
  };
}

/** URL du route handler dynamique servant l'icône courante (favicon, apple-touch, etc.). */
export function getDynamicIconUrl(size: number, version: string): string {
  return `/api/settings/app-icon/${size}?v=${encodeURIComponent(version)}`;
}
