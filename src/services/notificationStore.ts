import * as SecureStore from 'expo-secure-store';
import { NotificationItem, PersistedNotification } from '../types/notifications';

const STORE_KEY_PREFIX = 'reglo_notifications_inbox';
const LEGACY_READ_KEY = 'reglo_read_notification_ids';
const LEGACY_SEEN_KEY = 'reglo_seen_accepted_swap_ids';
const MAX_AGE_DAYS = 30;

let _activeUserId: string | null = null;

/** Set the current user ID — call on login/switch. Scopes the inbox per-user. */
export const setInboxUserId = (userId: string | null) => {
  _activeUserId = userId;
};

const getStoreKey = () =>
  _activeUserId ? `${STORE_KEY_PREFIX}_${_activeUserId}` : STORE_KEY_PREFIX;

const isExpired = (item: PersistedNotification): boolean => {
  const age = Date.now() - new Date(item.receivedAt).getTime();
  if (age > MAX_AGE_DAYS * 86_400_000) return true;
  const expiresAt = item.data?.expiresAt;
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) return true;
  return false;
};

export const loadInbox = async (): Promise<PersistedNotification[]> => {
  try {
    const raw = await SecureStore.getItemAsync(getStoreKey());
    if (!raw) return [];
    const items = JSON.parse(raw) as PersistedNotification[];
    return items.filter((i) => !isExpired(i));
  } catch {
    return [];
  }
};

export const saveInbox = async (items: PersistedNotification[]): Promise<void> => {
  try {
    await SecureStore.setItemAsync(getStoreKey(), JSON.stringify(items));
  } catch {
    // silent
  }
};

/**
 * Chiave di una riga: le offerte (scambio, lista d'attesa) arrivano da due
 * strade, le offerte vive dell'app (id = id dell'offerta) e il recupero del
 * server (`swap_<id>`, `waitlist_<id>`). Stessa offerta = stessa riga
 * (piano 008: «… lascia una guida» compariva due volte).
 */
const rowKey = (item: { kind: string; id: string; data?: unknown }) => {
  if (item.kind === 'swap' || item.kind === 'waitlist') {
    const offerId = (item.data as { id?: string } | undefined)?.id ?? item.id.replace(/^(swap|waitlist)_/, '');
    return `${item.kind}_${offerId}`;
  }
  return item.id;
};

/**
 * Ora della riga: quella vera se c'è (recupero dal server = `createdAt`,
 * offerta = `sentAt`, guida presa = `acceptedAt`), altrimenti adesso. Prima ogni riga nuova prendeva
 * l'ora d'apertura della casella.
 */
const arrivedAt = (api: NotificationItem | PersistedNotification, now: string) => {
  const given = (api as PersistedNotification).receivedAt;
  if (given) return given;
  const d = api.data as { sentAt?: string; acceptedAt?: string } | undefined;
  const at = d?.acceptedAt ?? d?.sentAt;
  return typeof at === 'string' && at ? at : now;
};

export const mergeFromApi = (
  existing: PersistedNotification[],
  apiItems: (NotificationItem | PersistedNotification)[],
): PersistedNotification[] => {
  const map = new Map<string, PersistedNotification>();
  for (const item of existing) {
    const key = rowKey(item);
    const prev = map.get(key);
    // Doppioni già salvati: resta la riga più vecchia, letta se una delle due lo era.
    if (prev) {
      map.set(key, {
        ...(prev.receivedAt <= item.receivedAt ? prev : item),
        read: prev.read || item.read,
        dismissed: prev.dismissed || item.dismissed,
      });
    } else {
      map.set(key, item);
    }
  }
  const now = new Date().toISOString();
  for (const api of apiItems) {
    const key = rowKey(api);
    const prev = map.get(key);
    if (prev) {
      // Aggiorna i dati (le due strade ne portano di diversi: si uniscono) ma tiene letta/tolta/ora.
      // Ora vera dal server più vecchia di quella salvata (righe salvate prima della correzione): vince la vera.
      const given = (api as PersistedNotification).receivedAt;
      map.set(key, {
        ...prev,
        receivedAt: given && given < prev.receivedAt ? given : prev.receivedAt,
        data: { ...(prev.data as object), ...(api.data as object) } as PersistedNotification['data'],
        kind: api.kind,
      } as PersistedNotification);
    } else {
      map.set(key, {
        kind: api.kind,
        id: api.id,
        data: api.data,
        receivedAt: arrivedAt(api, now),
        read: false,
        dismissed: false,
      } as PersistedNotification);
    }
  }
  return [...map.values()].filter((i) => !isExpired(i));
};

export const markRead = (
  items: PersistedNotification[],
  id: string,
): PersistedNotification[] =>
  items.map((i) => (i.id === id ? { ...i, read: true } : i));

export const markAllRead = (
  items: PersistedNotification[],
): PersistedNotification[] =>
  items.map((i) => (i.read ? i : { ...i, read: true }));

export const dismissItem = (
  items: PersistedNotification[],
  id: string,
): PersistedNotification[] =>
  items.map((i) => (i.id === id ? { ...i, dismissed: true } : i));

/**
 * One-time migration: read legacy keys, apply to inbox, then delete them.
 */
export const migrateLegacyKeys = async (
  inbox: PersistedNotification[],
): Promise<PersistedNotification[]> => {
  let updated = inbox;
  try {
    const readRaw = await SecureStore.getItemAsync(LEGACY_READ_KEY);
    if (readRaw) {
      const readIds = new Set(JSON.parse(readRaw) as string[]);
      updated = updated.map((i) =>
        readIds.has(i.id) ? { ...i, read: true } : i,
      );
      await SecureStore.deleteItemAsync(LEGACY_READ_KEY);
    }
  } catch {
    // silent
  }
  try {
    const seenRaw = await SecureStore.getItemAsync(LEGACY_SEEN_KEY);
    if (seenRaw) {
      await SecureStore.deleteItemAsync(LEGACY_SEEN_KEY);
    }
  } catch {
    // silent
  }
  return updated;
};
