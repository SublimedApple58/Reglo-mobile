import React from 'react';
import { StyleSheet, View } from 'react-native';
import { V2 } from '../../theme/v2';

/** Cerchio di scelta di Airbnb (scelta singola): filo grigio; scelto = anello nero spesso. */
export function Radio({ on }: { on: boolean }) {
  return <View style={[s.radio, on && s.on]} />;
}

const s = StyleSheet.create({
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#B0B0B0' },
  on: { borderWidth: 7, borderColor: V2.ink },
});
