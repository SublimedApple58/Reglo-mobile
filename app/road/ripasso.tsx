import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

import { RoadRouteMap, roadMarkerKey } from '../../src/components/road/RoadMiniMap';
import { ExpandableText } from '../../src/components/road/ExpandableText';
import { Button, Face, IconButton } from '../../src/components/v2';
import { YardHero } from '../../src/components/road/GroupParts';
import { firstNameOf, studentShare } from '../../src/road/group';
import { V2, V2_CTA_HEIGHT, V2_SHADOW, V2_TYPE, ab } from '../../src/theme/v2';
import { roadStore, useRoadSelector } from '../../src/road/roadStore';
import { openRoadMarkerSheet } from '../../src/road/markerEdit';
import { markerArt } from '../../src/road/markerArt';
import { formatHm } from '../../src/road/format';
import { ripassoHandoff, ripassoOrder } from '../../src/road/ripasso';
import { SWITCH_IN, SWITCH_OUT, SWITCH_LAYOUT } from '../../src/utils/motion';
import type { RoadMarker } from '../../src/types/regloApi';

/**
 * Parte bassa della mappa coperta dalla card: FISSA (la card più alta), non
 * misurata. La MapView non deve ricevere props che cambiano a ogni scheda:
 * succedeva coi margini legati all'altezza della card e i segnaposti sparivano.
 */
const CARD_COVER = 300;

/**
 * REG-715 — «Ripassa con [allievo]»: a fine guida, dal riepilogo, le
 * segnalazioni una alla volta (prima «da migliorare», poi «fatto bene», in
 * ordine di tempo: `ripassoOrder`). Mappa a tutto schermo zoomata sulla
 * segnalazione, card in basso con simbolo, via, ora e nota; «⋯» corregge sul
 * posto (anche senza rete, REG-714). All'ultima: «Compila il pagellino» (si
 * apre dal riepilogo) oppure «Fine». Non parte mai da solo.
 *
 * v2 (13/12/2026): come la card di un alloggio scelto sulla mappa di Airbnb —
 * card bianca raggio 24 con l'ombra sospesa, miniatura 64 grigio tenue,
 * titolo 20/600, il giudizio in parole nella riga grigia (niente pallini
 * colorati), la testa intera apre la correzione con la freccia; capsula
 * «2 di 5» e X v2 in alto; bottoni v2.
 */
