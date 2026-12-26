import React, { useEffect, useSyncExternalStore } from 'react';
import { Linking, View } from 'react-native';
import { examDetailStore } from '../../../src/stores/examDetailStore';
import { formatDay, formatTime } from '../../../src/utils/date';
import { EXAM_TIME_TBD, examTimeIsTbd } from '../../../src/utils/examTime';
import { examLabelForType, isTheoryExam } from '../../../src/utils/examKind';
import { FormSheet, InfoPair, ListRow, ListSection } from '../../../src/components/v2';
import { useStudentPhase } from '../../../src/hooks/useStudentPhase';
import { asExamOutcome, EXAM_OUTCOME_LABELS } from '../../../src/utils/examOutcome';
import { formatInstructorNames } from '../../../src/utils/coInstructors';

/**
 * «Esame di guida» dalla card della Home (piano 004 fase 5): form sheet v2
 * come il dettaglio di una prenotazione di Airbnb. Titolo del foglio, il
 * conto alla rovescia come sottotitolo, il riquadro grigio Giorno · Ora
 * (`InfoPair`), poi le righe di dettaglio senza fili: accompagnatore (col
 * numero da chiamare), auto, luogo (apre le mappe se il punto è preciso).
 * Via l'alone viola, l'icona 3D e la card incassata del vecchio foglio.
 */
export default function ExamDetailScreen() {
  const data = useSyncExternalStore(examDetailStore.subscribe, examDetailStore.get);
  const { pinkSheetExpiresAt } = useStudentPhase();

  useEffect(() => {
    return () => {
      examDetailStore.clear();
    };
  }, []);

  if (!data) return <View />;

  const { exam, countdown } = data;
  const loc = exam.location;
  const lat = typeof loc?.latitude === 'number' ? loc.latitude : loc?.latitude ? Number(loc.latitude) : null;
  const lng = typeof loc?.longitude === 'number' ? loc.longitude : loc?.longitude ? Number(loc.longitude) : null;
  const canOpenMap = !!(loc?.isPrecise && lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng));
  const openMap = () => {
    const placeId = loc?.placeId ? `&query_place_id=${loc.placeId}` : '';
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}${placeId}`).catch(() => null);
  };
  const theory = isTheoryExam(exam.type);
  const outcome = asExamOutcome(exam.examOutcome);
  const phone = exam.instructor?.phone;
  // REG-585: con due accompagnatori il numero è uno solo: si dice di chi è.
  const phoneOwner = exam.instructor?.name?.trim().split(/\s+/)[0];
  const subtitle = !countdown
    ? undefined
    : countdown.days === 0
      ? 'Oggi'
      : countdown.days === 1
        ? 'Domani'
        : `Tra ${countdown.days} giorni`;

  return (
    <FormSheet title={examLabelForType(exam.type) ?? 'Esame di guida'} subtitle={subtitle} testID="exam-detail-sheet">
      <InfoPair
        left={{ title: 'Giorno', value: formatDay(exam.startsAt) }}
        // REG-604: esame senza orario → non la mezzanotte segnaposto.
        right={{ title: 'Ora', value: examTimeIsTbd(exam) ? EXAM_TIME_TBD : formatTime(exam.startsAt) }}
      />
      <ListSection detail flush>
        {/* REG-1005: alla teoria si può andare senza accompagnatore: la riga c'è solo se c'è. */}
        {!theory || exam.instructor?.name ? (
          <ListRow
            icon="person"
            label={(exam.coInstructors?.length ?? 0) > 0 ? 'Ti accompagnano' : 'Ti accompagna'}
            value={formatInstructorNames(exam.instructor?.name, exam.coInstructors) ?? 'Da assegnare'}
            valueEmpty={!exam.instructor?.name}
            testID="exam-instructor"
          />
        ) : null}
        {phone ? (
          <ListRow
            icon="phone"
            label={phoneOwner ? `Chiama ${phoneOwner}` : 'Chiama'}
            value={phone}
            onPress={() => Linking.openURL(`tel:${phone}`).catch(() => null)}
            testID="exam-call"
          />
        ) : null}
        {!theory && exam.vehicle?.name ? <ListRow icon="car" label="Auto" value={exam.vehicle.name} testID="exam-vehicle" /> : null}
        {/* REG-1005: la teoria si fa in Motorizzazione e un esito è passato: senza luogo la riga non c'è (niente «Sede»). */}
        {loc || (!theory && !outcome) ? (
          <ListRow
            icon="pin"
            label={loc?.name ?? "Sede dell'autoscuola"}
            value={loc?.isPrecise && loc.address ? loc.address : canOpenMap ? 'Apri nelle mappe' : null}
            onPress={canOpenMap ? openMap : undefined}
            chevron={canOpenMap}
            testID="exam-location"
          />
        ) : null}
        {/* REG-1005: l'esito registrato (si arriva qui anche dalla notifica «si riprova»). */}
        {outcome ? <ListRow icon="flag" label="Esito" value={EXAM_OUTCOME_LABELS[outcome]} testID="exam-outcome" /> : null}
        {/* REG-1005: all'esame di guida serve il foglio rosa, che scade. */}
        {!theory && pinkSheetExpiresAt ? (
          <ListRow icon="document" label="Foglio rosa" value={`Fino al ${formatDay(pinkSheetExpiresAt)}`} testID="exam-pink-sheet" />
        ) : null}
      </ListSection>
    </FormSheet>
  );
}
