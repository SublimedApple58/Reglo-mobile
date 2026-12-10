import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import type { IdentityDraft, SideImage } from './identityDocument';

/**
 * Flusso unico (10/12/2026) — il documento d'identità lasciato a metà: se
 * l'allievo ha già fotografato il davanti e chiude l'app prima del retro (o
 * prima di «Salva»), alla riapertura ritrova la foto e i dati già scritti.
 *
 * Le foto stanno SOLO nella cartella privata dell'app (non nel rullino), una
 * copia per faccia, e si cancellano appena il documento è salvato sul server,
 * quando si cambia tipo di documento o dopo 30 giorni.
 */
const KEY = 'reglo.dossier.identity.';
const DIR = `${FileSystem.documentDirectory ?? ''}fascicolo-bozza/`;
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

type Side = 'front' | 'back';
type Stored = { v: 1; savedAt: number; draft: Omit<IdentityDraft, 'front' | 'back'> & { front: string | null; back: string | null } };

const fileFor = (userId: string, side: Side) => `${DIR}${userId}-${side}.jpg`;

/** Copia la foto nella cartella dell'app (lo scanner scrive in una cartella temporanea). */
async function keep(userId: string, side: Side, image: SideImage | null): Promise<string | null> {
  const uri = image?.uri;
  const target = fileFor(userId, side);
  if (!uri) {
    await FileSystem.deleteAsync(target, { idempotent: true });
    return null;
  }
  if (uri === target) return target;
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => undefined);
  await FileSystem.deleteAsync(target, { idempotent: true });
  await FileSystem.copyAsync({ from: uri, to: target });
  return target;
}

/** Salva la bozza. Se non c'è niente di locale da tenere (nessuna foto nuova) non salva niente. */
export async function saveIdentityDraft(userId: string, draft: IdentityDraft): Promise<void> {
  try {
    const [front, back] = await Promise.all([keep(userId, 'front', draft.front), keep(userId, 'back', draft.back)]);
    if (!front && !back) {
      await AsyncStorage.removeItem(KEY + userId);
      return;
    }
    const stored: Stored = {
      v: 1,
      savedAt: Date.now(),
      draft: { type: draft.type, number: draft.number, expiresAt: draft.expiresAt, front, back },
    };
    await AsyncStorage.setItem(KEY + userId, JSON.stringify(stored));
  } catch {
    // La bozza è una comodità: se non si riesce a tenerla, al rientro si rifà la foto.
  }
}

/** La bozza lasciata a metà, con le sole facce il cui file c'è ancora. */
export async function loadIdentityDraft(userId: string): Promise<Pick<IdentityDraft, 'type' | 'number' | 'expiresAt'> & { front: string | null; back: string | null } | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY + userId);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    if (stored.v !== 1 || Date.now() - stored.savedAt > TTL_MS) {
      await clearIdentityDraft(userId);
      return null;
    }
    const exists = async (path: string | null) => (path && (await FileSystem.getInfoAsync(path)).exists ? path : null);
    const [front, back] = await Promise.all([exists(stored.draft.front), exists(stored.draft.back)]);
    if (!front && !back) {
      await clearIdentityDraft(userId);
      return null;
    }
    return { ...stored.draft, front, back };
  } catch {
    return null;
  }
}

export async function clearIdentityDraft(userId: string): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(KEY + userId).catch(() => undefined),
    FileSystem.deleteAsync(fileFor(userId, 'front'), { idempotent: true }).catch(() => undefined),
    FileSystem.deleteAsync(fileFor(userId, 'back'), { idempotent: true }).catch(() => undefined),
  ]);
}
