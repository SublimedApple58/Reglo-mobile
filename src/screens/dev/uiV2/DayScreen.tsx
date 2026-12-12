import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { V2, V2_GAP, V2_GUTTER, V2_HEADER_INSET, V2_ICON_BUTTON, V2_THUMB, V2_TYPE } from '../../../theme/v2';
import { FadeInView, IconButton, RowCard } from '../../../components/v2';
import { V2_FONT } from '../../../theme/fonts';
import { RouteArt } from './RouteArt';
import { DEMO_META, DemoLesson, fetchLessons, lessonsKey, useLocal, withLocal } from './data';

/** Binario della timeline: cerchio del giorno 30, poi 12 pt fino alla card. */
const RAIL = 30;

/**
 * La giornata come la timeline di «Viaggio» di Airbnb (§V2.0): testata con il
 * tondo grigio «indietro» e il titolo da 26 al centro; a sinistra il binario
 * (giorno sopra, numero nel cerchio grigio, tratteggio grigio fra le righe),
 * a destra una riga-card bianca per guida (miniatura del percorso 64 con
 * raggio 12, nome, orario e luogo). Card bianche con ombra = si aprono con un
 * push nativo, mai con lo zoom (§V2.6 punto 6).
 */
export function UiV2DayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const local = useLocal();
  // Dalla cache della lista: niente fetch qui.
  const q = useQuery({ queryKey: lessonsKey, queryFn: fetchLessons, staleTime: 5 * 60_000, meta: DEMO_META });
  const lessons = useMemo(
    () => (q.data ?? []).map((l) => withLocal(l, local)).filter((l) => l.day === 'oggi').sort((a, b) => a.start.localeCompare(b.start)),
    [q.data, local],
  );

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <IconButton icon="arrow-back" onPress={() => router.back()} label="Indietro" style={s.back} />
        <Text style={s.title} accessibilityRole="header">
          Oggi
        </Text>
      </View>
      <FadeInView style={{ flex: 1 }}>
        <FlatList
          data={lessons}
          keyExtractor={(l) => l.id}
          renderItem={({ item, index }) => <TimelineRow lesson={item} first={index === 0} last={index === lessons.length - 1} />}
          contentContainerStyle={{ paddingTop: 20, paddingBottom: insets.bottom + 40 }}
        />
      </FadeInView>
    </View>
  );
}

const TimelineRow = React.memo(function TimelineRow({ lesson, first, last }: { lesson: DemoLesson; first: boolean; last: boolean }) {
  const router = useRouter();
  return (
    <View style={s.row}>
      <View style={s.rail}>
        <Dashes hidden={first} />
        {first ? (
          <View style={s.day}>
            <Text style={s.dayName}>ven</Text>
            <View style={s.dayCircle}>
              <Text style={s.dayNum}>12</Text>
            </View>
          </View>
        ) : (
          <View style={s.dot} />
        )}
        <Dashes hidden={last} />
      </View>
      <RowCard
        style={s.card}
        thumb={<RouteArt route={lesson.route} map={lesson.map} width={V2_THUMB.row} height={V2_THUMB.row} />}
        title={lesson.student}
        subtitle={`${lesson.start}–${lesson.end} · ${lesson.place}${lesson.due ? `\n${lesson.due} € da pagare` : ''}`}
        onPress={() => router.push({ pathname: '/dev/ui-v2-guida', params: { id: lesson.id } })}
      />
    </View>
  );
});

/** Tratteggio grigio del binario (Viaggio: #EBEBEB, trattini corti). */
function Dashes({ hidden }: { hidden: boolean }) {
  return (
    <View style={s.dashes}>
      {hidden ? null : (
        // In posizione assoluta: il tratteggio segue l'altezza della card, non la impone.
        <View style={s.dashCol}>
          {Array.from({ length: 24 }, (_, i) => (
            <View key={i} style={s.dash} />
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  header: { height: V2_ICON_BUTTON + 8, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: V2_HEADER_INSET, top: 4 },
  title: { ...V2_TYPE.title },
  row: { flexDirection: 'row', paddingHorizontal: V2_GUTTER, gap: V2_GAP },
  rail: { width: RAIL, alignItems: 'center' },
  dashes: { flex: 1, width: 1.5, overflow: 'hidden' },
  dashCol: { position: 'absolute', top: 0, left: 0, gap: 3 },
  dash: { width: 1.5, height: 3, backgroundColor: V2.line },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: '#DDDDDD', marginVertical: 4 },
  day: { alignItems: 'center', gap: 4, marginVertical: 4 },
  dayName: { ...V2_TYPE.caption, fontSize: 12, lineHeight: 16 },
  dayCircle: { width: RAIL, height: RAIL, borderRadius: RAIL / 2, backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: V2_FONT.semibold, fontSize: 14, color: V2.ink2, fontVariant: ['tabular-nums'] },
  card: { flex: 1, marginBottom: V2_GAP },
});
