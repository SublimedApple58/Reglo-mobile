import React from 'react';

import { ClaySegmented, type SegmentOption } from './clay/ClaySegmented';

export type PresenceValue = 'present' | 'absent';

/**
 * Tinte tenui della presenza, le stesse della web (`LessonPresence`, REG-824):
 * verde su «Presente», rosa su «Assente». Unica eccezione al bianco e nero dei
 * controlli, decisa da Tiziano (REG-825).
 */
export const PRESENCE_TONE = {
  present: { bg: '#E6F4EA', ink: '#1C6A3B', rim: 'rgba(28,106,59,0.10)', glow: 'rgba(28,106,59,0.35)' },
  absent: { bg: '#FBE9E8', ink: '#A5322B', rim: 'rgba(165,50,43,0.10)', glow: 'rgba(165,50,43,0.35)' },
} as const;

/**
 * REG-825 — IL selettore della presenza (foglio «Guida», guide di gruppo):
 * è il segmentato condiviso (`ClaySegmented`, trascinabile) con le tinte della
 * presenza e lo stato «da segnare» (nessuna voce scelta). La scelta vale solo
 * sulla risposta del BE (`deferred`): al rilascio il cursore resta sulla voce,
 * attenuato e con lo spinner, e torna indietro se la scrittura non va.
 */
export function PresenceSwitch({
  value,
  busy,
  disabled,
  compact,
  onPick,
  testID = 'presence',
}: {
  value: PresenceValue | null;
  /** Voce in attesa della risposta del BE. */
  busy?: PresenceValue | null;
  disabled?: boolean;
  /** 36 pt (righe dei partecipanti) invece di 42. */
  compact?: boolean;
  onPick: (next: PresenceValue) => void;
  testID?: string;
}) {
  const options: Array<SegmentOption<PresenceValue>> = [
    { value: 'present', label: 'Presente', accessibilityLabel: 'Segna presente', tone: PRESENCE_TONE.present, testID: `${testID}-present` },
    { value: 'absent', label: 'Assente', accessibilityLabel: 'Segna assente', tone: PRESENCE_TONE.absent, testID: `${testID}-absent` },
  ];
  return (
    <ClaySegmented
      options={options}
      value={value}
      onChange={onPick}
      busy={busy ?? null}
      deferred
      disabled={disabled || !!busy}
      height={compact ? 36 : 42}
      pad={3}
      itemWidth={compact ? 96 : 92}
      fontSize={compact ? 14 : 14.5}
      testID={testID}
    />
  );
}
