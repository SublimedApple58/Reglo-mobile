import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, FormSheet } from '../../../src/components/v2';
import { Icon3D } from '../../../src/components/clay/Icon3D';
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
 * v2 (piano 006): titolo centrato senza sottotitolo, niente card: icona 3D con
 * accanto due righe (allievo, orario), sotto le righe grigie di contorno;
 * «Entra in Road» nera, «Non ora» grigia piena.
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
      title={'Entri in modalità Road?'}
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
      <View style={s.hero}>
        <Icon3D source={moto ? lessonArtSource(lesson.vehicle?.licenseCategory) : car34Art(lesson.carColor)} size={ab(56)} width={ab(68)} />
        <View style={s.heroTexts}>
          <Text style={s.heroName} numberOfLines={1}>{lessonStudentName(lesson)}</Text>
          <Text style={s.heroMeta} numberOfLines={1}>{formatRange(lesson.startsAt, lesson.endsAt)}</Text>
        </View>
      </View>
      {/* Al massimo due righe accanto all'icona: il resto sotto, grigio. */}
      {details.length ? (
        <View style={s.details}>
          {details.map((d) => (
            <Text key={d} style={s.detail} numberOfLines={1}>{d}</Text>
          ))}
        </View>
      ) : null}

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
  hero: { flexDirection: 'row', alignItems: 'center', gap: ab(16), marginTop: ab(4) },
  heroTexts: { flex: 1, minWidth: 0 },
  heroName: { ...V2_TYPE.rowTitle },
  heroMeta: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
  details: { marginTop: ab(16), gap: ab(4) },
  detail: { ...V2_TYPE.meta },
  features: { marginTop: ab(24), gap: ab(12) },
  featureTx: { ...V2_TYPE.body },
  stack: { gap: ab(12) },
  plan: { marginTop: ab(16) },
  laterHint: { ...V2_TYPE.meta, textAlign: 'center' },
});
