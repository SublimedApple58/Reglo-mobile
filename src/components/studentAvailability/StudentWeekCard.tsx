import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { ClaySurface } from '../clay';
import { StudentWeekGrid } from './StudentWeekGrid';
import { CLAY } from '../../theme/clay';
import type { StudentAvailabilityBand, StudentRangeRules, StudentRangesByDay } from '../../types/regloApi';
import { momentsCount, momentsText } from '../../utils/studentGrid';

/**
 * REG-819 — la settimana a riquadri in piccolo, in una card: riepiloghi
 * («Tutto giusto?») e foglio dello staff. Sola lettura; chi la monta la può
 * avvolgere in un `Pressable` per tornare a cambiarla.
 */
export function StudentWeekCard({
  days,
  bands,
  rules,
  title,
  style,
}: {
  days: StudentRangesByDay;
  bands: StudentAvailabilityBand[];
  rules?: StudentRangeRules;
  title: string;
  style?: StyleProp<ViewStyle>;
}) {
  const count = momentsCount(days, bands);
  return (
    <ClaySurface style={[s.card, style]} padded={false}>
      <View style={s.head}>
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        {count ? <Text style={s.count}>{momentsText(count)}</Text> : null}
      </View>
      <StudentWeekGrid days={days} bands={bands} rules={rules} compact />
    </ClaySurface>
  );
}

const s = StyleSheet.create({
  card: { marginTop: 14, borderRadius: 28, paddingTop: 16, paddingBottom: 14, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 6 },
  title: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.2 },
  count: { fontSize: 14.5, color: CLAY.ink3 },
});
