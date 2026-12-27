import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TimelineItem, TimelinePath } from '../../types/regloApi';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { monthKey, monthLabel, timelineOpens, timelineRowText, weekdayShort } from '../../utils/timelineText';
import { RowCard } from './RowCard';

/**
 * «Il tuo percorso» (piano allievi/005, tavole giro 4 = fonte di verità): un solo filo, senza titoli.
 * - fatta con data: tondo grigio pieno col giorno; prossima: tondo lime; futura con data: tondo vuoto;
 * - senza data: pallino (grigio pieno = fatta prima di Reglo, lime col bordo bianco = la prossima, vuoto = futura);
 * - seconda tappa dello stesso giorno: pallino piccolo, il giorno non si ripete (come Airbnb);
 * - filo pieno fino alla prossima, tratteggiato dopo; i mesi come divisori discreti.
 * Righe a misura FISSA (`TIMELINE_ROW_H`, `TIMELINE_MONTH_H`): `getItemLayout` esatto, apertura sulla prossima
 * tappa senza salti, righe in memo con props stabili.
 */

export const TIMELINE_ROW_H = ab(92);
export const TIMELINE_MONTH_H = ab(34);
const COL = ab(30);
const SPINE = '#DDDDDD';
const DASH = '#D4D4D4';
/** Per la ruota della Home (`TimelineWheel`), che disegna il filo da sé sotto le stesse righe. */
export const TIMELINE_COL = COL;
export const TIMELINE_SPINE = SPINE;
export const TIMELINE_DASH = DASH;
const DATED_C = ab(52);
const SAME_C = ab(44);
const DOT_C = ab(46);

type Line = 'none' | 'solid' | 'dash';
type Marker = 'past' | 'next' | 'future' | 'same' | 'dotPast' | 'dotNext' | 'dotFuture';

export type TimelineRow =
  | { type: 'month'; key: string; label: string; line: Line }
  | { type: 'item'; key: string; item: TimelineItem; marker: Marker; above: Line; below: Line };

/** Righe del filo: mesi, tappe e i tratti di filo sopra e sotto ogni segno (calcolati una volta, non a ogni disegno). */
export function buildTimelineRows(items: TimelineItem[], now: string, { months = true } = {}): TimelineRow[] {
  const nextIdx = items.findIndex((i) => i.state === 'next');
  // Tratto fra la tappa i e la i+1: pieno finché si arriva alla prossima, tratteggiato dopo.
  const link = (i: number): Line => (i < 0 || i >= items.length - 1 ? 'none' : nextIdx >= 0 && i >= nextIdx ? 'dash' : 'solid');
  const rows: TimelineRow[] = [];
  let lastMonth: string | null = null;
  let lastDay: string | null = null;
  items.forEach((item, i) => {
    if (item.at) {
      const mk = monthKey(item.at);
      if (months && mk !== lastMonth) {
        rows.push({ type: 'month', key: `m-${mk}-${i}`, label: monthLabel(item.at, now), line: link(i - 1) });
        lastMonth = mk;
      }
    }
    const day = item.at ? item.at.slice(0, 10) : null;
    let marker: Marker;
    if (item.at && day === lastDay) marker = 'same';
    else if (item.at) marker = item.state === 'done' ? 'past' : item.state === 'next' ? 'next' : 'future';
    else marker = item.state === 'done' ? 'dotPast' : item.state === 'next' ? 'dotNext' : 'dotFuture';
    lastDay = day;
    rows.push({ type: 'item', key: item.id, item, marker, above: link(i - 1), below: link(i) });
  });
  return rows;
}

/**
 * Le tre tappe dell'anteprima. `around` (Home): l'ultima fatta, la prossima, quella dopo. `goal` (dettaglio staff,
 * scelta B): l'ultima fatta, la prossima e il traguardo.
 */
export function previewItems(items: TimelineItem[], focus: 'around' | 'goal' = 'around'): TimelineItem[] {
  if (focus === 'goal') {
    const firstTodo = items.findIndex((i) => i.state !== 'done');
    if (firstTodo < 0) return items.slice(-3);
    const picked = [items[firstTodo - 1], items[firstTodo], items[items.length - 1]].filter(Boolean);
    return picked.filter((i, k) => picked.findIndex((j) => j.id === i.id) === k);
  }
  const next = items.findIndex((i) => i.state === 'next');
  if (next >= 0) {
    const start = Math.max(0, Math.min(next - 1, items.length - 3));
    return items.slice(start, start + 3);
  }
  const firstTodo = items.findIndex((i) => i.state !== 'done');
  // Tutto fatto (patentato): le ultime tre. In attesa (tocca all'autoscuola, nessuna «prossima»): le due fatte e la prima che viene.
  if (firstTodo < 0) return items.slice(-3);
  const start = Math.max(0, firstTodo - 2);
  return items.slice(start, start + 3);
}

