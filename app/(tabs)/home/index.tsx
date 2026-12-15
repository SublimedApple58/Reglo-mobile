import React, { useEffect } from 'react';
import { useNavigation } from 'expo-router';
import { RoleHomeScreen } from '../../../src/screens/RoleHomeScreen';
import { onAgendaDidAppear } from '../../../src/components/TabPlusMenu';

type TransitionEnd = { data?: { closing?: boolean } };

export default function HomeRoute() {
  const navigation = useNavigation();
  // Voce del «+» scelta da una schermata sopra l'Agenda: parte a ritorno finito.
  useEffect(
    () =>
      (navigation.addListener as (type: string, cb: (e: TransitionEnd) => void) => () => void)('transitionEnd', (e) => {
        if (!e.data?.closing) onAgendaDidAppear();
      }),
    [navigation],
  );
  return <RoleHomeScreen />;
}
