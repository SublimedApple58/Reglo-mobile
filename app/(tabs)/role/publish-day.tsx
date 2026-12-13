import React, { useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import RangesEditor from '../../../src/components/RangesEditor';
import { Button, FormSheet, ListRow, ListSection } from '../../../src/components/v2';
import { publishDayStore } from '../../../src/stores/publishDayStore';
import { TimeRange } from '../../../src/types/regloApi';
import { SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../../../src/utils/motion';
import { useRangeLocations } from '../../../src/hooks/useRangeLocations';

const DEFAULT_RANGES: TimeRange[] = [{ startMinutes: 540, endMinutes: 1080 }];

const minutesToDate = (m: number): Date => {
  const d = new Date();
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d;
};

/**
 * Orari di un giorno — v2 (fase Agenda-M, 13/12/2026): titolo centrato
 * accanto alla X (il giorno), «Disponibile» interruttore, sotto le fasce;
 * «Salva» nero in fondo. Niente frasi di servizio.
 */
export default function PublishDayScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(publishDayStore.subscribe, publishDayStore.get);
  // REG-705c: luogo della fascia (solo con la disponibilità per luogo accesa).
  const rangeLocations = useRangeLocations();

  const [available, setAvailable] = useState<boolean>(data?.available ?? false);
  const [ranges, setRanges] = useState<TimeRange[]>(
    data?.ranges && data.ranges.length ? data.ranges : [...DEFAULT_RANGES],
  );

  if (!data) return <View style={s.empty} />;

  const handlePickTime = (index: number, field: 'start' | 'end') => {
    const range = ranges[index];
    if (!range) return;
    const mins = field === 'start' ? range.startMinutes : range.endMinutes;
    const key = field === 'start' ? 'startMinutes' : 'endMinutes';
    data.openTimePicker(minutesToDate(mins), (d) => {
      const m = d.getHours() * 60 + d.getMinutes();
      setRanges((prev) => prev.map((r, i) => (i === index ? { ...r, [key]: m } : r)));
    });
  };

  const handleSave = () => {
    data.onSave(available, available ? ranges : []);
    router.back();
  };

  return (
    <FormSheet
      title={data.dayLabel}
      testID="publish-day-sheet"
      cta={<Button label="Salva" onPress={handleSave} testID="publish-day-save" />}
    >
      <ListSection first flush detail>
        <ListRow key="disp" icon="calendar" label="Disponibile" toggle={{ value: available, onChange: setAvailable }} testID="publish-day-available" />
      </ListSection>

      {available ? (
        <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT}>
          <RangesEditor
            ranges={ranges}
            onChange={setRanges}
            onPickTime={handlePickTime}
            onAddRange={() => setRanges((prev) => [...prev, { startMinutes: 540, endMinutes: 1080 }])}
            {...(rangeLocations.enabled
              ? {
                  locationLabel: rangeLocations.nameFor,
                  onPickLocation: (index: number) => {
                    const range = ranges[index];
                    if (!range) return;
                    rangeLocations.pickLocation({
                      range,
                      dayLabel: data.dayLabel,
                      onPick: (locationId) =>
                        setRanges((prev) => prev.map((r, i) => (i === index ? { ...r, locationId } : r))),
                    });
                  },
                }
              : {})}
          />
        </Animated.View>
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
});
