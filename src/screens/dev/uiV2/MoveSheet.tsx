import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { V2, V2_TYPE } from '../../../theme/v2';
import { Button, FormSheet, Segmented } from '../../../components/v2';
import { DemoLesson, lessonById, localStore, useLocal, withLocal } from './data';

type Day = DemoLesson['day'];
const SLOTS: Record<Day, Array<[string, string]>> = {
  oggi: [['14:00', '15:00'], ['17:30', '18:30'], ['18:30', '19:30']],
  domani: [['09:30', '10:30'], ['12:00', '13:00'], ['15:00', '16:00'], ['17:00', '18:00']],
};

/**
 * Azione rapida = form sheet nativo (design system v2): alto quanto il
 * contenuto, niente grabber, X piatta in alto a destra, si chiude anche
 * trascinando giù (`FormSheet` v2). «Sposta» resta spento finché non scegli un altro orario.
 */
export function UiV2MoveSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const local = useLocal();
  const base = lessonById(id);
  const lesson = base ? withLocal(base, local) : undefined;
  const [day, setDay] = useState<Day>(lesson?.day ?? 'oggi');
  const [pick, setPick] = useState<string | null>(null);
  const slots = useMemo(() => SLOTS[day], [day]);
  if (!lesson) return null;
  const current = `${lesson.day}-${lesson.start}`;

  return (
    <FormSheet
      title="Sposta la guida"
      subtitle={`${lesson.student} · ${lesson.day === 'oggi' ? 'oggi' : 'domani'} ${lesson.start}`}
      cta={
        <Button
          label="Sposta"
          disabled={!pick}
          onPress={() => {
            if (!pick) return;
            const [d, start] = pick.split('-') as [Day, string];
            const end = SLOTS[d].find(([x]) => x === start)![1];
            localStore.move(lesson.id, { day: d, start, end });
            router.back();
          }}
        />
      }
    >
      <Segmented
        options={[
          { value: 'oggi', label: 'Oggi' },
          { value: 'domani', label: 'Domani' },
        ]}
        value={day}
        onChange={(d) => {
          setDay(d);
          setPick(null);
        }}
      />

      <View style={s.list}>
        {slots.map(([a, b], i) => {
          const key = `${day}-${a}`;
          const on = pick === key;
          return (
            <Pressable
              key={key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setPick(key === current ? null : key);
              }}
              style={({ pressed }) => [s.slot, i === slots.length - 1 && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <Text style={[s.slotText, on && { fontWeight: '600' }]}>
                {a}–{b}
              </Text>
              {on ? <Ionicons name="checkmark" size={22} color={V2.ink} /> : null}
            </Pressable>
          );
        })}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  list: { marginTop: 8 },
  slot: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
  slotText: { ...V2_TYPE.body, fontVariant: ['tabular-nums'] },
});
