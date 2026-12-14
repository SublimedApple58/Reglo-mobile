import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { markerArt } from '../../road/markerArt';
import { formatHm } from '../../road/format';
import { type Sentiment } from './RoadSentiment';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';
import { ExpandableText } from './ExpandableText';
import { V2, V2_TYPE } from '../../theme/v2';

export type RoadMarkerItem = {
  key: string;
  kind: string;
  label: string;
  street: string | null;
  note?: string | null;
  sentiment?: Sentiment | null;
  /** R7: zona = tratto di N metri (null = punto). */
  extentM?: number | null;
  recordedAt: string;
};

/** Da segnalazione (riepilogo, percorso) a riga d'elenco. */
export function toMarkerItem(m: {
  id: string;
  clientId?: string;
  kind: string;
  label: string;
  street: string | null;
  note?: string | null;
  sentiment?: Sentiment | null;
  extentM?: number | null;
  recordedAt: string;
}): RoadMarkerItem {
  return {
    key: m.clientId || m.id, // = roadMarkerKey
    kind: m.kind,
    label: m.label,
    street: m.street,
    note: m.note,
    sentiment: m.sentiment ?? null,
    extentM: m.extentM ?? null,
    recordedAt: m.recordedAt,
  };
}

/**
 * Elenco segnalazioni: simbolo, etichetta, via (o nota), ora. Con
 * `onPressItem` (REG-696) ogni riga si tocca per correggerla.
 */
export function RoadMarkerList({ items, onPressItem, look }: { items: RoadMarkerItem[]; onPressItem?: (key: string) => void; look?: 'v2' }) {
  if (!items.length) return null;
  return (
    <View>
      {items.map((m, i) => (
        <RoadMarkerRow key={m.key} item={m} index={i} onPress={onPressItem} correctable={!!onPressItem} look={look} />
      ))}
    </View>
  );
}

/**
 * REG-715 — una riga di segnalazione, `memo` (FlatList del foglio «Tutte le
 * segnalazioni»). `onPress` = tocco sulla riga; `onMore` = «⋯» a destra per
 * correggerla (il tocco sulla riga resta libero, es. per la mappa).
 * `selected` = la riga della segnalazione scelta sulla mappa.
 */
export const RoadMarkerRow = React.memo(function RoadMarkerRow({
  item: m,
  index,
  onPress,
  onMore,
  selected = false,
  correctable = false,
  look,
}: {
  item: RoadMarkerItem;
  index: number;
  onPress?: (key: string) => void;
  onMore?: (key: string) => void;
  selected?: boolean;
  /** La riga intera apre la correzione (riepilogo, REG-696). */
  correctable?: boolean;
  /**
   * v2 (12/12/2026, storico e scheda allievo): riga di dettaglio alta 72 senza
   * fili, titolo 16/600, riga grigia 14 col segno in parole («Fatto bene» /
   * «Da migliorare», niente pallini verdi o rossi), ora grigia a destra.
   */
  look?: 'v2';
}) {
  void look; // piano 006 fase 3: la riga è solo v2; `look` resta per compatibilità.
  // v2 (Tiziano 12/12): niente «⋯». Toccare la riga apre il foglio
  // «Segnalazione» (come Airbnb: la riga intera è il comando), con la freccia.
  const opens = !!onMore || correctable;
  const press = opens ? (key: string) => { onPress?.(key); onMore?.(key); } : onPress;
  const mood = m.sentiment ? (m.sentiment === 'good' ? 'Fatto bene' : 'Da migliorare') : null;
  const sub = [mood, m.extentM ? `Tratto ${m.extentM} m` : null, m.street, m.note].filter(Boolean).join(' · ');
  // Ricca 7: fogli di Road di notte.
  const night = useSheetNight();
  return (
    <Pressable
      disabled={!press}
      onPress={press ? () => press(m.key) : undefined}
      style={({ pressed }) => [w.row, selected && w.selected, selected && night && n.pressed, pressed && w.pressed]}
      accessibilityRole={press ? 'button' : undefined}
      accessibilityState={onMore ? { selected } : undefined}
      accessibilityHint={opens ? 'Correggi o elimina la segnalazione' : undefined}
      testID={press ? `road-marker-row-${index}` : undefined}
    >
      <View style={w.sy}>
        <Image source={markerArt(m.kind)} style={w.img} resizeMode="contain" />
      </View>
      <View style={s.tx}>
        <Text style={[w.title, night && n.ink]} numberOfLines={1}>{m.label}</Text>
        {sub ? (
          press ? (
            // Riga che si tocca: la nota intera è nel menu / nel ripasso.
            <Text style={[w.sub, night && n.ink3]} numberOfLines={1}>{sub}</Text>
          ) : (
            <ExpandableText text={sub} numberOfLines={1} style={[w.sub, night && n.ink3]} />
          )
        ) : null}
      </View>
      <Text style={[w.time, night && n.ink3]}>{formatHm(m.recordedAt)}</Text>
      {opens ? (
        <Ionicons name="chevron-forward" size={20} color={night ? SHEET_NIGHT.ink3 : V2.ink2} />
      ) : null}
    </Pressable>
  );
});

const s = StyleSheet.create({
  tx: { flex: 1, minWidth: 0 },
});

const n = StyleSheet.create({
  ink: { color: SHEET_NIGHT.ink },
  ink2: { color: SHEET_NIGHT.ink2 },
  ink3: { color: SHEET_NIGHT.ink3 },
  sep: { borderTopColor: SHEET_NIGHT.hair },
  pressed: { backgroundColor: SHEET_NIGHT.pressed },
});

/** Altezza della riga v2 (per `getItemLayout`). */
export const MARKER_ROW_V2_H = 72;

const w = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, height: MARKER_ROW_V2_H },
  pressed: { opacity: 0.55 },
  // Riga scelta sulla mappa: un velo grigio che sborda ai lati, niente bordo.
  selected: { backgroundColor: '#F7F7F7', marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 12 },
  sy: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  img: { width: 40, height: 40 },
  title: { ...V2_TYPE.rowTitle },
  sub: { ...V2_TYPE.meta, marginTop: 3 },
  time: { ...V2_TYPE.meta, fontVariant: ['tabular-nums'] },
});
