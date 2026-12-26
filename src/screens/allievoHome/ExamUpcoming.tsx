import React from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Button, PressableScale, RowCard } from '../../components/v2';
import { V2, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';
import { QUIZ_ART } from '../quiz/quizUi';

/**
 * REG-1005 (26/12, anteprima per Tiziano) — l'esame in arrivo nella Home Teoria, copiato dalla scheda Viaggi di
 * Airbnb (schermate ufficiali in /tmp/hiro-anteprime/reg-1005/airbnb-ref). Due varianti da scegliere:
 * - `ExamTripCard` (A): la card in testa al viaggio (2025, «Apartment in Mexico City»): titolo 25/600, riga grigia
 *   con quando, filo, luogo a sinistra e il bottone grigio a destra (da loro «Get directions», qui la simulazione).
 * - `ExamTimeline` (B): la timeline del viaggio (2026, «Fri 22» + «Check in»): giorno della settimana sopra il tondo
 *   col numero (lime dove Airbnb mette il rosa), la riga-card dell'esame e, legata dal filo, la simulazione.
 * Il conto alla rovescia è a parole nella riga grigia («Domani», «Tra 5 giorni»), come le date di Airbnb: niente
 * badge né calendari. Il tocco sull'esame apre il foglio di dettaglio.
 */

/** La simulazione è a tempo: l'orologio 3D, così le due righe della timeline non hanno la stessa icona. */
const CLOCK_ART = require('../../../assets/vita/orologio.png') as ImageSourcePropType;
const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MON = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export type UpcomingExam = {
  startsAt: string;
  /** null = orario da definire (REG-604). */
  endsAt: string | null;
  place: string | null;
  days: number;
};

const whenWord = (days: number) => (days <= 0 ? 'Oggi' : days === 1 ? 'Domani' : `Tra ${days} giorni`);
const hour = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const timeText = (e: UpcomingExam) => (e.endsAt ? hour(e.startsAt) : 'orario da definire');

/** A — «Domani, 27 dicembre · 09:00». */
export function ExamTripCard({ exam, onOpen, onSimulate }: { exam: UpcomingExam; onOpen?: () => void; onSimulate: () => void }) {
  const d = new Date(exam.startsAt);
  const line = `${whenWord(exam.days)}, ${d.getDate()} ${MON[d.getMonth()]} · ${timeText(exam)}`;
  return (
    <PressableScale onPress={onOpen} disabled={!onOpen} style={[a.card, V2_SHADOW.card]} accessibilityRole={onOpen ? 'button' : undefined} testID="theory-exam-hero">
      <Text style={a.title} numberOfLines={1}>Esame di teoria</Text>
      <Text style={a.line} numberOfLines={1}>{line}</Text>
      <View style={a.rule} />
      <View style={a.foot}>
        <Text style={a.place} numberOfLines={2}>{exam.place ?? ''}</Text>
        <Button label="Simulazione" variant="secondary" size="small" onPress={onSimulate} style={a.btn} testID="theory-exam-start" />
      </View>
    </PressableScale>
  );
}

/** B — «Dom / 27» a sinistra, poi le righe-card. */
export function ExamTimeline({
  exam,
  readiness,
  onOpen,
  onSimulate,
}: {
  exam: UpcomingExam;
  readiness: number;
  onOpen?: () => void;
  onSimulate: () => void;
}) {
  const d = new Date(exam.startsAt);
  // Come «5:00 PM · By Raja»: una riga sola sotto il titolo (regola fissa delle righe-card, max 2 righe), troncata
  // coi puntini. Il giorno lo dice già il tondo «Dom 27».
  const sub = [timeText(exam), exam.place].filter(Boolean).join(' · ');
  return (
    <View testID="theory-exam-hero">
      <View style={b.row}>
        <View style={b.col}>
          <Text style={b.wd}>{WD[d.getDay()]}</Text>
          <View style={b.day}>
            <Text style={b.dayNum}>{d.getDate()}</Text>
          </View>
          <View style={b.wire} />
        </View>
        <View style={b.cardCol}>
          <RowCard icon={QUIZ_ART.exam} title="Esame di teoria" subtitle={sub} onPress={onOpen} testID="theory-exam-open" />
        </View>
      </View>
      <View style={b.row}>
        <View style={b.col}>
          <View style={b.wireTop} />
          <View style={b.dot} />
        </View>
        <View style={[b.cardCol, b.next]}>
          <RowCard icon={CLOCK_ART} title="Simulazione d'esame" subtitle={`30 domande · Sei pronto al ${readiness}%`} onPress={onSimulate} testID="theory-exam-start" />
        </View>
      </View>
    </View>
  );
}

// Misure dalla card del viaggio 2025 (690 px = 390 pt): larga 342, raggio 24, padding 20, filo a 24, bottone 40.
const a = StyleSheet.create({
  card: { backgroundColor: V2.bg, borderRadius: ab(24), padding: ab(20) },
  title: { ...V2_TYPE.title },
  line: { ...V2_TYPE.callout, marginTop: ab(4) },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginTop: ab(20), marginBottom: ab(16) },
  foot: { flexDirection: 'row', alignItems: 'center', gap: ab(12) },
  place: { ...V2_TYPE.callout, flex: 1, fontSize: ab(15), lineHeight: ab(20) },
  btn: { minWidth: ab(128) },
});

// Timeline 2026: tondo 30 centrato a 39 dal bordo (colonna 30 + 12 di spazio), filo e pallino grigi.
const COL = ab(30);
const b = StyleSheet.create({
  row: { flexDirection: 'row', gap: ab(12) },
  col: { width: COL, alignItems: 'center' },
  wd: { ...V2_TYPE.bodyStrong, marginTop: ab(14), marginBottom: ab(4) },
  day: { width: COL, height: COL, borderRadius: COL / 2, backgroundColor: V2.brand, alignItems: 'center', justifyContent: 'center' },
  dayNum: { ...V2_TYPE.bodyStrong, fontSize: ab(15), color: V2.onBrand },
  wire: { flex: 1, width: 1.5, backgroundColor: V2.line, marginTop: ab(4) },
  wireTop: { height: ab(36), width: 1.5, backgroundColor: V2.line },
  dot: { width: ab(12), height: ab(12), borderRadius: ab(6), backgroundColor: V2.line },
  cardCol: { flex: 1 },
  next: { marginTop: ab(12) },
});