export default function RipassoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const summary = useRoadSelector((s) => s.summary);
  const evaluationOnStore = useRoadSelector((s) => s.evaluationEnabled);
  // REG-801: nelle guide di gruppo il ripasso è di UN allievo alla volta (le sue
  // segnalazioni; sulla mappa l'uscita tenue e i suoi tratti pieni). In piazzale
  // non c'è mappa. In fondo solo «Fine»: il prossimo passo lo dice il riepilogo.
  const { studentId } = useLocalSearchParams<{ studentId?: string }>();
  const person = studentId ? summary?.participants?.find((p) => p.studentId === studentId) ?? null : null;
  const yard = summary?.surface === 'yard';
  const evaluationOn = evaluationOnStore && !person;
  const allMarkers = summary?.markers;
  const markers = useMemo(
    () => (studentId ? (allMarkers ?? []).filter((m) => m.studentId === studentId) : allMarkers),
    [allMarkers, studentId],
  );
  const segments = useMemo(
    () => (summary && person && !yard ? studentShare(summary, person).segments : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [summary?.id, summary?.track, summary?.turns, person?.studentId, yard],
  );

  // L'ordine si fissa all'apertura (per clientId): correggere non fa saltare le schede.
  const [order] = useState(() => (markers ? ripassoOrder(markers) : []));
  const byKey = useMemo(() => new Map((markers ?? []).map((m) => [roadMarkerKey(m), m])), [markers]);
  const steps = useMemo(() => order.filter((k) => byKey.has(k)), [order, byKey]);

  const [idx, setIdx] = useState(0);
  const i = Math.max(0, Math.min(idx, steps.length - 1));
  const current = steps.length ? byKey.get(steps[i]) ?? null : null;
  const last = i === steps.length - 1;

  // Tutte eliminate: niente da ripassare.
  useEffect(() => {
    if (summary && !steps.length) router.back();
  }, [summary, steps.length, router]);

  const goTo = useCallback(
    (next: number) => {
      void Haptics.selectionAsync();
      setIdx(next);
    },
    [],
  );

  const onPin = useCallback(
    (key: string) => {
      const n = steps.indexOf(key);
      if (n >= 0 && n !== i) goTo(n);
    },
    [steps, i, goTo],
  );

  const mapInsets = useMemo(() => ({ top: insets.top + 56, bottom: insets.bottom + 10 + CARD_COVER }), [insets.top, insets.bottom]);

  if (!summary || !current) return <View style={s.root} />;

  const correct = () => openRoadMarkerSheet({ sessionId: summary.id, clientId: current.clientId, live: false });
  const pagellino = () => {
    ripassoHandoff.requestPagellino();
    router.back();
  };
  const done = () => {
    if (person) roadStore.markReviewed(person.studentId);
    router.back();
  };

  return (
    <View style={s.root} testID="road-ripasso">
      {yard ? (
        <YardHero height={246} style={{ marginTop: insets.top + 52 }} />
      ) : (
        <RoadRouteMap
          track={summary.track}
          segments={segments}
          markers={markers ?? summary.markers}
          stops={person ? undefined : summary.stops}
          interactive
          selectedId={roadMarkerKey(current)}
          onPressMarker={onPin}
          insets={mapInsets}
          style={StyleSheet.absoluteFill}
          edgePadding={40}
        />
      )}

      <View style={[s.bar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <View style={[s.chip, person && s.chipWho, V2_SHADOW.float]}>
          {person ? <Face userId={person.studentId} name={person.name} size={26} /> : null}
          <Text style={s.chipTx} testID="road-ripasso-count">
            {person ? `${firstNameOf(person.name)} · ` : ''}
            {i + 1} di {steps.length}
          </Text>
        </View>
        <IconButton icon="close" onPress={() => router.back()} label="Chiudi il ripasso" testID="road-ripasso-close" />
      </View>

      <Animated.View
        layout={SWITCH_LAYOUT}
        style={[s.card, V2_SHADOW.float, { bottom: insets.bottom + 10 }]}
      >
        <Animated.View key={steps[i]} entering={SWITCH_IN} exiting={SWITCH_OUT}>
          <MarkerCard marker={current} onMore={correct} />
        </Animated.View>

        <View style={s.actions}>
          {last ? (
            <>
              <Button
                variant={person ? 'primary' : 'secondary'}
                label="Fine"
                onPress={done}
                style={evaluationOn ? s.done : s.flex}
                testID="road-ripasso-done"
              />
              {evaluationOn ? (
                <Button label="Compila il pagellino" onPress={pagellino} style={s.flex} testID="road-ripasso-pagellino" />
              ) : null}
            </>
          ) : (
            <>
              {i > 0 ? (
                <IconButton
                  icon="chevron-back"
                  onPress={() => goTo(i - 1)}
                  label="Segnalazione precedente"
                  testID="road-ripasso-prev"
                  style={s.prev}
                />
              ) : null}
              <Button label="Avanti" onPress={() => goTo(i + 1)} style={s.flex} testID="road-ripasso-next" />
            </>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/** La segnalazione: miniatura col simbolo 3D, etichetta, giudizio · via · ora, nota. La testa apre la correzione. */
function MarkerCard({ marker: m, onMore }: { marker: RoadMarker; onMore: () => void }) {
  const mood = m.sentiment ? (m.sentiment === 'good' ? 'Fatto bene' : 'Da migliorare') : null;
  const sub = [mood, m.extentM ? `Tratto ${m.extentM} m` : null, m.street, formatHm(m.recordedAt)].filter(Boolean).join(' · ');
  return (
    <View>
      <Pressable
        onPress={onMore}
        style={({ pressed }) => [s.head, pressed && { opacity: 0.55 }]}
        accessibilityRole="button"
        accessibilityLabel={`Correggi «${m.label}»`}
        testID="road-ripasso-more"
      >
        <View style={s.sy}>
          <Image source={markerArt(m.kind)} style={s.img} resizeMode="contain" />
        </View>
        <View style={s.tx}>
          <Text style={s.title} numberOfLines={2}>{m.label}</Text>
          <Text style={s.sub} numberOfLines={2}>{sub}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
      </Pressable>
      {m.note ? <ExpandableText text={m.note} numberOfLines={3} style={s.note} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // Capsula bianca sospesa sopra la mappa, come «Cerca sulla mappa» di Airbnb.
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', backgroundColor: '#FFFFFF' },
  chipWho: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 7 },
  chipTx: { ...V2_TYPE.rowTitle, fontSize: 14, fontVariant: ['tabular-nums'] },
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    padding: ab(16),
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: ab(14) },
  sy: { width: ab(64), height: ab(64), alignItems: 'center', justifyContent: 'center' }, // Icona 3D trasparente sul fondo, niente riquadro grigio dietro (Tiziano 16/12/2026: niente box nel box).
  img: { width: ab(44), height: ab(44) },
  tx: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.rowTitle, fontSize: ab(20), lineHeight: ab(24) },
  sub: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18), marginTop: 3, fontVariant: ['tabular-nums'] },
  note: { ...V2_TYPE.body, color: V2.ink2, marginTop: ab(12) },
  actions: { flexDirection: 'row', alignItems: 'center', gap: ab(10), marginTop: ab(16) },
  prev: { width: V2_CTA_HEIGHT, height: V2_CTA_HEIGHT, borderRadius: V2_CTA_HEIGHT / 2, backgroundColor: V2.fill },
  flex: { flex: 1 },
  // «Fine» accanto a «Compila il pagellino»: largo quanto basta, il resto alla CTA.
  done: { width: 104 },
});