/** Dove aprire il foglio: la riga prima della prossima tappa (la si vede sopra, c'è altro); patentato: in fondo. */
export function openingIndex(rows: TimelineRow[]): number {
  const next = rows.findIndex((r) => r.type === 'item' && (r.marker === 'next' || r.marker === 'dotNext'));
  if (next < 0) return Math.max(0, rows.length - 1);
  return Math.max(0, next - 2);
}

export const timelineRowHeight = (r: TimelineRow) => (r.type === 'month' ? TIMELINE_MONTH_H : TIMELINE_ROW_H);

export function timelineLayout(rows: TimelineRow[]) {
  const offsets: number[] = [];
  let y = 0;
  for (const r of rows) {
    offsets.push(y);
    y += timelineRowHeight(r);
  }
  return (_: unknown, index: number) => ({ length: timelineRowHeight(rows[index]), offset: offsets[index], index });
}

function Wire({ kind, top, height }: { kind: Line; top: number; height: number }) {
  if (kind === 'none' || height <= 0) return null;
  if (kind === 'solid') return <View style={[s.wire, { top, height }]} />;
  // Tratteggio disegnato a trattini (un bordo tratteggiato su un lato solo su iOS non è affidabile).
  const n = Math.max(1, Math.floor(height / 6));
  return (
    <View style={[s.dashWrap, { top, height }]}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={s.dash} />
      ))}
    </View>
  );
}

function MarkerView({ marker, at }: { marker: Marker; at: string | null }) {
  if (marker === 'past' || marker === 'next' || marker === 'future') {
    return (
      <>
        <View style={s.wdWrap}>
          <Text style={[s.wd, marker === 'next' && s.wdNext]}>{at ? weekdayShort(at) : ''}</Text>
        </View>
        <View style={[s.num, marker === 'past' && s.numPast, marker === 'next' && s.numNext, marker === 'future' && s.numFuture]}>
          <Text style={[s.numText, marker === 'next' && s.numTextNext, marker === 'future' && s.numTextFuture]}>
            {at ? new Date(at).getDate() : ''}
          </Text>
        </View>
      </>
    );
  }
  if (marker === 'same') return <View style={s.miniDot} />;
  if (marker === 'dotNext') return <View style={s.dotNext} />;
  return <View style={marker === 'dotPast' ? s.dotPast : s.dotFuture} />;
}

export const centerOf = (m: Marker) => (m === 'past' || m === 'next' || m === 'future' ? DATED_C : m === 'same' ? SAME_C : DOT_C);

/** Una riga del filo. Props stabili (riga, etichetta della patente, callback fissate da chi chiama): memo vero. */
export const TimelineRowView = memo(function TimelineRowView({
  row,
  licenseLabel,
  onOpen,
  onRowPress,
  canOpen,
}: {
  row: TimelineRow;
  licenseLabel: string;
  /** Si apre davvero? (la prima guida solo se l'appuntamento c'è): senza, niente chevron. */
  canOpen?: (item: TimelineItem) => boolean;
  /** Tocco su una tappa che si apre (esami, prima guida): chevron e foglio sopra. */
  onOpen?: (item: TimelineItem) => void;
  /** Anteprime: il tocco sulle altre righe apre il foglio intero (nessun chevron). */
  onRowPress?: () => void;
}) {
  if (row.type === 'month') {
    return (
      <View style={s.month}>
        <Wire kind={row.line} top={0} height={TIMELINE_MONTH_H} />
        <Text style={s.monthText}>{row.label}</Text>
      </View>
    );
  }
  const { item, marker } = row;
  const text = timelineRowText(item, licenseLabel);
  const opens = !!onOpen && timelineOpens(item) && (canOpen ? canOpen(item) : true);
  const c = centerOf(marker);
  const card = (
    <RowCard
      icon={text.icon}
      title={text.title}
      subtitle={text.subtitle}
      muted={text.muted}
      onPress={opens ? () => onOpen?.(item) : undefined}
      testID={`timeline-${item.id}`}
    />
  );
  return (
    <View style={s.row}>
      <View style={s.col}>
        <Wire kind={row.above} top={0} height={c} />
        <Wire kind={row.below} top={c} height={TIMELINE_ROW_H - c} />
        <MarkerView marker={marker} at={item.at} />
      </View>
      <View style={s.cardCol}>
        {!opens && onRowPress ? (
          <Pressable onPress={onRowPress} accessibilityRole="button" accessibilityLabel={`${text.title}, apri il percorso`}>
            {card}
          </Pressable>
        ) : (
          card
        )}
      </View>
    </View>
  );
});

