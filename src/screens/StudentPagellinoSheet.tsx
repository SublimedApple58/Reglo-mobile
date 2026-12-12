import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Cascade, CascadeItem, FormSheet } from '../components/v2';
import { studentPagellinoStore } from '../stores/studentPagellinoStore';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import { evaluationLevelDate, type StudentEvaluationLevel } from '../utils/evaluationSheet';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));
/** «oggi», «ieri», «il 4 nov». */
const onDay = (d: string) => (d === 'oggi' || d === 'ieri' ? d : `il ${d}`);

/**
 * Foglio «Pagellino» del dettaglio allievo (design system v2, 12/12/2026):
 * modellato sulla sezione delle valutazioni di un alloggio Airbnb. In alto il
 * voto complessivo grande e la distribuzione dei livelli (barre sottili nere
 * su grigio, come «Valutazione complessiva»); poi le voci col voto, la barra,
 * la data dell'ultimo voto in grigio e, solo se era diverso, il voto di prima
 * («Prima 5/5, il 20 ott»).
 * Niente icone sulle voci (Tiziano 12/12): le voci le scrive e rinomina
 * l'autoscuola e non hanno una chiave stabile, quindi nessuna icona sicura. Niente stelle gialle né etichette «da allenare»:
 * le voci vanno dalla più debole, e la barra più corta lo dice da sola.
 */
export function StudentPagellinoSheet() {
  const data = useSyncExternalStore(studentPagellinoStore.subscribe, studentPagellinoStore.get);
  const levels = data?.levels;
  const items = levels
    ? [...levels.items].sort((a, b) => a.score / a.scaleMax - b.score / b.scaleMax)
    : [];
  const max = levels?.scaleMax ?? null;
  // Distribuzione: quante voci a ogni livello (solo con una scala unica).
  const dist = max
    ? Array.from({ length: max }, (_, i) => max - i).map((v) => ({ v, n: items.filter((it) => it.score === v).length }))
    : [];

  return (
    <Cascade pending={!data}>
      <FormSheet testID="student-pagellino-sheet">
        {levels ? (
          <>
            <CascadeItem index={0} style={s.hero}>
              <Text style={s.big} accessibilityLabel={levels.average != null ? `Livello ${fmt(levels.average)} su ${max}` : undefined}>
                {levels.average != null ? levels.average.toFixed(1).replace('.', ',') : '—'}
              </Text>
              <Text style={s.title} accessibilityRole="header">Pagellino</Text>
            </CascadeItem>

            {dist.length ? (
              <CascadeItem index={1} style={s.dist}>
                <Text style={s.distTitle}>Livelli delle voci</Text>
                {dist.map(({ v, n }) => (
                  <View key={v} style={s.distRow}>
                    <Text style={s.distNum}>{v}</Text>
                    <View style={s.track}>
                      <View style={[s.fill, { width: `${items.length ? (n / items.length) * 100 : 0}%` }]} />
                    </View>
                  </View>
                ))}
              </CascadeItem>
            ) : null}

            <View style={s.items}>
              {items.map((item, i) => (
                <CascadeItem key={item.itemId} index={i + 2}>
                  <ItemRow item={item} prev={data?.history.get(item.itemId)?.[1]} />
                </CascadeItem>
              ))}
            </View>
          </>
        ) : null}
      </FormSheet>
    </Cascade>
  );
}

function ItemRow({
  item,
  prev,
}: {
  item: StudentEvaluationLevel;
  prev: { score: number; scaleMax: number; at: string | null } | undefined;
}) {
  const date = evaluationLevelDate(item.lastAt);
  return (
    <View
      style={s.row}
      accessible
      accessibilityLabel={`${item.label}: ${item.score} su ${item.scaleMax}${date ? `, ultimo voto ${date}` : ''}`}
    >
      <View style={s.rowBody}>
        <View style={s.rowHead}>
          <Text style={s.rowTitle} numberOfLines={2}>{item.label}</Text>
          <Text style={s.rowValue}>{item.score}/{item.scaleMax}</Text>
        </View>
        <View style={[s.track, s.rowTrack]}>
          <View style={[s.fill, { width: `${(item.score / item.scaleMax) * 100}%` }]} />
        </View>
        {date ? <Text style={s.rowSub}>Ultimo voto {onDay(date)}</Text> : null}
        {/* Il voto di prima solo se era diverso: altrimenti non aggiunge niente. */}
        {prev && prev.score !== item.score ? (
          <Text style={s.past}>
            Prima {prev.score}/{prev.scaleMax}{prev.at ? `, ${onDay(evaluationLevelDate(prev.at))}` : ''}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const BAR = ab(4);
/** Il grigio del binario delle barre di Airbnb (set 5). */
const BAR_TRACK = '#E3E3E3';

const s = StyleSheet.create({
  // Testa come le valutazioni di Airbnb: numero grande al centro, titolo, riga grigia.
  hero: { alignItems: 'center', paddingTop: ab(8) },
  big: { fontFamily: V2_FONT.semibold, fontSize: ab(56), lineHeight: ab(64), letterSpacing: -1.5, color: V2.ink },
  title: { ...V2_TYPE.headline, fontSize: ab(22), lineHeight: ab(26), marginTop: ab(4), textAlign: 'center' },
  dist: { marginTop: ab(32) },
  distTitle: { ...V2_TYPE.meta, color: V2.ink, marginBottom: ab(8) },
  // Passo 12 come le barre di «Valutazione complessiva» (set 5).
  distRow: { flexDirection: 'row', alignItems: 'center', gap: ab(8), height: ab(12) },
  distNum: { ...V2_TYPE.footnote, fontSize: ab(12), width: ab(10), color: V2.ink },
  track: { flex: 1, height: BAR, borderRadius: BAR / 2, backgroundColor: BAR_TRACK, overflow: 'hidden' },
  fill: { height: BAR, borderRadius: BAR / 2, backgroundColor: V2.ink },
  items: { marginTop: ab(32) },
  // Righe di dettaglio (§2.1) senza icona: titolo 16/600, grigio sotto, niente fili.
  row: { paddingVertical: ab(16) },
  rowBody: { flex: 1 },
  rowHead: { flexDirection: 'row', alignItems: 'flex-start', gap: ab(12) },
  rowTitle: { ...V2_TYPE.rowTitle, flex: 1 },
  rowValue: { ...V2_TYPE.rowTitle },
  rowTrack: { flex: 0, marginTop: ab(10) },
  rowSub: { ...V2_TYPE.rowDetail, marginTop: ab(8) },
  past: { ...V2_TYPE.meta, marginTop: ab(4) },
});
