import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { formatDay, formatLessonDuration, formatTime } from '../../utils/date';
import { EXAM_TIME_TBD, examTimeIsTbd } from '../../utils/examTime';
import { evaluationSummary, evaluationSummaryLabel } from '../../utils/evaluationSheet';
import { asMotoLessonType, MOTO_LESSON_TYPE_LABELS } from '../../utils/motoLessonType';
import { asExamOutcome, canRecordExamOutcome, EXAM_OUTCOME_LABELS, EXAM_OUTCOME_TONE } from '../../utils/examOutcome';
import { isLessonUnpaid } from '../../utils/lessonPayments';
import { formatKm } from '../../road/format';
import { trackRegion } from '../road/RoadTabParts';
import { RouteTile } from '../studentLesson/RouteThumb';
import type { AutoscuolaAppointmentWithRelations, RoadStudentItem } from '../../types/regloApi';
import { examLabelForType, isAnyExam } from '../../utils/examKind';

/**
 * REG-785: allievo assente. La riga si attenua (data e dettagli più chiari) e
 * sotto compare «Allievo assente» con il glifo, in rosso semantico — niente
 * pillola. Le annullate non arrivano qui: le toglie `loadData` della scheda.
 */
const NO_SHOW_IN = FadeIn.duration(240).reduceMotion(ReduceMotion.Never);

/** Riga data (REG-760): «gio 22 ott · 22:07 · 1 h»; la durata solo se nota. */
function whenLabel(appt: AutoscuolaAppointmentWithRelations) {
  if (examTimeIsTbd(appt)) return `${formatDay(appt.startsAt)} · ${EXAM_TIME_TBD}`;
  return [formatDay(appt.startsAt), formatTime(appt.startsAt), formatLessonDuration(appt.startsAt, appt.endsAt)]
    .filter(Boolean)
    .join(' · ');
}

/**
 * REG-825: la guida aspetta la presenza. È lo stato `pending_review`, oppure
 * una guida singola già finita che nessuno ha ancora segnato (come sulla web).
 */
export function lessonNeedsPresence(appt: AutoscuolaAppointmentWithRelations, now = Date.now()) {
  const status = (appt.status ?? '').trim().toLowerCase();
  const typeLc = (appt.type ?? '').trim().toLowerCase();
  if (isAnyExam(typeLc) || typeLc === 'group_lesson' || appt.groupLessonId) return false;
  if (status === 'pending_review') return true;
  if (status !== 'scheduled' && status !== 'confirmed') return false;
  const end = appt.endsAt ? new Date(appt.endsAt).getTime() : new Date(appt.startsAt).getTime();
  return end < now;
}

/**
 * Una guida della scheda allievo (REG-825, anteprima approvata il 2/12/2026):
 * riga in SOLA LETTURA, il tocco apre il foglio «Guida». Data con la durata
 * (REG-760), istruttore · veicolo · tipo su una riga, una terza riga grigia con
 * ciò che c'è dentro (km ed errori di Road, pagellino, inizio della nota) e, in
 * nero, solo ciò che c'è da fare («Da pagare», «Presenza da segnare», «Esito da
 * registrare»). Una guida in pari non dice niente; l'assenza resta in rosso.
 * REG-826: le guide con un percorso Road hanno la miniatura a destra, prima
 * della freccia (`RouteTile`, la miniatura 64 delle righe dell'allievo: il tracciato in SVG, mai una mappa per riga).
 *
 * Design system v2 (12/12/2026): riga di dettaglio di Airbnb (set 4): senza
 * card e senza fili, separate dallo spazio; data 16/600, istruttore 16 grigio,
 * contenuto 13 grigio, «da fare» nero ma regolare, chevron grigio. Il contenitore dà il margine.
 *
 * In `memo` (§4.4). La stessa riga serve la scheda (ultime 5, dentro una card)
 * e il foglio «Tutte le guide» (righe piatte, FlatList).
 */
