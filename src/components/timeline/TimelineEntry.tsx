import React, { useCallback } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { RowCard, SectionHeader } from '../v2';
import { TimelineWheel } from '../v2/TimelineWheel';
import { useMyTimeline } from '../../hooks/queries/useTimeline';
import { timelineSheetStore } from '../../stores/timelineSheetStore';
import type { TimelinePath, TimelinePayload } from '../../types/regloApi';
import { timelineStackOf } from '../../utils/timelineOpen';
import { timelineRowText, weekdayShort } from '../../utils/timelineText';
import { VITA_ART } from '../../theme/vitaArt';

/**
 * Ingressi di «Il tuo percorso» (piano allievi/005, tavole giro 4):
 * - `TimelineHomeSection`: sezione «Il tuo percorso ›» con un pezzo di filo già aperto (attesa, pratica, patentato);
 * - `TimelineRowEntry`: riga-card che apre il foglio (Home teoria, Profilo).
 * Leggono la query in cache: senza dati (backend senza endpoint in produzione) non si mostrano.
 */

export const pathNow = (data: TimelinePayload | null | undefined): TimelinePath | null =>
  data?.paths.find((p) => p.items.some((i) => i.state === 'next')) ?? data?.paths[0] ?? null;

export function useOpenTimeline() {
  const router = useRouter();
  const stack = timelineStackOf(useSegments() as string[]);
  return useCallback(() => {
    timelineSheetStore.set({ viewer: 'student', title: 'Il tuo percorso' });
    router.push(`/(tabs)/${stack}/percorso` as never);
  }, [router, stack]);
}

/** C'è una timeline da mostrare (dati in cache)? Le Home decidono se la ruota prende il posto della card esame. */
export function useHasTimeline() {
  const { data } = useMyTimeline();
  const path = pathNow(data);
  return !!data && !!path && path.items.length > 0;
}

/**
 * Sezione «Il tuo percorso ›» con la ruota (fase 8, anteprima approvata 27/12): un pezzo del foglio, trascinabile,
 * il tocco apre il foglio intero. Senza timeline non c'è.
 */
export function TimelineHomeSection({ style }: { style?: StyleProp<ViewStyle> }) {
  const { data } = useMyTimeline();
  const open = useOpenTimeline();
  const path = pathNow(data);
  if (!data || !path || path.items.length === 0) return null;
  return (
    <View style={style} testID="home-timeline">
      <SectionHeader title="Il tuo percorso" onPress={open} arrowLabel="Apri il tuo percorso" />
      <View style={s.wheel}>
        <TimelineWheel path={path} now={data.now} onOpenSheet={open} />
      </View>
    </View>
  );
}

/**
 * Riga-card «Il tuo percorso». `focus`: `last` = l'ultima tappa fatta (Home teoria: l'esame sta già nella card sopra),
 * `next` = la prossima (Profilo).
 */
export function TimelineRowEntry({ focus, style }: { focus: 'last' | 'next'; style?: StyleProp<ViewStyle> }) {
  const { data } = useMyTimeline();
  const open = useOpenTimeline();
  const path = pathNow(data);
  if (!path || path.items.length === 0) return null;
  const done = path.items.filter((i) => i.state === 'done');
  const pick = focus === 'next' ? path.items.find((i) => i.state !== 'done') ?? done[done.length - 1] : done[done.length - 1];
  // Tavola g3: l'icona è quella della tappa di cui parla la riga.
  let subtitle = 'Le tappe fino alla patente';
  let icon = VITA_ART.iscrizione;
  if (pick) {
    const t = timelineRowText({ ...pick, state: pick.state === 'upcoming' ? 'next' : pick.state }, path.label);
    icon = t.icon;
    const name = t.title.charAt(0).toLowerCase() + t.title.slice(1);
    const when = pick.state !== 'done' && pick.at ? `, ${weekdayShort(pick.at).toLowerCase()} ${new Date(pick.at).getDate()}` : '';
    subtitle = pick.state === 'done' ? `Ultima tappa: ${name}` : `Prossima tappa: ${name}${when}`;
  }
  return (
    <RowCard
      icon={icon}
      title="Il tuo percorso"
      subtitle={subtitle}
      onPress={open}
      style={style}
      testID="timeline-row-entry"
    />
  );
}

const s = StyleSheet.create({
  wheel: { marginTop: 2 },
});
