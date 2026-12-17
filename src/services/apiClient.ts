import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { ApiError, ApiResponse, ApiSuccess } from '../types/regloApi';

const DEFAULT_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://app.reglo.it/api';
// When pointing at a Vercel protection-gated deployment (e.g. staging), every
// request must carry the "Protection Bypass for Automation" header. Set only in
// the `:staging` builds; absent (and ignored) for local/prod.
const VERCEL_BYPASS = process.env.EXPO_PUBLIC_VERCEL_BYPASS;
const TOKEN_KEY = 'reglo_token';
const COMPANY_KEY = 'reglo_active_company_id';
const IS_WEB = Platform.OS === 'web';

const getWebStorage = () => {
  if (typeof window === 'undefined') return null;
  return window.localStorage;
};

const safeStorage = {
  getItem: async (key: string) => {
    try {
      if (IS_WEB) {
        return getWebStorage()?.getItem(key) ?? null;
      }
      return await SecureStore.getItemAsync(key);
    } catch (error) {
      console.warn('[Reglo] Storage get error', error);
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      if (IS_WEB) {
        getWebStorage()?.setItem(key, value);
        return;
      }
      await SecureStore.setItemAsync(key, value);
    } catch (error) {
      console.warn('[Reglo] Storage set error', error);
    }
  },
  deleteItem: async (key: string) => {
    try {
      if (IS_WEB) {
        getWebStorage()?.removeItem(key);
        return;
      }
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      console.warn('[Reglo] Storage delete error', error);
    }
  },
};

type RequestOptions = {
  method?: string;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  token?: string | null;
  companyId?: string | null;
  /** Override del timeout (default 15s); alzarlo per gli upload. */
  timeoutMs?: number;
};

export class RegloApiError extends Error {
  status?: number;
  payload?: unknown;

  constructor(message: string, status?: number, payload?: unknown) {
    super(message);
    this.name = 'RegloApiError';
    this.status = status;
    this.payload = payload;
  }
}

/* ── Global 401 listener ── */

type AuthEventListener = () => void;
const authInvalidationListeners = new Set<AuthEventListener>();

/** Subscribe to auth invalidation (401) events. Returns unsubscribe function. */
export const onAuthInvalidated = (listener: AuthEventListener) => {
  authInvalidationListeners.add(listener);
  return () => { authInvalidationListeners.delete(listener); };
};

const notifyAuthInvalidated = () => {
  authInvalidationListeners.forEach((fn) => fn());
};

/* ── REG-773: autoscuola in manutenzione ── */

/** `message` delle risposte bloccate dalla modalità manutenzione (backend). */
export const COMPANY_MAINTENANCE = 'COMPANY_MAINTENANCE';

const maintenanceListeners = new Set<AuthEventListener>();

/** Una richiesta è stata respinta perché l'autoscuola è in manutenzione. */
export const onCompanyMaintenance = (listener: AuthEventListener) => {
  maintenanceListeners.add(listener);
  return () => { maintenanceListeners.delete(listener); };
};

const notifyCompanyMaintenance = () => {
  maintenanceListeners.forEach((fn) => fn());
};

/* ── REG-981: app bloccata dalla segreteria («Blocca app») ── */

/**
 * Codice con cui il server rifiuta prenotazioni e altre azioni nuove a chi ha l'app bloccata.
 * DA CONFERMARE: il codice esatto arriva col contratto aggiornato di REG-981 (si legge in `code` o `message`).
 */
export const STUDENT_APP_BLOCKED = 'STUDENT_APP_BLOCKED';

const appBlockedListeners = new Set<AuthEventListener>();

/** Una richiesta è stata respinta perché l'app dell'allievo è bloccata: chi ascolta rilegge il fascicolo. */
export const onAppBlocked = (listener: AuthEventListener) => {
  appBlockedListeners.add(listener);
  return () => { appBlockedListeners.delete(listener); };
};

const isAppBlockedPayload = (json: unknown) => {
  if (!json || typeof json !== 'object') return false;
  const { code, message } = json as { code?: unknown; message?: unknown };
  return code === STUDENT_APP_BLOCKED || message === STUDENT_APP_BLOCKED;
};

const buildUrl = (baseUrl: string, path: string) => {
  const trimmedBase = baseUrl.replace(/\/+$/, '');
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  if (trimmedBase.endsWith('/api') && withSlash.startsWith('/api/')) {
    return `${trimmedBase}${withSlash.replace(/^\/api/, '')}`;
  }
  return `${trimmedBase}${withSlash}`;
};

