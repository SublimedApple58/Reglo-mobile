import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { evaluationItemStore } from '../stores/evaluationItemStore';
import {
  EVALUATION_SCALES,
  MAX_EVALUATION_LABEL_LENGTH,
  asEvaluationScale,
  type EvaluationScale,
} from '../utils/evaluationSheet';
import { Button, FormSheet, Segmented, TextField } from './v2';
import { V2_TYPE, ab } from '../theme/v2';

/** Pausa dopo l'ultimo tasto prima di salvare il nome di una voce. */
const LABEL_DEBOUNCE_MS = 600;

/** Le stelline del pagellino sono gialle su web e app: deroga voluta al
 *  bianco/nero (vedi docs/features/evaluation-sheet.md). */
const GOLD = '#FACC15';

/**
 * v2 (12/12/2026): titolo a sinistra (il nome della voce), campo v2, scala col
 * selettore v2 e l'anteprima delle stelline; voce nuova = «Aggiungi voce» che
 * compare col nome scritto; voce esistente = «Elimina voce» rossa bordata nel
 * footer (foglio d'azione, §2.6), le modifiche si salvano da sole (detto in
 * grigio in fondo).
 *
 * Prima: foglio "voce del pagellino" — REG-639 clay: il form sheet unico (FORM_SHEET
 * + FormSheet). Nome (campo clay) + scala (segmentato clay, con l'anteprima
 * delle stelline), più l'eliminazione sulle voci già in elenco come testo
 * rosso. Restituisce i valori alla schermata, che li salva subito.
 * Voce nuova: «Aggiungi voce» (un nome a metà non deve creare voci). Voce già
 * in elenco: niente bottone, si salva da sola — la scala al tocco, il nome
 * 600 ms dopo l'ultimo tasto e comunque alla chiusura del foglio.
 */
export function EvaluationItemSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(evaluationItemStore.subscribe, evaluationItemStore.get);

  const [label, setLabel] = useState(data?.initial?.label ?? '');
  const [scaleMax, setScaleMax] = useState<EvaluationScale>(asEvaluationScale(data?.initial?.scaleMax));

  /* Salvataggio automatico (solo voce esistente). `latest` tiene i valori
     correnti per il flush alla chiusura; `lastLabel` l'ultimo nome valido
     mandato, così un campo svuotato non salva una voce senza nome. */
  const seed = useRef(data);
  const latest = useRef({ label, scaleMax });
  latest.current = { label, scaleMax };
  const lastLabel = useRef(data?.initial?.label ?? '');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const push = useCallback((nextLabel: string, nextScale: EvaluationScale) => {
    const d = seed.current;
    if (!d?.initial) return;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const clean = nextLabel.trim() || lastLabel.current;
    lastLabel.current = clean;
    d.onSubmit({ label: clean, scaleMax: nextScale });
  }, []);

  // Alla chiusura (X, gesto, indietro) il nome in sospeso si salva comunque.
  useEffect(
    () => () => {
      if (timer.current) push(latest.current.label, latest.current.scaleMax);
    },
    [push],
  );

  if (!data) return <View style={s.empty} />;

  const isNew = !data.initial;
  const trimmed = label.trim();
  const canSave = trimmed.length > 0;
  const remaining = MAX_EVALUATION_LABEL_LENGTH - label.length;

  const changeLabel = (next: string) => {
    setLabel(next);
    if (isNew) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push(next, latest.current.scaleMax), LABEL_DEBOUNCE_MS);
  };

  const changeScale = (next: EvaluationScale) => {
    setScaleMax(next);
    if (!isNew) push(latest.current.label, next);
  };

  const submit = () => {
    if (isNew) {
      if (!canSave) return;
      data.onSubmit({ label: trimmed, scaleMax });
    } else if (timer.current) {
      push(label, scaleMax);
    }
    router.back();
  };

  const confirmDelete = () => {
    Alert.alert(
      'Eliminare la voce?',
      `"${data.initial?.label ?? 'La voce'}" non comparirà più nei pagellini nuovi. Le valutazioni già date restano leggibili nello storico.`,
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Elimina',
          style: 'destructive',
          onPress: () => {
            data.onDelete?.();
            router.back();
          },
        },
      ],
    );
  };

  return (
    <FormSheet
      testID="evaluation-item-sheet"
      cta={
        isNew ? (
          canSave ? (
            <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
              <Button label="Aggiungi voce" onPress={submit} testID="evaluation-item-save" />
            </Animated.View>
          ) : undefined
        ) : data.onDelete ? (
          <Button label="Elimina voce" variant="danger" onPress={confirmDelete} testID="evaluation-item-delete" />
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header" numberOfLines={2}>
        {isNew ? 'Nuova voce' : data.initial?.label || 'Voce'}
      </Text>

      <View style={s.field}>
        <TextField
          label="Nome della voce"
          value={label}
          onChangeText={changeLabel}
          autoFocus={isNew}
          maxLength={MAX_EVALUATION_LABEL_LENGTH}
          placeholder="Es. Manovre e parcheggio"
          returnKeyType="done"
          onSubmitEditing={submit}
          testID="evaluation-item-label"
        />
        {remaining <= 12 ? <Text style={s.hint}>{`${remaining} caratteri rimasti`}</Text> : null}
      </View>

      <Text style={s.section}>Scala</Text>
      <Segmented
        options={EVALUATION_SCALES.map((scale) => ({ value: String(scale), label: `${scale} stelline` }))}
        value={String(scaleMax)}
        onChange={(v) => changeScale(asEvaluationScale(Number(v)))}
        testID="evaluation-item-scale"
      />
      <View style={s.stars} accessibilityLabel={`${scaleMax} stelline`}>
        {Array.from({ length: scaleMax }, (_, i) => (
          <Ionicons key={i} name="star" size={20} color={GOLD} />
        ))}
      </View>

      <Text style={s.foot}>
        {isNew
          ? 'Gli istruttori la valutano nel pagellino di ogni guida.'
          : 'Le modifiche si salvano da sole.'}
      </Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  field: { marginTop: ab(24) },
  hint: { ...V2_TYPE.meta, marginTop: ab(8) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(12) },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 3, marginTop: ab(16) },
  foot: { ...V2_TYPE.meta, marginTop: ab(24) },
});
