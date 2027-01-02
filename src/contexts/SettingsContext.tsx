'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  applyUiThemeToDocument,
  cacheUiThemeColors,
  DEFAULT_UI_THEME_COLORS,
  readCachedUiThemeColors,
} from '@/lib/themeColors';
import { getDynamicIconUrl, getEffectiveAppIcons } from '@/lib/appIcon';
import type { BoutiquePriceAdjustments } from '@/lib/boutiquePricing';

export interface CompanySettings {
  // Identité de l'entreprise
  companyName: string;
  logoUrl: string;
  pwaIconUrl?: string;
  pwaIcon192Url?: string;
  description?: string;
  telephone?: string;
  email?: string;
  adresse?: string;

  // Configuration notifications
  notifEmailActive?: boolean;
  notifSmsActive?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPassword?: string;
  smtpFrom?: string;
  adminEmailNotif?: string;

  // Configuration stock
  seuilStockFaible?: number;
  alerteImpayeJours?: number;
  alerteAcompteJours?: number;

  // Configuration monnaie & commerce
  devise?: string;
  symboleDevise?: string;
  tvaTaux?: number;
  tvaActive?: boolean;
  /** Exige la validation admin des remises POS des vendeurs. */
  remiseValidationAdmin?: boolean;
  boutiquePriceMarkup?: number;
  boutiquePriceAdjustments?: BoutiquePriceAdjustments;

  // Configuration sécurité
  tentativesConnexionMax?: number;
  dureeSessionHeures?: number;

  // Personnalisation visuelle (Admin)
  tabColor?: string;
  buttonColor?: string;
  accentColor?: string;
  sidebarBgColor?: string;
}

const defaultSettings: CompanySettings = {
  companyName: 'SIDIBE SERVICES',
  logoUrl: '/img/logo.jpeg',
  pwaIconUrl: '/icons/icon-512x512.png',
  pwaIcon192Url: '/icons/icon-192x192.png',
  description: 'Décoration, rideaux, linge de lit, tapis et mobilier en Guinée',
  telephone: '+224 622 48 81 61',
  email: 'sidibeoumar413@gmail.com',
  adresse: 'Kankan • Siguiri • Conakry — République de Guinée',
  // Notifications
  notifEmailActive: false,
  notifSmsActive: true,
  smtpHost: '',
  smtpPort: 587,
  smtpUser: '',
  smtpPassword: '',
  smtpFrom: '',
  adminEmailNotif: '',
  // Stock
  seuilStockFaible: 5,
  alerteImpayeJours: 30,
  alerteAcompteJours: 30,
  // Monnaie
  devise: 'GNF',
  symboleDevise: 'GNF',
  tvaTaux: 18,
  tvaActive: false,
  remiseValidationAdmin: true,
  boutiquePriceMarkup: 0,
  boutiquePriceAdjustments: {},
  // Sécurité
  tentativesConnexionMax: 5,
  dureeSessionHeures: 8,
  // Personnalisation visuelle
  tabColor: DEFAULT_UI_THEME_COLORS.tabColor,
  buttonColor: DEFAULT_UI_THEME_COLORS.buttonColor,
  accentColor: DEFAULT_UI_THEME_COLORS.accentColor,
  sidebarBgColor: DEFAULT_UI_THEME_COLORS.sidebarBgColor,
};

interface SettingsContextType {
  settings: CompanySettings;
  loading: boolean;
  updateSettings: (newSettings: Partial<CompanySettings>) => Promise<boolean>;
  applySettings: (newSettings: Partial<CompanySettings>) => void;
  refreshSettings: () => Promise<void>;
  /** Couleurs appliquées uniquement au compte connecté (non sauvegardées sur le serveur). */
  saveUserColors: (colors: Partial<CompanySettings>) => void;
}

const SettingsContext = createContext<SettingsContextType>({
  settings: defaultSettings,
  loading: true,
  updateSettings: async () => false,
  applySettings: () => {},
  refreshSettings: async () => {},
  saveUserColors: () => {},
});

function readUserColors(key: string): Partial<CompanySettings> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<CompanySettings>) : null;
  } catch {
    return null;
  }
}

