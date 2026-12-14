import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { V2, V2_TYPE } from '../../theme/v2';

/**
 * Tessera della data (tavola 82, tab Guide «In programma» e righe «Prossime
 * guide» della Home): giorno della settimana piccolo e numero; la PROSSIMA
 * guida ha il numero nel tondo lime con la cifra verde scuro (il lime non
 * tocca il nero, §1.1.0). Riempie il posto della miniatura (64, raggio 12).
 */
export const DateTile = memo(function DateTile({ iso, next }: { iso: string; next: boolean }) {
  const d = new Date(iso);
  const wd = d.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');
  return (
    <View style={s.tile}>
      <Text style={s.wd}>{wd}</Text>
      <View style={[s.day, next && s.dayNext]}>
        <Text style={[s.dayTx, next && s.dayTxNext]}>{d.getDate()}</Text>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  tile: { flex: 1, backgroundColor: '#F7F7F7', alignItems: 'center', justifyContent: 'center' },
  wd: { ...V2_TYPE.footnote, fontSize: 12, lineHeight: 14 },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dayNext: { backgroundColor: V2.brand },
  dayTx: { ...V2_TYPE.headline, lineHeight: 22 },
  dayTxNext: { color: V2.onBrand },
});
