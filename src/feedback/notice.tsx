import React, { useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { ToastNotice, type ToastTone } from '../components/ToastNotice';
import * as Haptics from '../utils/haptics';
import { describeProblem } from './problem';

/**
 * L'Avviso: UN solo toast per tutta l'app (design-system §5.7), montato una
 * volta nel layout radice e chiamato da ovunque con `showNotice`. Su iOS vive
 * in una `FullWindowOverlay`, la finestra sopra i fogli nativi: compare in
 * alto sotto la status bar anche con un form sheet aperto, e il foglio sotto
 * resta fermo e toccabile. L'host è montato solo finché c'è un avviso.
 *
 * Serve per ciò che si può riprovare (rifiuto del server, rete) e per le
 * conferme brevi. Ciò che chiude il flusso va nel Foglio di notizia
 * (`openNews`), gli errori di campo sotto il campo.
 */
type Notice = { id: number; text: string; tone: ToastTone };

let _notice: Notice | null = null;
let _seq = 0;
const _listeners = new Set<() => void>();
const emit = () => _listeners.forEach((fn) => fn());

const store = {
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
  get: () => _notice,
};

/** Aptica dell'avviso: «warning» per un no, niente per rete e informazioni, «success» per un sì. */
type NoticeOptions = { haptic?: 'warning' | 'success' | 'none' };

export function showNotice(text: string, tone: ToastTone = 'info', options: NoticeOptions = {}) {
  const haptic = options.haptic ?? (tone === 'danger' ? 'warning' : 'none');
  if (haptic === 'warning') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
  if (haptic === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  _notice = { id: ++_seq, text, tone };
  emit();
}

/**
 * Brutta notizia che lascia riprovare: classifica l'errore e mostra l'Avviso.
 * La rete non vibra (non è un no del server, e capita a raffica).
 */
export function showProblem(err: unknown, fallback?: string) {
  const problem = describeProblem(err, fallback);
  showNotice(problem.message, 'danger', { haptic: problem.kind === 'network' ? 'none' : 'warning' });
  return problem;
}

export function hideNotice() {
  if (!_notice) return;
  _notice = null;
  emit();
}

/** Più testo, più tempo per leggerlo (3,6 s di base). */
const durationFor = (text: string) => Math.min(6500, 3600 + Math.max(0, text.length - 60) * 35);

/** Montato una volta nel layout radice. */
export function NoticeHost() {
  const notice = useSyncExternalStore(store.subscribe, store.get);
  if (!notice) return null;
  const toast = (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <ToastNotice
        key={notice.id}
        message={notice.text}
        tone={notice.tone}
        durationMs={durationFor(notice.text)}
        onHide={() => {
          if (_notice?.id === notice.id) hideNotice();
        }}
      />
    </View>
  );
  return Platform.OS === 'ios' ? <FullWindowOverlay>{toast}</FullWindowOverlay> : toast;
}
