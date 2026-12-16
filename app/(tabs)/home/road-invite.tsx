import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, FormSheet, SheetHero } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { useRouter, useSegments } from 'expo-router';

import * as Haptics from '../../../src/utils/haptics';
import { car34Art } from '../../../src/road/markerArt';
import { isMotoRoadLesson } from '../../../src/road/moto';
import { lessonArtSource } from '../../../src/utils/lessonArt';
import { formatRange } from '../../../src/road/format';
import { lessonStudentName } from '../../../src/road/roadStore';
import { dismissInvite } from '../../../src/road/roadActions';
import { lessonMinutes, usePlan } from '../../../src/road/planStore';
import { RoadPlanRow } from '../../../src/components/road/RoadPlanCard';
import {
  SHEET_HANDOFF_MS,
  beginRoadEntry,
  roadEntryStore,
  roadInviteOpen,
  roadSheetBase,
} from '../../../src/road/entryFlow';

/**
 * REG-638 — «Entri in modalità Road?». Form sheet nativo aperto da
 * RoadController quando una guida dell'istruttore è nella finestra d'ingresso.
 * Piano 011 (16/12/2026): foglio protagonista come quello di Airbnb con la
 * casetta (`SheetHero`): auto 3D al centro, «Entri in modalità Road?» grande,
 * allievo e orario in grigio, poi le righe di contorno; «Entra in Road» nera,
 * «Non ora» bianca col filo, nota 13 grigia centrata.
 */
export default function RoadInviteSheet() {
  const router = useRouter();
  // REG-794: aperto in Oggi o in Agenda; l'informativa segue nello stesso stack.
  const sheetBase = roadSheetBase(useSegments() as string[]);
  const live = useSyncExternalStore(roadEntryStore.subscribe, roadEntryStore.get);
  // Snapshot al mount: il seed può essere riscritto mentre il foglio si chiude.
  const [seed] = useState(() => live);

  useEffect(() => {
    roadInviteOpen.current = true;
    return () => {
      roadInviteOpen.current = false;
    };
  }, []);

  const planLesson = seed?.lesson ?? null;
  const planMin = planLesson ? lessonMinutes(planLesson) : 60;
  const plan = usePlan(planLesson?.student?.id, planMin, planLesson?.appointmentId);
  // Piano 013 (Tiziano 16/12/2026): la riga del giro si decide al primo fotogramma (RoadController apre il foglio
  // dopo aver aspettato il giro) e non cambia più: il foglio si apre alla sua altezza finale, senza skeleton.
  const [showPlan] = useState(() => !!plan?.plan?.stops.length);

  if (!seed) return <View style={s.root} />;
  const { lesson, locationName } = seed;
  // REG-753: guida moto, l'istruttore la segue nell'auto al seguito.
  const moto = isMotoRoadLesson(lesson);
  const follow = moto ? (lesson.followVehicle?.name ? `Al seguito in ${lesson.followVehicle.name}` : 'Tu nell\'auto al seguito') : null;
  const details = [lesson.vehicle?.name ?? null, follow, locationName ? `Partenza da ${locationName}` : null].filter((x): x is string => !!x);

  const onEnter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    router.back();
    setTimeout(() => void beginRoadEntry(router, lesson, sheetBase), SHEET_HANDOFF_MS);
  };

  const onLater = () => {
    void dismissInvite(lesson.appointmentId);
    router.back();
  };

  return (
    <FormSheet
      testID="road-invite"
      cta={
        <View style={s.stack}>
          <Button label="Entra in Road" onPress={onEnter} testID="road-invite-enter" />
          <Button variant="secondary" label="Non ora" onPress={onLater} testID="road-invite-later" />
          {/* Giro Road (Tiziano 28/10): dopo «Non ora» si deve sapere come tornarci. */}
          <Text style={s.laterHint}>La ritrovi toccando la guida in agenda</Text>
        </View>
      }
    >
      {/* Piano 011: il foglio di Airbnb con la casetta. L'auto (o la moto) protagonista al centro, la domanda
          come titolo grande, sotto chi e quando in grigio; il resto dopo il filo. */}
      <SheetHero
        art={moto ? lessonArtSource(lesson.vehicle?.licenseCategory) : car34Art(lesson.carColor)}
        artSize={moto ? MOTO_ART : CAR_ART}
        artGap={moto ? ab(6) : ab(16)}
        title="Entri in modalità Road?"
        subtitle={`${lessonStudentName(lesson)} · ${formatRange(lesson.startsAt, lesson.endsAt)}`}
      />
      {details.length ? <Text style={s.details}>{details.join(' · ')}</Text> : null}

      {/* Tiziano 16/12/2026: via le tre righe che vendevano Road e il filo sopra; il foglio si stringe al contenuto. */}
      {showPlan ? (
        // REG-669: la stessa riga del dettaglio guida (miniatura, giro salvato, tocco = foglio «Il giro»).
        <RoadPlanRow
          appointmentId={lesson.appointmentId}
          studentId={lesson.student?.id}
          studentName={lesson.student?.name}
          durationMin={planMin}
          style={s.plan}
          testID="road-invite-plan"
        />
      ) : null}
    </FormSheet>
  );
}

// Piano 013 (Tiziano 16/12/2026), misurato sul foglio di Airbnb con la casetta (402 pt): casetta visibile 98×84,
// titolo 32,5 dalla cima delle lettere alte alla base, 29 fra icona e titolo. Il nostro titolo 40 misura 29: stesso
// rapporto = icona VISIBILE alta 75 e 26 fra icona e titolo. Le immagini hanno margini trasparenti diversi
// (moto quadrata 92×74 % pieno, auto 80×65 quasi piena): riquadri e distanze per arrivare alle stesse misure visibili.
const MOTO_ART = { width: ab(102), height: ab(102) };
const CAR_ART = { width: ab(97), height: ab(79) };

const s = StyleSheet.create({
  root: { backgroundColor: V2.bg },
  // Le righe di contorno (auto, auto al seguito, partenza) in una riga grigia centrata sotto la testa.
  details: { ...V2_TYPE.meta, textAlign: 'center', marginTop: ab(6), paddingHorizontal: ab(12) },
  // Primaria e secondario a 12, nota 13 grigia centrata sotto (Airbnb).
  stack: { gap: ab(12) },
  plan: { marginTop: ab(24) },
  laterHint: { ...V2_TYPE.meta, fontSize: ab(13), lineHeight: ab(18), textAlign: 'center' },
});