export const LessonHistoryRow = React.memo(function LessonHistoryRow({
  appt,
  divider,
  roadItem,
  manualMode,
  hidePayTodo,
  onOpen,
}: {
  appt: AutoscuolaAppointmentWithRelations;
  divider: boolean;
  roadItem?: RoadStudentItem;
  /** Pagamento manuale dell'autoscuola: solo così esiste «Da pagare». */
  manualMode: boolean;
  /** REG-828: nella sezione «Da pagare» lo dice già il titolo. */
  hidePayTodo?: boolean;
  onOpen: (appt: AutoscuolaAppointmentWithRelations) => void;
}) {
  const noShow = (appt.status ?? '').trim().toLowerCase() === 'no_show';
  // «Non svolte» della scheda (24/12/2026): l'annullata dall'allievo si dice in grigio, come l'assenza in rosso.
  // Non in «Da pagare» (`hidePayTodo`): quella sezione resta com'era.
  const cancelled = !hidePayTodo && (appt.status ?? '').trim().toLowerCase() === 'cancelled';
  // Dissolvenza solo se l'assenza arriva a riga montata, non a ogni apertura
  // della lista.
  const [noShowAtMount] = useState(noShow);
  const typeLc = (appt.type ?? '').trim().toLowerCase();
  const isExam = isAnyExam(typeLc);
  const isGroup = typeLc === 'group_lesson' || !!appt.groupLessonId;
  const isMotoGroup = appt.groupLessonKind === 'moto';
  const motoType = asMotoLessonType(appt.motoLessonType);
  const allTypes = (appt.types?.length ? appt.types : (appt.type ? [appt.type] : []))
    .filter((t: string) => t !== 'guida' && t !== 'group_lesson' && !isAnyExam(t))
    .map((t: string) => t.charAt(0).toUpperCase() + t.slice(1));
  const kind = isExam
    ? examLabelForType(typeLc) ?? 'Esame'
    : isGroup
      ? `${isMotoGroup ? 'Gruppo moto' : 'Guida di gruppo'}${appt.groupLessonCapacity ? ` · ${appt.groupLessonFilled ?? 0}/${appt.groupLessonCapacity}` : ''}`
      : [...allTypes, motoType ? MOTO_LESSON_TYPE_LABELS[motoType] : null].filter(Boolean).join(' · ');
  const vehicles = [appt.vehicle?.name, ...(appt.extraMotoVehicles ?? []).map((v) => v.name), appt.followVehicle?.name]
    .filter(Boolean)
    .join(' + ');
  const meta = isExam ? kind : [appt.instructor?.name ?? 'Istruttore', vehicles || null, kind || null].filter(Boolean).join(' · ');

  // Terza riga: ciò che c'è dentro la guida, in una riga sola.
  const summary = evaluationSummary(appt.evaluations);
  const summaryLabel = summary ? evaluationSummaryLabel(summary) : null;
  const pagellino = summaryLabel
    ? `pagellino ${summary?.average != null ? summaryLabel.split('/')[0] : summaryLabel}`
    : appt.rating != null
      ? `voto ${appt.rating}/5`
      : null;
  const note = appt.notes?.trim().replace(/\s+/g, ' ');
  // REG-826: la guida «ha Road» solo se c'è un percorso da disegnare. Road
  // partito ma fermo («0,0 km») non mostra né km né miniatura.
  const hasTrack = useMemo(() => !!roadItem && !!trackRegion(roadItem.thumb), [roadItem]);
  const inside = [
    roadItem && hasTrack ? `${formatKm(roadItem.distanceMeters)} km` : null,
    roadItem?.markerBad ? `${roadItem.markerBad} ${roadItem.markerBad === 1 ? 'errore' : 'errori'}` : null,
    pagellino,
    note ? `«${note}»` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // In nero solo ciò che c'è da fare.
  const outcome = isExam ? asExamOutcome(appt.examOutcome) : null;
  const todo = [
    !hidePayTodo && isLessonUnpaid(appt, manualMode) ? 'Da pagare' : null,
    lessonNeedsPresence(appt) ? 'Presenza da segnare' : null,
    isExam && !outcome && canRecordExamOutcome(appt) ? 'Esito da registrare' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const when = whenLabel(appt);

  return (
    <Pressable
      onPress={() => onOpen(appt)}
      accessibilityRole="button"
      accessibilityLabel={[when, meta, hasTrack ? 'con percorso Road' : null, noShow ? 'Allievo assente' : null, cancelled ? "Annullata dall'allievo" : null, todo || null].filter(Boolean).join(', ')}
      accessibilityHint="Apre la guida"
      testID="lesson-history-row"
      style={({ pressed }) => [s.row, pressed && s.pressed]}
    >
      <View style={s.main}>
        <Text style={[s.date, (noShow || cancelled) && s.dateNoShow]} numberOfLines={1}>{when}</Text>
        <Text style={[s.meta, (noShow || cancelled) && s.metaNoShow]} numberOfLines={1}>{meta}</Text>
        {inside ? <Text style={s.inside} numberOfLines={1}>{inside}</Text> : null}
        {outcome ? (
          <Text style={[s.todo, { color: EXAM_OUTCOME_TONE[outcome].ink }]} numberOfLines={1}>
            Esito: {EXAM_OUTCOME_LABELS[outcome]}
          </Text>
        ) : null}
        {todo ? <Text style={s.todo} numberOfLines={1} testID="lesson-history-todo">{todo}</Text> : null}
        {noShow ? (
          <Animated.View entering={noShowAtMount ? undefined : NO_SHOW_IN} style={s.noShow} testID="lesson-history-no-show">
            <Ionicons name="person-remove-outline" size={14} color={V2.danger} />
            <Text style={s.noShowTx}>Allievo assente</Text>
          </Animated.View>
        ) : null}
        {cancelled ? <Text style={s.cancelledTx} numberOfLines={1}>Annullata dall&apos;allievo</Text> : null}
      </View>
      {roadItem && hasTrack ? <RouteTile track={roadItem.thumb} /> : null}
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </Pressable>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(16) },
  pressed: { opacity: 0.55 },
  main: { flex: 1, minWidth: 0 },
  // Data 16/400 nera (Tiziano 13/12: niente etichette in grassetto).
  date: { ...V2_TYPE.rowDetail, color: V2.ink },
  meta: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
  inside: { ...V2_TYPE.footnote, marginTop: 2 },
  todo: { ...V2_TYPE.meta, color: V2.ink, marginTop: 4 },
  dateNoShow: { color: V2.ink2 },
  metaNoShow: { color: V2.ink3 },
  noShow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4 },
  noShowTx: { ...V2_TYPE.meta, color: V2.danger },
  cancelledTx: { ...V2_TYPE.meta, color: V2.ink2, marginTop: 4 },
});
