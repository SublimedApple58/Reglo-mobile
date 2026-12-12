import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import Animated from 'react-native-reanimated';

import { Bone, Button, FormSheet, SkeletonPulse } from '../../../src/components/v2';
import { BriefingRowsV2, RouteThumbV2, ThumbRow } from '../../../src/components/road/RoadRowsV2';
import { RoadPlanRow } from '../../../src/components/road/RoadPlanCard';
import { V2_RADIUS_SMALL, V2_THUMB, V2_TYPE, ab } from '../../../src/theme/v2';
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
      ) : road === undefined ? (
        // Stessa forma del contenuto: il foglio non cambia altezza all'arrivo.
        <Animated.View exiting={ROAD_FADE_OUT} testID="road-avvio-skeleton">
          <SkeletonPulse>
            <Bone w="45%" h={16} style={s.skHead} />
            {[0, 1].map((i) => (
              <View key={i} style={s.skRow}>
                <Bone w={V2_THUMB.row} h={V2_THUMB.row} r={V2_RADIUS_SMALL} />
                <Bone w="55%" h={14} />
              </View>
            ))}
          </SkeletonPulse>
        </Animated.View>
      ) : !hasRoadHistory(road) ? (
        <Animated.Text entering={ROAD_FADE_IN} style={[s.callout, s.first]}>
          Prima guida in Road con {first}.
        </Animated.Text>
      ) : (
        <Animated.View entering={ROAD_FADE_IN}>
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
        </Animated.View>
      )}

      {/* REG-669: la riga con la miniatura; senza guida in agenda è sola anteprima. */}
      <RoadPlanRow studentId={studentId} durationMin={duration} look="v2" style={s.plan} testID="road-avvio-plan" />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  lead: { ...V2_TYPE.callout },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(4) },
  callout: { ...V2_TYPE.callout },
  first: { marginTop: ab(16) },
  plan: { marginTop: ab(20) },
  retry: { alignSelf: 'flex-start', marginTop: ab(16) },
  skHead: { marginTop: ab(28), marginBottom: ab(8) },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10) },
});
