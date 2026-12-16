import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import Animated from 'react-native-reanimated';

import { Button, Cascade, CascadeItem, FormSheet, SkText, SkThumbRow } from '../../../src/components/v2';
import { BriefingRowsV2, RouteThumbV2, ThumbRow } from '../../../src/components/road/RoadRowsV2';
import { RoadPlanRow } from '../../../src/components/road/RoadPlanCard';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { ROAD_FADE_IN, ROAD_FADE_OUT } from '../../../src/road/motion';
import { beginRoadEntry, SHEET_HANDOFF_MS } from '../../../src/road/entryFlow';
import { lessonMinutes } from '../../../src/road/planStore';
import { openRoadPercorso } from '../../../src/road/openRoadPercorso';
import { dayLabel, formatKm, formatMinutes, formatRange } from '../../../src/road/format';
import { lessonStudentName } from '../../../src/road/roadStore';
import { firstName, useAvvioData, usePerson } from '../../../src/road/avvioParts';
import { AVVIO_PARTI_ROUTE, avvioStore, hasRoadHistory, retryRoadStudent, useRoadStudentState } from '../../../src/road/avvioFlow';

/**
 * REG-662 (piano 005) — avvio guida, foglio 2 di 3: «<Nome> su Road».
 * In breve le cose Road dell'allievo prima di partire: come sono andate le
 * ultime guide (briefing), l'ultima guida e il giro proposto con «Segui il
 * giro». Spinto sopra «Con chi guidi?»: trascinando giù si torna lì, la X
 * chiude tutto. Con la guida in agenda (home «Entra in Road») è l'unico
 * foglio e la CTA entra in Road su quella.
 */
export default function AvviaAllievoSheet() {
  const router = useRouter();
  const choice = useSyncExternalStore(avvioStore.subscribe, avvioStore.get);
  const lesson = choice.lesson;
  const studentId = lesson?.student?.id ?? choice.studentId;
  const data = useAvvioData();
  const person = usePerson(studentId, data);
  const { data: road, failed } = useRoadStudentState(studentId);
  const name = lesson ? lessonStudentName(lesson) : person?.name ?? 'Allievo';
  const first = firstName(name);
  const duration = lesson ? lessonMinutes(lesson) : data.options?.defaultDuration ?? 60;

  const subtitle = lesson
    ? ['In agenda', formatRange(lesson.startsAt, lesson.endsAt), lesson.vehicle?.name ?? null].filter(Boolean).join(' · ')
    : person?.suggestion?.reason ?? person?.detail ?? ' ';

  const closeAll = () => router.dismissAll();
  const onContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    if (lesson) {
      // Come l'invito: si chiude il foglio, poi si entra (informativa al primo ingresso).
      router.dismissAll();
      setTimeout(() => void beginRoadEntry(router, lesson), SHEET_HANDOFF_MS);
      return;
    }
    router.push(AVVIO_PARTI_ROUTE as never);
  };

  const last = road?.items[0] ?? null;
  const lastLine = last
    ? [last.startedAt ? dayLabel(last.startedAt) : null, `${formatKm(last.distanceMeters)} km`, `${formatMinutes(last.durationSec)} min`]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <FormSheet
      title={`${first} su Road`}
      onClose={closeAll}
      testID="road-avvio-allievo"
      cta={
        <Button label={lesson ? 'Entra in Road' : 'Continua'} onPress={onContinue} testID="road-avvio-continua" />
      }
    >
      {subtitle.trim() ? <Text style={s.lead}>{subtitle}</Text> : null}
      {road === undefined && failed && studentId ? (
        // REG-694: errore ≠ «prima guida». Si può partire lo stesso.
        <Animated.View entering={ROAD_FADE_IN} exiting={ROAD_FADE_OUT} testID="road-avvio-error">
          <Text style={s.section}>Guide di {first} non caricate</Text>
          <Text style={s.callout}>Controlla la connessione. Puoi partire lo stesso.</Text>
          <Button
            label="Riprova"
            variant="secondary"
            size="medium"
            onPress={() => retryRoadStudent(studentId)}
            style={s.retry}
            testID="road-avvio-retry"
          />
        </Animated.View>
      ) : (
        // Skeleton col sistema unico (piano 013): titolo e righe con la miniatura alle stesse quote finché Road non c'è.
        <Cascade pending={road === undefined}>
          <CascadeItem index={0} bones={road !== undefined && !hasRoadHistory(road) ? null : <HistoryBones road={road} />}>
            {road === undefined ? null : !hasRoadHistory(road) ? (
              <Text style={[s.callout, s.first]}>Prima guida in Road con {first}.</Text>
            ) : (
              <View>
          {road?.briefing?.lines.length ? (
            <>
              <Text style={s.section}>{road.briefing.title}</Text>
              <BriefingRowsV2 lines={road.briefing.lines} />
            </>
          ) : null}
          {last ? (
            <>
              <Text style={s.section}>Ultima guida</Text>
              <ThumbRow
                leading={<RouteThumbV2 thumb={last.thumb} />}
                title={last.startedAt ? dayLabel(last.startedAt) : 'Ultima guida'}
                subtitle={lastLine?.split(' · ').slice(1).join(' · ')}
                onPress={() => openRoadPercorso(router, 'drive', last.appointmentId)}
                testID="road-avvio-ultima"
              />
            </>
          ) : null}
              </View>
            )}
          </CascadeItem>
        </Cascade>
      )}

      {/* REG-669: la riga con la miniatura; senza guida in agenda è sola anteprima. */}
      <RoadPlanRow studentId={studentId} durationMin={duration} look="v2" style={s.plan} testID="road-avvio-plan" />
    </FormSheet>
  );
}

/** Gli ossi del ripasso: per ogni sezione il titolo 18/24 (28 sopra, 4 sotto) e le righe con la miniatura. */
function HistoryBones({ road }: { road: Parameters<typeof hasRoadHistory>[0] | undefined }) {
  const brief = road?.briefing?.lines.length ?? (road === undefined ? 2 : 0);
  const last = road === undefined || !!road?.items[0];
  return (
    <View testID="road-avvio-skeleton">
      {brief ? <SkText w={170} line={24} h={16} style={s.skHead} /> : null}
      {Array.from({ length: brief }, (_, i) => <SkThumbRow key={i} i={i} lines={road?.briefing?.lines[i] && !road.briefing.lines[i].detail ? 1 : 2} />)}
      {last ? <SkText w={120} line={24} h={16} style={s.skHead} /> : null}
      {last ? <SkThumbRow i={2} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  lead: { ...V2_TYPE.callout },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(4) },
  callout: { ...V2_TYPE.callout },
  first: { marginTop: ab(16) },
  plan: { marginTop: ab(20) },
  retry: { alignSelf: 'flex-start', marginTop: ab(16) },
  skHead: { marginTop: ab(28), marginBottom: ab(4) },
});
