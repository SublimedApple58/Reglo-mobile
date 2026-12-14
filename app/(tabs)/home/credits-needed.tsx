import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button, FormSheet } from '../../../src/components/v2';
import { CreditsText, PiggyHero } from '../../../src/components/credits/CreditsHero';
import { ab } from '../../../src/theme/v2';

/**
 * REG-784 — foglio «Crediti finiti / Mancano 30 minuti»: si apre quando
 * l'allievo prova a prendere una guida che i suoi crediti non coprono
 * (prenotazione, posto liberato, ultimo minuto, scambio). Il server manda il
 * titolo; la riga dice cosa fare.
 *
 * v2 (piano 004 fase 5): form sheet v2 con la X piatta, al centro il
 * salvadanaio (momento: il 3D grande è ammesso, senza alone) come lo stato
 * vuoto di Airbnb, «Ho capito» nero a tutta larghezza nel piede.
 */
export default function CreditsNeededSheet() {
  const router = useRouter();
  const { title, line, cta } = useLocalSearchParams<{ title?: string; line?: string; cta?: string }>();
  return (
    <FormSheet
      testID="credits-needed-sheet"
      cta={<Button label={cta || 'Ho capito'} onPress={() => router.back()} testID="credits-needed-ok" />}
    >
      <View style={{ alignItems: 'center', marginTop: -ab(48), paddingBottom: ab(8) }}>
        <PiggyHero size={ab(112)} />
        <CreditsText title={title || 'Crediti finiti'} line={line || 'Ricarica in segreteria e prenoti.'} />
      </View>
    </FormSheet>
  );
}