/** Anteprima di tre tappe (Home attesa, pratica, patentato; dettaglio staff). Nessun mese, stesso filo del foglio. */
export function TimelinePreview({
  path,
  now,
  onOpenSheet,
  onOpen,
  canOpen,
  focus = 'around',
}: {
  path: TimelinePath;
  now: string;
  onOpenSheet?: () => void;
  onOpen?: (item: TimelineItem) => void;
  canOpen?: (item: TimelineItem) => boolean;
  focus?: 'around' | 'goal';
}) {
  const rows = React.useMemo(
    () => buildTimelineRows(previewItems(path.items, focus), now, { months: false }),
    [path.items, now, focus],
  );
  return (
    <View>
      {rows.map((r) => (
        <TimelineRowView key={r.key} row={r} licenseLabel={path.label} onOpen={onOpen} canOpen={canOpen} onRowPress={onOpenSheet} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { height: TIMELINE_ROW_H, flexDirection: 'row', gap: ab(12) },
  col: { width: COL },
  cardCol: { flex: 1, paddingTop: ab(6) },
  wire: { position: 'absolute', left: COL / 2 - 0.75, width: 1.5, backgroundColor: SPINE },
  dashWrap: { position: 'absolute', left: COL / 2 - 0.75, width: 1.5, overflow: 'hidden', justifyContent: 'space-between' },
  dash: { width: 1.5, height: 3, backgroundColor: DASH },
  wdWrap: { position: 'absolute', left: -ab(4), right: -ab(4), top: ab(12), alignItems: 'center', backgroundColor: V2.bg, paddingVertical: 2 },
  wd: { ...V2_TYPE.bodyStrong, color: V2.ink2 },
  wdNext: { color: V2.ink },
  num: { position: 'absolute', left: 0, top: ab(37), width: COL, height: COL, borderRadius: COL / 2, alignItems: 'center', justifyContent: 'center' },
  numPast: { backgroundColor: V2.fillPressed },
  numNext: { backgroundColor: V2.brand },
  numFuture: { backgroundColor: V2.bg, borderWidth: 1.5, borderColor: DASH },
  numText: { ...V2_TYPE.bodyStrong, fontSize: ab(15), color: V2.ink2 },
  numTextNext: { color: V2.onBrand },
  numTextFuture: { color: V2.ink3 },
  miniDot: { position: 'absolute', left: COL / 2 - ab(4), top: SAME_C - ab(4), width: ab(8), height: ab(8), borderRadius: ab(4), backgroundColor: DASH },
  dotPast: { position: 'absolute', left: COL / 2 - ab(6), top: DOT_C - ab(6), width: ab(12), height: ab(12), borderRadius: ab(6), backgroundColor: DASH },
  dotFuture: {
    position: 'absolute',
    left: COL / 2 - ab(6),
    top: DOT_C - ab(6),
    width: ab(12),
    height: ab(12),
    borderRadius: ab(6),
    backgroundColor: V2.bg,
    borderWidth: 1.5,
    borderColor: '#C8C8C8',
  },
  // Il lime non tocca il nero: bordo bianco attorno, sopra il filo.
  dotNext: {
    position: 'absolute',
    left: COL / 2 - ab(7) - 2.5,
    top: DOT_C - ab(7) - 2.5,
    width: ab(14) + 5,
    height: ab(14) + 5,
    borderRadius: ab(7) + 2.5,
    backgroundColor: V2.brand,
    borderWidth: 2.5,
    borderColor: V2.bg,
  },
  month: { height: TIMELINE_MONTH_H, justifyContent: 'center' },
  monthText: { ...V2_TYPE.footnote, color: V2.ink3, marginLeft: COL + ab(12) },
});
