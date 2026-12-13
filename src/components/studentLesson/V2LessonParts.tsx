/**
 * Pezzi v2 dei fogli e della pagina «guida» dell'allievo (piano 003, tavola 90
 * approvata da Tiziano il 13/12/2026): righe di dettaglio senza fili a passo
 * 76, niente 3D nei titoli, niente arancio. Nel pagellino «Da rivedere» e
 * «Da rifinire» sono in NERO (è ciò che resta da fare), «Bene» in grigio; le
 * barre sono nere su grigio.
 */
import React, { memo } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Face, IconButton, ListRow } from '../v2';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { scoreWord } from '../../utils/studentLessons';
import type { AutoscuolaAppointmentWithRelations } from '../../types/regloApi';
import { openInMaps, placeCoords } from './LessonSheetParts';

type Location = AutoscuolaAppointmentWithRelations['location'];

/** Titolo di sezione 18/600, a destra un numero o una frase in grigio. */
export const SectionHead = memo(function SectionHead({ title, right, first }: { title: string; right?: string | null; first?: boolean }) {
  return (
    <View style={[s.secHead, first && s.secFirst]}>
      <Text style={s.secTitle} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      {right ? <Text style={s.secRight}>{right}</Text> : null}
    </View>
  );
});

/** Una voce del pagellino: nome, parola (e data), scala a segmenti. */
export const ScoreRow = memo(function ScoreRow({
  label,
  score,
  scaleMax,
  date,
}: {
  label: string;
  score: number;
  scaleMax: number;
  /** «10 nov»: solo in «Come stai andando». */
  date?: string | null;
}) {
  const word = scoreWord(score, scaleMax);
  const todo = word !== 'Bene';
  const total = Math.min(5, Math.max(1, scaleMax));
  const filled = Math.round((score / scaleMax) * total);
  return (
    <View style={s.row} accessibilityLabel={`${label}: ${word}`}>
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[s.sub, todo && s.subTodo]} numberOfLines={1}>
          {date ? `${word} · ${date}` : word}
        </Text>
      </View>
      <View style={s.bars}>
        {Array.from({ length: total }, (_, k) => (
          <View key={k} style={[s.bar, k < filled && s.barOn]} />
        ))}
      </View>
    </View>
  );
});

/** Istruttore: volto 48, nome, riga grigia, telefono nel tondo grigio 40. */
export const PersonRow = memo(function PersonRow({
  person,
  subtitle,
}: {
  person: AutoscuolaAppointmentWithRelations['instructor'];
  subtitle: string;
}) {
  const name = person?.name ?? 'Da assegnare';
  const phone = person?.phone;
  return (
    <View style={[s.row, s.center]}>
      <Face userId={person?.userId ?? person?.id} name={name} size={ab(48)} />
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={1}>
          {name}
        </Text>
        <Text style={s.sub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {phone ? (
        <IconButton
          icon="call-outline"
          label={`Chiama ${name}`}
          onPress={() => Linking.openURL(`tel:${phone}`).catch(() => null)}
          testID="lesson-call"
        />
      ) : null}
    </View>
  );
});

/** Il luogo come riga di dettaglio: con le coordinate la riga intera apre Mappe. */
export const PlaceRow = memo(function PlaceRow({ location, subtitle }: { location: Location; subtitle?: string | null }) {
  const coords = placeCoords(location);
  const address = location?.isPrecise ? location.address : null;
  return (
    <ListRow
      icon="pin"
      label={location?.name ?? "Sede dell'autoscuola"}
      subtitle={subtitle ?? address ?? 'Punto di ritrovo'}
      onPress={coords ? () => openInMaps(location) : undefined}
      chevron={!!coords}
      testID="lesson-place"
    />
  );
});

const s = StyleSheet.create({
  secHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: ab(12), marginTop: ab(26), marginBottom: ab(2) },
  secFirst: { marginTop: ab(8) },
  secTitle: { ...V2_TYPE.sectionTitle, flex: 1 },
  secRight: { ...V2_TYPE.meta },
  // Le misure delle righe di dettaglio v2 (`ListRow` in `ListSection detail`): 16 sopra e sotto, 16 fra le parti.
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: ab(16), gap: ab(16) },
  center: { alignItems: 'center' },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.rowDetail, color: V2.ink },
  sub: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
  subTodo: { color: V2.ink },
  bars: { flexDirection: 'row', gap: 4, marginTop: ab(8) },
  bar: { width: ab(22), height: 6, borderRadius: 3, backgroundColor: V2.line },
  barOn: { backgroundColor: V2.ink },
});
