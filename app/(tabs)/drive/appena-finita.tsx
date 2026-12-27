import React, { useState } from 'react';
import { ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Button, Face, FormSheet, SheetHero, StatBox } from '../../../src/components/v2';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { iconFit } from '../../../src/components/v2/iconFit';
import { formatKm, formatMinutes, formatRange } from '../../../src/road/format';
import { lessonStudentName } from '../../../src/road/roadStore';
import { openRoadPagellino } from '../../../src/road/pagellino';
import { roadFreeStore } from '../../../src/road/freeStartStore';
import { SHEET_HANDOFF_MS } from '../../../src/road/entryFlow';
import { RoadNotesCard } from '../../../src/components/road/RoadNotesCard';
import { VITA_ART } from '../../../src/theme/vitaArt';

const PERSONE = require('../../../assets/icons3d-ai/persone.png') as ImageSourcePropType;

/**
 * v2 (blocco C, 13/12/2026): come il promemoria di Airbnb a fine soggiorno
 * («Com'è andato?»): titolo «Guida finita» centrato accanto alla X, orario
 * sotto; al centro il volto dell'allievo e il nome; i numeri nel riquadro a
 * colonne come il foglio della guida Road; la riga Nota; UNA CTA nera
 * «Compila il pagellino» nel piede (la X fa da «Più tardi»).
 *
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

  const d = new Date(seed.lesson.startsAt).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  const dayLabel = d.charAt(0).toUpperCase() + d.slice(1);
  const markers = 'markerCount' in seed ? seed.markerCount : null;
  const name = lessonStudentName(seed.lesson);
  const stats = [
    { label: 'Distanza', value: formatKm(seed.distanceMeters), unit: 'km' },
    { label: 'Di guida', value: formatMinutes(seed.durationSec), unit: 'min' },
    ...(markers != null ? [{ label: 'Segnalazioni', value: String(markers) }] : []),
  ];

  return (
    <FormSheet
      testID="road-appena-finita"
      cta={<Button label="Compila il pagellino" onPress={onCompile} testID="road-tab-pagellino" />}
    >
      {/* Piano 011: il risultato come titolo grande (foglio di Airbnb con la casetta); chi e quando sotto. */}
      <SheetHero
        lead={
          seed.lesson.exam || seed.lesson.group ? (
            // Esame e guida di gruppo non hanno UN allievo: l'icona 3D al posto del volto.
            <Image source={seed.lesson.exam ? VITA_ART.esameGuida : PERSONE} style={seed.lesson.exam ? EXAM_FIT : s.art} contentFit="contain" />
          ) : (
            <Face userId={seed.lesson.student?.id ?? null} name={name} size={ab(88)} />
          )
        }
        title="Guida finita"
        subtitle={`${name} · ${dayLabel} · ${formatRange(seed.lesson.startsAt, seed.endedAt ?? seed.lesson.endsAt)}`}
      />
      <StatBox items={stats} style={s.stats} testID="road-appena-finita-stats" />
      {/* Giro Road (Tiziano 28/10): le note subito alla fine, nello stesso foglio. */}
      <RoadNotesCard router={router} lesson={seed.lesson} route="/(tabs)/drive/note" style={s.rows} />
    </FormSheet>
  );
}

// La strada d'esame è larga e bassa: stessa altezza delle persone, più larga.
const EXAM_FIT = iconFit(VITA_ART.esameGuida, ab(112), ab(136));

const s = StyleSheet.create({
  art: { width: ab(112), height: ab(112) },
  stats: { marginTop: ab(28) },
  rows: { marginTop: ab(8) },
});