const withQuery = (url: string, params?: RequestOptions['params']) => {
  if (!params) return url;
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    search.append(key, String(value));
  });
  const query = search.toString();
  if (!query) return url;
  return `${url}?${query}`;
};

const safeJson = async (response: Response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const toError = (status: number | undefined, json: ApiError | null, fallback: string) => {
  if (json?.message) return new RegloApiError(json.message, status, json);
  return new RegloApiError(fallback, status, json);
};

export const authStorage = {
  getToken: async () => safeStorage.getItem(TOKEN_KEY),
  setToken: async (token: string) => safeStorage.setItem(TOKEN_KEY, token),
  getActiveCompanyId: async () => safeStorage.getItem(COMPANY_KEY),
  setActiveCompanyId: async (companyId: string | null) => {
    if (!companyId) {
      await safeStorage.deleteItem(COMPANY_KEY);
      return;
    }
    await safeStorage.setItem(COMPANY_KEY, companyId);
  },
  clear: async () => {
    await safeStorage.deleteItem(TOKEN_KEY);
    await safeStorage.deleteItem(COMPANY_KEY);
  },
};

/**
 * REG-722: URL e intestazioni (login, autoscuola, bypass di Vercel) per
 * scaricare un file direttamente su disco (`FileSystem.downloadAsync`), senza
 * passare dal JSON.
 */
export const apiDownloadInfo = async (path: string, baseUrl = DEFAULT_BASE_URL) => {
  const token = await authStorage.getToken();
  const companyId = await authStorage.getActiveCompanyId();
  const headers: Record<string, string> = {
    ...(VERCEL_BYPASS ? { 'x-vercel-protection-bypass': VERCEL_BYPASS } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(companyId ? { 'x-reglo-company-id': companyId } : {}),
  };
  return { url: buildUrl(baseUrl, path), headers };
};

export const createApiClient = (baseUrl = DEFAULT_BASE_URL) => {
  const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
    const url = withQuery(buildUrl(baseUrl, path), options.params);
    const token = options.token ?? (await authStorage.getToken());
    const companyId = options.companyId ?? (await authStorage.getActiveCompanyId());

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(VERCEL_BYPASS
        ? {
            'x-vercel-protection-bypass': VERCEL_BYPASS,
            'x-vercel-set-bypass-cookie': 'true',
          }
        : {}),
      ...options.headers,
    };

    // FormData (upload multipart): niente Content-Type esplicito, lo imposta
    // fetch con il boundary corretto. JSON per tutto il resto.
    const isFormData = options.body instanceof FormData;
    if (options.body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    if (companyId) {
      headers['x-reglo-company-id'] = companyId;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);

    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method ?? (options.body ? 'POST' : 'GET'),
        headers,
        body:
          options.body === undefined
            ? undefined
            : isFormData
              ? (options.body as FormData)
              : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      // REG-617 — scaduto il timeout, `fetch` rifiuta con un AbortError il cui
      // messaggio e' la parola "Aborted", e le schermate la mostravano cosi'
      // com'e' ("Errore — Aborted"). Qui diventa una frase che dice cosa e'
      // successo e cosa fare; il nome dell'errore resta per chi lo ispeziona.
      if ((error as Error | null)?.name === 'AbortError') {
        throw new RegloApiError('La richiesta ha superato il tempo massimo. Riprova.');
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }

    const json = (await safeJson(response)) as ApiResponse<T> | null;

    if (json && (json as ApiError).message === COMPANY_MAINTENANCE) {
      notifyCompanyMaintenance();
    }

    if (isAppBlockedPayload(json)) {
      appBlockedListeners.forEach((fn) => fn());
    }

    if (!response.ok) {
      console.error('[Reglo API] HTTP error', response.status, json);
      if (response.status === 401) {
        notifyAuthInvalidated();
      }
      throw toError(response.status, json as ApiError | null, response.statusText);
    }

    // Risposta 200 senza un corpo leggibile (rete interrotta a metà, proxy, corpo vuoto): prima tornava `null`
    // e la schermata cadeva più avanti («Cannot read property 'token' of null»). Le risposte 204 restano vuote.
    if (json === null && response.status !== 204) {
      console.error('[Reglo API] Corpo non leggibile', response.status, response.headers.get('content-type'), path);
      throw new RegloApiError('Risposta incompleta dal server. Riprova.', response.status, null);
    }

    if (json && 'success' in json) {
      if (!json.success) {
        console.error('[Reglo API] Application error', json);
        throw toError(response.status, json as ApiError, 'Request failed');
      }
      return (json as ApiSuccess<T>).data;
    }

    return json as T;
  };

  return {
    baseUrl,
    request,
  };
};
