import React, { memo, useCallback, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { V2, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Calendario v2 — il «Quando?» di Airbnb 1:1 (Tiziano 12/12/2026, misure col
 * righello sul suo screenshot a 3x, `riferimenti/set6-calendario/quando.jpg`):
 * - intestazione L M M G V S D grigia regolare (16), da tenere FISSA sopra i
 *   mesi (`CalendarWeekHeader` nel `fixedTop` del foglio);
 * - i mesi uno sotto l'altro, si scorre in verticale, niente frecce;
 * - «dicembre 2026» nero, minuscolo, allineato a sinistra (18);
 * - numeri grandi (17) su una griglia ariosa: righe da 46, cerchio 42;
 * - giorni passati o non selezionabili grigio chiaro e BARRATI;
 * - scelto = cerchio pieno #222, numero bianco; intervallo = fascia grigio
 *   chiarissimo continua fra i due cerchi, arrotondata agli estremi della riga;
 * - niente bordi sulle celle, niente «oggi» cerchiato (Airbnb non lo segna).
 * `marked` = puntino grigio sotto il numero (giorni con guide).
 */

export type CalendarSelection =
  | { kind: 'single'; value: string | null }
  | { kind: 'multi'; values: Set<string> }
  | { kind: 'range'; start: string | null; end: string | null };

const MONTHS = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
] as const;
export const CALENDAR_WEEKDAYS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`;
export const todayIso = () => {
  const d = new Date();
  return isoDay(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Misure (pt, iPhone 390 di larghezza come il riferimento). */
const ROW = ab(46);
const CIRCLE = ab(42);
const LABEL_LINE = 24;
const FIRST_MONTH_TOP = ab(14); // intestazione → «dicembre 2026»: 38 fra i centri
const MONTH_TOP = ab(40);
const LABEL_GAP = ab(6); // «dicembre 2026» → prima riga: 40 fra i centri
const BAND_RADIUS = ab(12);

/** Altezza del blocco del mese prima della griglia (per centrare il giorno scelto). */
export const monthHeadHeight = (first: boolean) => (first ? FIRST_MONTH_TOP : MONTH_TOP) + LABEL_LINE + LABEL_GAP;
export const CALENDAR_ROW = ROW;

export function CalendarWeekHeader({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.weekRow, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {CALENDAR_WEEKDAYS.map((w, i) => (
        <Text key={i} style={s.weekday}>{w}</Text>
      ))}
    </View>
  );
}

export function MonthsCalendar({
  from,
  count,
  selection,
  onPress,
  isDisabled,
  marked,
  tone,
  onMeasureSelected,
  firstMonthTop = FIRST_MONTH_TOP,
  testID,
}: {
  /** Primo mese mostrato (qualunque giorno del mese). */
  from: Date;
  /** Quanti mesi, dal primo in giù. */
  count: number;
  selection: CalendarSelection;
  onPress: (iso: string) => void;
  /** Giorni non toccabili (grigi e barrati). Default: i giorni passati. */
  isDisabled?: (iso: string) => boolean;
  marked?: Set<string>;
  /** `'good'` = giorno con orari liberi: tondo lime tenue col numero verde scuro (prenotazione, come i prezzi bassi di Airbnb). */
  tone?: (iso: string) => 'good' | null;
  /** Centro (y, dall'inizio del calendario) della riga del giorno scelto: per scorrerci. */
  onMeasureSelected?: (centerY: number) => void;
  /** Spazio sopra il primo mese (default 14). La ricerca lo riduce dello spazio che lascia sotto le iniziali. */
  firstMonthTop?: number;
  testID?: string;
}) {
  const today = todayIso();
  // Come Airbnb (Tiziano 14/12/2026): i giorni passati e spenti si mostrano solo da una settimana prima di
  // quella in corso, contata da domenica (oggi lunedì 14/12 → dal 6); quelli prima sono celle vuote.
  // Solo i giorni spenti: dove il passato si può scegliere (orari, periodi) non cambia niente.
  const hideBefore = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() - 7);
    return isoDay(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);
  const disabled = isDisabled ?? ((d: string) => d < today);
  const months = useMemo(
    () => Array.from({ length: count }, (_, i) => new Date(from.getFullYear(), from.getMonth() + i, 1)),
    [from, count],
  );

  const focus =
    selection.kind === 'single' ? selection.value : selection.kind === 'range' ? selection.start : null;

  // Callback stabili per i mesi in `memo` (§4.4: righe in memo): toccare un giorno ridisegna solo i mesi
  // in cui cambia qualcosa, non tutto il calendario.
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
  const measureRef = useRef(onMeasureSelected);
  measureRef.current = onMeasureSelected;
  const press = useCallback((d: string) => pressRef.current(d), []);
  const measure = useCallback((y: number) => measureRef.current?.(y), []);
  const hasMeasure = !!onMeasureSelected;

  return (
    <View testID={testID}>
      {months.map((m, mi) => (
        <Month
          key={`${m.getFullYear()}-${m.getMonth()}`}
          y={m.getFullYear()}
          mo={m.getMonth()}
          top={mi === 0 ? firstMonthTop : MONTH_TOP}
          selection={selection}
          focus={focus}
          disabled={disabled}
          marked={marked}
          tone={tone}
          onPress={press}
          onMeasure={hasMeasure ? measure : undefined}
          today={today}
          hideBefore={hideBefore}
        />
      ))}
    </View>
  );
}

type MonthProps = {
  y: number;
  mo: number;
  top: number;
  selection: CalendarSelection;
  focus: string | null;
  disabled: (iso: string) => boolean;
  marked?: Set<string>;
  tone?: (iso: string) => 'good' | null;
  onPress: (iso: string) => void;
  onMeasure?: (centerY: number) => void;
  today: string;
  hideBefore: string;
};

/** La selezione «singola» cambia questo mese solo se il giorno di prima o quello nuovo ci stanno dentro. */
const sameMonthProps = (a: MonthProps, b: MonthProps) => {
  for (const k of Object.keys(b) as (keyof MonthProps)[]) {
    if (k === 'selection' || k === 'focus') continue;
    if (a[k] !== b[k]) return false;
  }
  if (a.selection === b.selection) return true;
  if (a.selection.kind !== 'single' || b.selection.kind !== 'single') return false;
  const key = `${b.y}-${pad(b.mo + 1)}-`;
  const was = a.selection.value?.startsWith(key) ?? false;
  const is = b.selection.value?.startsWith(key) ?? false;
  return !was && !is;
};

const Month = memo(function Month({
  y, mo, top, selection, focus, disabled, marked, tone, onPress, onMeasure, today, hideBefore,
}: MonthProps) {
  const days = new Date(y, mo + 1, 0).getDate();
  const offset = (new Date(y, mo, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  const head = top + LABEL_LINE + LABEL_GAP;
  const hasFocus = focus != null && focus.startsWith(`${y}-${pad(mo + 1)}-`);
  const onLayout =
    hasFocus && onMeasure
      ? (e: { nativeEvent: { layout: { y: number } } }) => {
          const d = Number(focus!.slice(8, 10));
          const row = Math.floor((offset + d - 1) / 7);
          onMeasure(e.nativeEvent.layout.y + head + row * ROW + ROW / 2);
        }
      : undefined;
  const isSel = (d: string) =>
    selection.kind === 'single'
      ? selection.value === d
      : selection.kind === 'multi'
        ? selection.values.has(d)
        : d === selection.start || d === selection.end;
  const range = selection.kind === 'range' && selection.start && selection.end && selection.start < selection.end
    ? { a: selection.start, b: selection.end }
    : null;
  return (
    <View style={{ paddingTop: top }} onLayout={onLayout}>
      <Text style={s.month} accessibilityRole="header">{`${MONTHS[mo]} ${y}`}</Text>
      <View style={s.grid}>
        {cells.map((day, i) => {
          if (day == null) return <View key={`b${i}`} style={s.cell} />;
          const d = isoDay(y, mo, day);
          const col = i % 7;
          const sel = isSel(d);
          const off = disabled(d);
          // Solo nel mese in corso: i mesi passati interi (es. «Gestisci guida di gruppo», un mese indietro) restano barrati.
          if (off && d < hideBefore && d < today && !sel && d.slice(0, 7) === today.slice(0, 7)) return <View key={`h${i}`} style={s.cell} />;
          const inside = range != null && d > range.a && d < range.b;
          const bandL = range != null && (inside || d === range.b);
          const bandR = range != null && (inside || d === range.a);
          const first = col === 0 || day === 1;
          const last = col === 6 || day === days;
          return (
            <Pressable
              key={d}
              style={s.cell}
              disabled={off}
              onPress={() => onPress(d)}
              accessibilityRole="button"
              accessibilityState={{ selected: sel, disabled: off }}
              accessibilityLabel={`${day} ${MONTHS[mo]} ${y}`}
              testID={`cal-${d}`}
            >
              {bandL || bandR ? (
                <View
                  style={[
                    s.band,
                    // ±1: le celle sono larghe 1/7 e senza sbordo fra una e l'altra resta una giuntura chiara.
                    { left: bandL ? (first ? 0 : -1) : '50%', right: bandR ? (last ? 0 : -1) : '50%' },
                    bandL && first && { borderTopLeftRadius: BAND_RADIUS, borderBottomLeftRadius: BAND_RADIUS },
                    bandR && last && { borderTopRightRadius: BAND_RADIUS, borderBottomRightRadius: BAND_RADIUS },
                  ]}
                />
              ) : null}
              <View style={[s.circle, !sel && !off && tone?.(d) === 'good' && s.circleGood, sel && s.circleOn]}>
                <Text style={[s.day, !sel && !off && tone?.(d) === 'good' && s.dayGood, off && !sel && s.dayOff, sel && s.dayOn]}>{day}</Text>
              </View>
              {marked?.has(d) && !sel ? <View style={s.dot} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}, sameMonthProps);

const s = StyleSheet.create({
  weekRow: { flexDirection: 'row', height: 24, alignItems: 'center' },
  // Righello su Airbnb (14/12/2026, altezze dei segni a 390 pt): iniziali 10, mese 12,3, numeri 10.
  weekday: { flex: 1, textAlign: 'center', fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: 20, color: V2.ink2 },
  // Il mese di Airbnb è più pieno: semibold (tratto 1,9 contro 1,6), segno alto 12,3 come il loro.
  month: { fontFamily: V2_FONT.semibold, fontSize: ab(17), lineHeight: LABEL_LINE, letterSpacing: -0.2, color: V2.ink, marginBottom: LABEL_GAP },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: ROW, alignItems: 'center', justifyContent: 'center' },
  band: { position: 'absolute', top: (ROW - CIRCLE) / 2, height: CIRCLE, backgroundColor: '#F7F7F7' },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: V2.ink },
  // Airbnb: il tondo dei «prezzi bassi» è più piccolo del giorno scelto (31 contro 42 pt) e tenue.
  circleGood: { width: ab(34), height: ab(34), borderRadius: ab(17), backgroundColor: '#EEF9D6' },
  dayGood: { color: V2.onBrand },
  // Cifre proporzionali come Airbnb (con le tabellari «15» era largo 14,7 pt contro 12,7): stessa altezza (9,7) e stesso inchiostro.
  day: { fontFamily: V2_FONT.medium, fontSize: ab(14), lineHeight: 20, color: V2.ink },
  dayOff: { color: '#B0B0B0', textDecorationLine: 'line-through' },
  dayOn: { color: '#FFFFFF' },
  // Giorni con una tua guida già prenotata: utile (non prenoti due volte lo stesso giorno senza saperlo),
  // ma discreto: Airbnb non ha puntini (Tiziano 14/12/2026).
  dot: { position: 'absolute', bottom: ab(4), width: 3, height: 3, borderRadius: 1.5, backgroundColor: V2.ink3 },
});

/**
 * Apertura sul giorno scelto: il foglio scorre una volta sola (senza
 * animazione) in modo che la riga del giorno stia al centro. Uso:
 * `const cal = useScrollToDay(); <FormSheet scrollProps={cal.scrollProps}>
 * <View ref={cal.calRef} onLayout={cal.measure}><MonthsCalendar
 * onMeasureSelected={cal.onMeasureSelected} …/></View>`.
 */
export function useScrollToDay() {
  const scrollRef = React.useRef<import('react-native').ScrollView>(null);
  const calRef = React.useRef<View>(null);
  const viewportH = React.useRef(0);
  const top = React.useRef<number | null>(null);
  const target = React.useRef<number | null>(null);
  const done = React.useRef(false);

  const go = React.useCallback(() => {
    if (done.current || viewportH.current <= 0 || target.current == null || top.current == null) return;
    done.current = true;
    scrollRef.current?.scrollTo({ y: Math.max(0, top.current + target.current - viewportH.current / 2), animated: false });
  }, []);

  const measure = React.useCallback(() => {
    const inner = (scrollRef.current as unknown as { getInnerViewRef?: () => View | null } | null)?.getInnerViewRef?.();
    if (!inner || !calRef.current) return;
    calRef.current.measureLayout(inner, (_x, y) => {
      top.current = y;
      go();
    });
  }, [go]);

  const onMeasureSelected = React.useCallback(
    (centerY: number) => {
      target.current = centerY;
      go();
    },
    [go],
  );

  const scrollProps = {
    ...({ ref: scrollRef } as object),
    onLayout: (e: { nativeEvent: { layout: { height: number } } }) => {
      viewportH.current = e.nativeEvent.layout.height;
      go();
    },
  };

  return { scrollProps, calRef, measure, onMeasureSelected };
}
