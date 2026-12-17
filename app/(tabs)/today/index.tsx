import React from 'react';
import { Redirect } from 'expo-router';

/**
 * «Oggi» non è più una tab (piano 018, 17/12/2026): quel che serviva sta
 * nell'Agenda. La rotta resta per i fogli Road aperti da questo stack; chi ci
 * arriva (link vecchi) torna all'Agenda.
 */
export default function TodayRoute() {
  return <Redirect href="/(tabs)/home" />;
}
