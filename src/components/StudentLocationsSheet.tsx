import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import { studentLocationsStore } from '../stores/studentLocationsStore';
import { Button, Checkbox, FormSheet } from './v2';
import { V2, V2_TYPE, ab } from '../theme/v2';

/**
 * Form sheet «Luoghi» dell'allievo (REG-705, anteprima approvata da Tiziano
 * il 03/11). Scelta multipla dei luoghi dove fa guida; il principale (REG-392)
 * si sceglie tra i luoghi spuntati con «Rendi principale». Nessun luogo = vede
 * tutti i luoghi. «Salva» compare solo con modifiche e aggiorna la scheda sulla
 * risposta del backend.
 *
 * v2 (12/12/2026): titolo a sinistra senza sottotitolo (la spiegazione scende
 * in fondo, grigia); righe come i filtri di Airbnb con la casella v2 a destra.
 */
export function StudentLocationsSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(studentLocationsStore.subscribe, studentLocationsStore.get);

  const [picked, setPicked] = useState<string[]>(data?.selectedIds ?? []);
  const [primary, setPrimary] = useState<string | null>(data?.primaryId ?? null);
  const [saving, setSaving] = useState(false);

  const dirty = useMemo(() => {
    if (!data) return false;
    const a = [...picked].sort().join(',');
    const b = [...data.selectedIds].sort().join(',');
    return a !== b || (picked.length > 0 && primary !== data.primaryId);
  }, [data, picked, primary]);

  if (!data) return <View style={s.root} />;

  const toggle = (id: string) => {
    if (saving) return;
    Haptics.selectionAsync().catch(() => {});
    const next = picked.includes(id) ? picked.filter((v) => v !== id) : [...picked, id];
    setPicked(next);
    // Il principale resta tra i luoghi scelti: se lo togli passa al primo.
    if (next.length && !(primary && next.includes(primary))) {
      setPrimary(data.locations.find((l) => next.includes(l.id))?.id ?? null);
    }
  };

  const makePrimary = (id: string) => {
    if (saving) return;
    Haptics.selectionAsync().catch(() => {});
    setPrimary(id);
  };

  const save = async () => {
    setSaving(true);
    try {
      await data.onSave({ locationIds: picked, primaryId: picked.length ? primary : null });
      // Riuscito: `saving` resta vero fino allo smontaggio, così `dirty` (legato
      // a `!saving`, regola di FormSheet) è già falso quando il foglio si chiude
      // e non compare «Vuoi uscire senza salvare?» su luoghi già salvati (REG-814).
      router.back();
    } catch {
      // L'errore lo mostra chi salva; il foglio resta aperto con le scelte.
      setSaving(false);
    }
  };

  const firstName = data.studentName?.trim().split(/\s+/)[0] ?? null;

  return (
    <FormSheet
      testID="student-locations-sheet"
      busy={saving}
      dirty={dirty && !saving}
      cta={
        dirty ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={save} busy={saving} testID="student-locations-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Luoghi</Text>
      <View style={s.list}>
        {data.locations.map((l) => {
          const on = picked.includes(l.id);
          const isPrimary = on && primary === l.id;
          return (
            <Pressable
              key={l.id}
              onPress={() => toggle(l.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={l.name}
              style={({ pressed }) => [s.row, pressed && s.pressed]}
              testID={`student-location-${l.id}`}
            >
              <View style={s.texts}>
                <Text style={s.name} numberOfLines={1}>{l.name}</Text>
                <Text style={s.sub} numberOfLines={1}>
                  {l.isPrecise && l.address ? l.address : 'Posizione generica'}
                </Text>
                {isPrimary ? (
                  <Text style={s.main}>Principale</Text>
                ) : on ? (
                  <Pressable onPress={() => makePrimary(l.id)} hitSlop={8} testID={`student-location-primary-${l.id}`} style={s.linkWrap}>
                    <Text style={s.link}>Rendi principale</Text>
                  </Pressable>
                ) : null}
              </View>
              <Checkbox on={on} />
            </Pressable>
          );
        })}
      </View>
      <Text style={s.foot}>
        {picked.length
          ? `${firstName ?? 'L’allievo'} vede solo le disponibilità dei luoghi scelti. Il principale precompila il luogo delle guide.`
          : `Nessun luogo scelto: ${firstName ?? 'l’allievo'} vede tutti i luoghi.`}
      </Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  list: { marginTop: ab(8) },
  // Come i filtri di Airbnb: voce a sinistra, casella a destra, tutta la riga si tocca.
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(16) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  name: { ...V2_TYPE.rowTitle },
  sub: { ...V2_TYPE.rowDetail, marginTop: 3.5 },
  main: { ...V2_TYPE.meta, color: V2.ink, marginTop: ab(6) },
  linkWrap: { alignSelf: 'flex-start', marginTop: ab(6) },
  // Link grigio sottolineato (design system, regole dalle valutazioni Airbnb).
  link: { ...V2_TYPE.meta, textDecorationLine: 'underline' },
  foot: { ...V2_TYPE.meta, marginTop: ab(16) },
});
