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

  if (!seed) return <View style={s.root} />;
  const { lesson, locationName } = seed;
  // REG-649: con un giro da proporre le tre righe su Road lasciano il posto alle tappe.
  const showPlan = plan === undefined || !!plan?.plan?.stops.length;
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
        artSize={{ width: ab(112), height: ab(91) }}
        title="Entri in modalità Road?"
        subtitle={`${lessonStudentName(lesson)} · ${formatRange(lesson.startsAt, lesson.endsAt)}`}
      />
      {details.length ? <Text style={s.details}>{details.join(' · ')}</Text> : null}
      <View style={s.rule} />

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
      ) : (
        // Solo testo: le tre cose che fa Road (icone tolte, design-system §0.4).
        <View style={s.features}>
          <Text style={s.featureTx}>Percorso registrato mentre guidate</Text>
          <Text style={s.featureTx}>Segnali gli errori sul punto esatto</Text>
          <Text style={s.featureTx}>Pagellino a portata di mano</Text>
        </View>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: V2.bg },
  // Le righe di contorno (auto, auto al seguito, partenza) in una riga grigia centrata sotto la testa.
  details: { ...V2_TYPE.meta, textAlign: 'center', marginTop: ab(6), paddingHorizontal: ab(12) },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginTop: ab(28) },
  features: { marginTop: ab(20), gap: ab(12) },
  featureTx: { ...V2_TYPE.body },
  // Primaria e secondario a 12, nota 13 grigia centrata sotto (Airbnb).
  stack: { gap: ab(12) },
  plan: { marginTop: ab(16) },
  laterHint: { ...V2_TYPE.meta, fontSize: ab(13), lineHeight: ab(18), textAlign: 'center' },
});
