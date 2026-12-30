// Cache local des réponses GET de l'API pour permettre l'utilisation hors ligne.
// En ligne : le réseau est toujours prioritaire et met le cache à jour.
// Hors ligne / erreur réseau : la dernière réponse connue est restituée.

const API_CACHE_PREFIX = 'sidibe_api_cache_v1:';
const INSTALL_FLAG = '__sidibeOfflineFetchInstalled';
const MAX_BODY_LENGTH = 1_200_000;
const MAX_CACHE_ENTRIES = 80;

interface CachedApiResponse {
  body: string;
  status: number;
  contentType: string;
  ts: number;
}

function getSessionUserId(): string {
  try {
    const raw = window.localStorage.getItem('sidibe_user_session');
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.id ? String(parsed.id) : 'anon';
  } catch {
    return 'anon';
  }
}

export function normalizeApiCacheUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl, window.location.origin);
    ['t', '_', 'v', 'cacheBust'].forEach((param) => url.searchParams.delete(param));
    return `${url.pathname}${url.search}`;
  } catch {
    return rawUrl;
  }
}

function makeCacheKey(url: string): string {
  return `${API_CACHE_PREFIX}${getSessionUserId()}:${normalizeApiCacheUrl(url)}`;
}

function readCachedResponse(key: string): CachedApiResponse | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedApiResponse;
    if (!parsed || typeof parsed.body !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function pruneCacheIfNeeded(keepKey: string) {
  try {
    const entries: Array<{ key: string; ts: number }> = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(API_CACHE_PREFIX)) continue;
      let ts = 0;
      try {
        const parsed = JSON.parse(window.localStorage.getItem(key) || '{}') as CachedApiResponse;
        ts = Number(parsed?.ts || 0);
      } catch {
        ts = 0;
      }
      entries.push({ key, ts });
    }
    if (entries.length <= MAX_CACHE_ENTRIES) return;
    entries
      .filter((entry) => entry.key !== keepKey)
      .sort((a, b) => a.ts - b.ts)
      .slice(0, entries.length - MAX_CACHE_ENTRIES)
      .forEach((entry) => {
        try {
          window.localStorage.removeItem(entry.key);
        } catch {
          // ignore
        }
      });
  } catch {
    // ignore
  }
}

function writeCachedResponse(key: string, body: string, status: number, contentType: string) {
  if (body.length > MAX_BODY_LENGTH) return;
  const payload: CachedApiResponse = { body, status, contentType, ts: Date.now() };
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
    pruneCacheIfNeeded(key);
  } catch {
    // Quota dépassé : on nettoie les anciennes entrées puis on retente une fois
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(API_CACHE_PREFIX) && k !== key) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }
}

function buildCachedResponse(cached: CachedApiResponse): Response {
  return new Response(cached.body, {
    status: cached.status || 200,
    headers: {
      'Content-Type': cached.contentType || 'application/json',
      'X-Sidibe-Offline-Cache': '1',
    },
  });
}

export function clearOfflineApiCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(API_CACHE_PREFIX)) keysToRemove.push(key);
    }
    keysToRemove.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // ignore
  }
}

export function installOfflineFetchCache(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as Record<string, unknown>;
  if (w[INSTALL_FLAG]) return;
  w[INSTALL_FLAG] = true;

  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const method = (
      init?.method ||
      (typeof input === 'object' && input !== null && 'method' in input ? input.method : 'GET')
    ).toUpperCase();
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const isApiGet = method === 'GET' && typeof rawUrl === 'string' && rawUrl.startsWith('/api/');
    if (!isApiGet) {
      return nativeFetch(input, init);
    }

    const key = makeCacheKey(rawUrl);

    // Hors ligne : servir immédiatement le cache local s'il existe
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = readCachedResponse(key);
      if (cached) return buildCachedResponse(cached);
    }

    try {
      const response = await nativeFetch(input, init);
      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json') || contentType.includes('text/')) {
          try {
            const body = await response.clone().text();
            writeCachedResponse(key, body, response.status, contentType);
          } catch {
            // ignore : le cache ne doit jamais bloquer la réponse réseau
          }
        }
      }
      return response;
    } catch (error) {
      const cached = readCachedResponse(key);
      if (cached) return buildCachedResponse(cached);
      throw error;
    }
  };
}
