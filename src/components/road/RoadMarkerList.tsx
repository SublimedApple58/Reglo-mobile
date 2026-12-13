import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { markerArt } from '../../road/markerArt';
import { formatHm } from '../../road/format';
import { SentimentBadge, type Sentiment } from './RoadSentiment';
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
  const v2 = look === 'v2';
  // v2 (Tiziano 12/12): niente «⋯». Toccare la riga apre il foglio
  // «Segnalazione» (come Airbnb: la riga intera è il comando), con la freccia.
  const opens = v2 && (!!onMore || correctable);
  const press = opens ? (key: string) => { onPress?.(key); onMore?.(key); } : onPress;
  const mood = v2 && m.sentiment ? (m.sentiment === 'good' ? 'Fatto bene' : 'Da migliorare') : null;
  const sub = [mood, m.extentM ? `Tratto ${m.extentM} m` : null, m.street, m.note].filter(Boolean).join(' · ');
  // Ricca 7: fogli di Road di notte.
  const night = useSheetNight();
  return (
    <Pressable
      disabled={!press}
      onPress={press ? () => press(m.key) : undefined}
      style={({ pressed }) => v2 ? [w.row, selected && w.selected, selected && night && n.pressed, pressed && w.pressed] : [s.row, index > 0 && s.sep, index > 0 && night && n.sep, selected && s.selected, selected && night && n.pressed, pressed && (night ? n.pressed : s.pressed)]}
      accessibilityRole={press ? 'button' : undefined}
      accessibilityState={onMore ? { selected } : undefined}
      accessibilityHint={correctable || opens ? 'Correggi o elimina la segnalazione' : onMore ? 'Mostra sulla mappa' : undefined}
      testID={press ? `road-marker-row-${index}` : undefined}
    >
      <View style={v2 ? w.sy : s.sy}>
        <Image source={markerArt(m.kind)} style={v2 ? w.img : s.img} resizeMode="contain" />
        {m.sentiment && !v2 ? <SentimentBadge sentiment={m.sentiment} size={19} style={s.sg} /> : null}
      </View>
      <View style={s.tx}>
        <Text style={v2 ? [w.title, night && n.ink] : [s.title, night && n.ink]} numberOfLines={1}>{m.label}</Text>
        {sub ? (
          press ? (
            // Riga che si tocca: la nota intera è nel menu / nel ripasso.
            <Text style={v2 ? [w.sub, night && n.ink3] : [s.sub, night && n.ink3]} numberOfLines={1}>{sub}</Text>
          ) : (
            <ExpandableText text={sub} numberOfLines={1} style={v2 ? [w.sub, night && n.ink3] : [s.sub, night && n.ink3]} />
          )
        ) : null}
      </View>
      <Text style={v2 ? [w.time, night && n.ink3] : [s.time, night && n.ink3]}>{formatHm(m.recordedAt)}</Text>
      {opens ? (
        <Ionicons name="chevron-forward" size={20} color={night ? SHEET_NIGHT.ink3 : V2.ink2} />
      ) : onMore ? (
        <Pressable
          onPress={() => onMore(m.key)}
          hitSlop={8}
          style={({ pressed }) => [s.more, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Correggi «${m.label}»`}
          testID={`road-marker-more-${index}`}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={v2 ? V2.ink : night ? SHEET_NIGHT.ink3 : '#6A6A6A'} />
        </Pressable>
      ) : null}
    </Pressable>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 58 },
  pressed: { opacity: 0.6 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(60,60,67,0.18)' },
  // Riga scelta: un velo grigio che sborda di 10 pt ai lati (niente bordo, niente colore).
  selected: { backgroundColor: 'rgba(17,17,17,0.05)', marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 14, borderTopColor: 'transparent' },
  // Clay v2: l'icona 3D sta sul bianco, niente riquadro grigio.
  sy: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  img: { width: 34, height: 34 },
  sg: { position: 'absolute', right: -5, bottom: -5 },
  tx: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '500', color: '#222222', letterSpacing: -0.2 },
  sub: { fontSize: 13, fontWeight: '400', color: '#6A6A6A', marginTop: 1 },
  time: { fontSize: 14, fontWeight: '400', color: '#6A6A6A', fontVariant: ['tabular-nums'] },
  more: { width: 32, height: 32, marginRight: -6, alignItems: 'center', justifyContent: 'center' },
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