function pickServerColors(source: Partial<CompanySettings>): Partial<CompanySettings> {
  return {
    tabColor: source.tabColor ?? DEFAULT_UI_THEME_COLORS.tabColor,
    buttonColor: source.buttonColor ?? DEFAULT_UI_THEME_COLORS.buttonColor,
    accentColor: source.accentColor ?? DEFAULT_UI_THEME_COLORS.accentColor,
    sidebarBgColor: source.sidebarBgColor ?? DEFAULT_UI_THEME_COLORS.sidebarBgColor,
  };
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<CompanySettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const userColorKey = `sidibe_ui_theme_cache_${user?.id || 'invite'}`;
  const userColorKeyRef = useRef(userColorKey);
  const serverColorsRef = useRef<Partial<CompanySettings>>(
    pickServerColors(defaultSettings)
  );

  useEffect(() => {
    userColorKeyRef.current = userColorKey;
  }, [userColorKey]);

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.settings) {
          const base = data.settings as CompanySettings;
          serverColorsRef.current = pickServerColors(base);
          const personal = readUserColors(userColorKeyRef.current);
          const applied = personal ? { ...base, ...personal } : base;
          setSettings(applied);
          cacheUiThemeColors(base);
          applyUiThemeToDocument(applied);
        }
      }
    } catch (err) {
      console.error('Erreur chargement paramètres:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const cachedTheme = readCachedUiThemeColors();
    if (cachedTheme) {
      applyUiThemeToDocument(cachedTheme);
    } else {
      applyUiThemeToDocument(defaultSettings);
    }

    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && data.settings) {
          const base = data.settings as CompanySettings;
          serverColorsRef.current = pickServerColors(base);
          const personal = readUserColors(userColorKeyRef.current);
          const applied = personal ? { ...base, ...personal } : base;
          setSettings(applied);
          cacheUiThemeColors(base);
          applyUiThemeToDocument(applied);
        }
      })
      .catch((err) => {
        console.error('Erreur chargement paramètres:', err);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Appliquer les couleurs propres au compte lors d'un changement d'utilisateur
  useEffect(() => {
    const personal = readUserColors(userColorKey);
    if (personal) {
      applyUiThemeToDocument(personal);
      // Synchronise l'état React avec les couleurs personnelles du compte
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSettings((prev) => ({ ...prev, ...personal }));
    } else {
      const base = serverColorsRef.current;
      applyUiThemeToDocument(base);
      // Réapplique les couleurs globales si le compte n'a pas de couleurs personnelles
      setSettings((prev) => ({ ...prev, ...base }));
    }
  }, [userColorKey]);

  useEffect(() => {
    applyUiThemeToDocument({
      tabColor: settings.tabColor,
      buttonColor: settings.buttonColor,
      accentColor: settings.accentColor,
      sidebarBgColor: settings.sidebarBgColor,
    });
  }, [settings.tabColor, settings.buttonColor, settings.accentColor, settings.sidebarBgColor]);

  // Met à jour les icônes de l'onglet / écran d'accueil / manifeste dès qu'un réglage change
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const { version } = getEffectiveAppIcons(settings);

    document
      .querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]')
      .forEach((link) => {
        link.setAttribute('href', getDynamicIconUrl(192, version));
      });
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]')
      .forEach((link) => {
        link.setAttribute('href', getDynamicIconUrl(180, version));
      });
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-startup-image"]')
      .forEach((link) => {
        link.setAttribute('href', getDynamicIconUrl(512, version));
      });
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="manifest"]')
      .forEach((link) => {
        link.setAttribute('href', `/manifest.json?v=${encodeURIComponent(version)}`);
      });
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="msapplication-TileImage"]')
      .forEach((meta) => {
        meta.setAttribute('content', getDynamicIconUrl(144, version));
      });
  }, [settings.pwaIconUrl, settings.pwaIcon192Url, settings.logoUrl]);

  const applySettings = (newSettings: Partial<CompanySettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...newSettings };
      applyUiThemeToDocument(next);
      return next;
    });
  };

  const updateSettings = async (newSettings: Partial<CompanySettings>): Promise<boolean> => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSettings),
      });
      const data = await res.json();
      if (data.success && data.settings) {
        const base = data.settings as CompanySettings;
        serverColorsRef.current = pickServerColors(base);
        setSettings(base);
        cacheUiThemeColors(base);
        applyUiThemeToDocument(base);
        return true;
      }
      return false;
    } catch (err) {
      console.error('Erreur sauvegarde paramètres:', err);
      return false;
    }
  };

  const saveUserColors = (colors: Partial<CompanySettings>) => {
    const next = {
      tabColor: colors.tabColor ?? DEFAULT_UI_THEME_COLORS.tabColor,
      buttonColor: colors.buttonColor ?? DEFAULT_UI_THEME_COLORS.buttonColor,
      accentColor: colors.accentColor ?? DEFAULT_UI_THEME_COLORS.accentColor,
      sidebarBgColor: colors.sidebarBgColor ?? DEFAULT_UI_THEME_COLORS.sidebarBgColor,
    };
    try {
      window.localStorage.setItem(userColorKey, JSON.stringify(next));
    } catch {
      // ignore
    }
    setSettings((prev) => ({ ...prev, ...next }));
    applyUiThemeToDocument(next);
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        updateSettings,
        applySettings,
        refreshSettings: fetchSettings,
        saveUserColors,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
