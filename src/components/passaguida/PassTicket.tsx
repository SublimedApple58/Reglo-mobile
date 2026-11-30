import React, { memo } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { CLAY } from '../../theme/clay';
import { monthShort } from '../../utils/studentLessons';

/**
 * Il biglietto di «Passaguida» (proposta A, Tiziano 30/11/2026). Le misure
 * sono quelle dell'anteprima approvata (`proposta-A1…A6`), NON i preset clay:
 * matrice a sinistra col giorno, linea di strappo tratteggiata, due tacche
 * (sopra e sotto la linea), bordo sottile e un'ombra sola.
 *
 * - `big`: il protagonista (raggio 24, matrice 86 pt).
 * - `row`: le righe (raggio 20, matrice 66 pt, alte 76 pt).
 * - `mini`: quello che vola nella testata (78 × 50 pt).
 */
export type TicketSize = 'big' | 'row' | 'mini';

const DIM = {
  big: { radius: 24, cut: 86, notch: 9, inset: 15, dashes: 44 },
  row: { radius: 20, cut: 66, notch: 9, inset: 12, dashes: 10 },
  mini: { radius: 12, cut: 26, notch: 4, inset: 15, dashes: 4 },
} as const;

export const TICKET_ROW_H = 76;

export const TicketShell = memo(function TicketShell({
  size,
  stub,
  children,
  selected,
  dimmed,
  style,
}: {
  size: TicketSize;
  /** Il contenuto della matrice (a sinistra dello strappo). */
  stub: React.ReactNode;
  children?: React.ReactNode;
  /** Scelto: bordo nero che segue anche le tacche. */
  selected?: boolean;
  /** Non si può cedere: spento, al suo posto. */
  dimmed?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const d = DIM[size];
  const notch = [
    s.notch,
    { width: d.notch * 2, height: d.notch * 2, borderRadius: d.notch },
    selected && s.notchSelected,
  ];
  const clip = { left: d.cut - d.notch, width: d.notch * 2, height: d.notch };
  return (
    <View style={[s.ticket, { borderRadius: d.radius }, selected ? s.selected : s.shadow, style]}>
      <View style={[s.content, dimmed && s.dimmed]}>
        <View style={[s.stub, { width: d.cut }]}>{stub}</View>
        {children}
      </View>
      <View style={[s.tear, { left: d.cut - 0.75, top: d.inset, bottom: d.inset }]} pointerEvents="none">
        {Array.from({ length: d.dashes }, (_, i) => (
          <View key={i} style={s.dash} />
        ))}
      </View>
      <View style={[s.clip, clip, s.clipTop]} pointerEvents="none">
        <View style={[notch, { marginTop: -d.notch }]} />
      </View>
      <View style={[s.clip, clip, s.clipBottom]} pointerEvents="none">
        <View style={notch} />
      </View>
    </View>
  );
});

/** Giorno grande e mese, nella matrice. */
export const DayStub = memo(function DayStub({ iso, size }: { iso: string; size: 'big' | 'row' }) {
  const big = size === 'big';
  return (
    <>
      <Text style={big ? s.dayBig : s.dayRow} allowFontScaling={false}>
        {new Date(iso).getDate()}
      </Text>
      <Text style={big ? s.monthBig : s.monthRow} allowFontScaling={false}>
        {monthShort(iso)}
      </Text>
    </>
  );
});

const s = StyleSheet.create({
  ticket: { backgroundColor: CLAY.surface },
  shadow: {
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 1, spreadDistance: 0.5, color: 'rgba(17,17,17,0.2)' },
      { offsetX: 0, offsetY: 12, blurRadius: 14, spreadDistance: 0, color: 'rgba(17,17,17,0.13)' },
    ],
  },
  selected: {
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1.2, color: CLAY.ink },
      { offsetX: 0, offsetY: 14, blurRadius: 14, spreadDistance: 0, color: 'rgba(17,17,17,0.2)' },
    ],
  },
  content: { flexDirection: 'row', flexGrow: 1 },
  dimmed: { opacity: 0.42 },
  stub: { alignItems: 'center', justifyContent: 'center' },
  tear: { position: 'absolute', width: 1.5, gap: 3, overflow: 'hidden' },
  dash: { width: 1.5, height: 3, backgroundColor: 'rgba(17,17,17,0.16)' },
  // Le tacche: incavi pieni, grigio chiaro, mezzi dentro il biglietto.
  clip: { position: 'absolute', overflow: 'hidden' },
  clipTop: { top: 0 },
  clipBottom: { bottom: 0 },
  notch: { backgroundColor: '#E7E7E7', borderWidth: 0.75, borderColor: 'rgba(17,17,17,0.14)' },
  notchSelected: { borderWidth: 1.2, borderColor: CLAY.ink },
  dayBig: { fontSize: 34, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -1.2 },
  monthBig: { fontSize: 13.5, lineHeight: 17, color: CLAY.ink3 },
  dayRow: { fontSize: 22, lineHeight: 24, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.6 },
  monthRow: { fontSize: 12, lineHeight: 15, color: CLAY.ink3 },
});
