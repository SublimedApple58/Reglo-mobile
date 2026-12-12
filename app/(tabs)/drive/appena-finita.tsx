import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, FormSheet } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { formatKm, formatMinutes, formatRange } from '../../../src/road/format';
import { lessonStudentName } from '../../../src/road/roadStore';
import { openRoadPagellino } from '../../../src/road/pagellino';
import { roadFreeStore } from '../../../src/road/freeStartStore';
import { SHEET_HANDOFF_MS } from '../../../src/road/entryFlow';
import { RoadNotesCard } from '../../../src/components/road/RoadNotesCard';

/**
 * «Appena finita» (Tiziano 28/10/2026): la guida appena chiusa col pagellino
 * da compilare. Si apre da sola sulla tab Road una volta per guida
 * (`pagellinoPrompt`, ricordato sul telefono da R1), così nella tab resta una sola CTA primaria («Parti
 * con»). Form sheet unico: niente maniglia, si chiude con la X o «Più tardi».
 */
export default function RoadAppenaFinitaSheet() {
  const router = useRouter();
  // Fotografia all'apertura: il foglio non cambia sotto le dita se la tab ricarica.
  const [seed] = useState(() => {
    const o = roadFreeStore.get();
    const id = o?.toClose?.sessionId;
    // REG-829: una guida senza percorso non è fra le ultime guide, arriva dentro `toClose`.
    return o?.toClose?.session ?? ((id && o?.recentSessions?.find((r) => r.id === id)) || null);
  });

  if (!seed) {
    // Niente da mostrare (dati cambiati nel frattempo): il foglio si richiude.
    setTimeout(() => router.back(), 0);
    return null;
  }

  const onCompile = () => {
    router.back();
    // Un foglio alla volta: il pagellino si presenta dopo la chiusura di questo.
    setTimeout(
      () => openRoadPagellino(router, seed.lesson, { showStayChip: false }, '/(tabs)/drive/pagellino'),
      SHEET_HANDOFF_MS,
    );
  };

  const numbers = [`${formatKm(seed.distanceMeters)} km`, `${formatMinutes(seed.durationSec)} min`,
    seed.markerBad ? `${seed.markerBad} da ripassare` : null].filter(Boolean).join(' · ');

  return (
    <FormSheet
      testID="road-appena-finita"
      cta={
        <View style={s.ctas}>
          <Button label="Compila il pagellino" onPress={onCompile} testID="road-tab-pagellino" />
          <Button label="Più tardi" variant="secondary" onPress={() => router.back()} testID="road-tab-later" />
        </View>
      }
    >
      <Text style={s.title} accessibilityRole="header" numberOfLines={2}>
        {lessonStudentName(seed.lesson)}
      </Text>
      <Text style={s.lead}>Appena finita · {formatRange(seed.lesson.startsAt, seed.endedAt ?? seed.lesson.endsAt)}</Text>
      <Text style={s.lead}>{numbers}</Text>
      {/* Giro Road (Tiziano 28/10): le note subito alla fine, nello stesso foglio. */}
      <RoadNotesCard router={router} lesson={seed.lesson} route="/(tabs)/drive/note" style={s.rows} />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  rows: { marginTop: ab(16) },
  ctas: { gap: ab(12) },
});
