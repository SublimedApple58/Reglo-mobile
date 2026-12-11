import React, { useCallback, useRef, useState } from 'react';
import { Alert, Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { useDossierExit, useDossierFlow } from '../dossierFlow';
import { DossierStep, DossierStepShell, RedoReason, useStepDirection } from './DossierStepShell';

type Point = { x: number; y: number };
type Stroke = Point[];
const STROKE_WIDTH = 3;

const toPath = (stroke: Stroke) => {
  if (!stroke.length) return '';
  const [first, ...rest] = stroke;
  if (!rest.length) return `M ${first.x} ${first.y} L ${first.x + 0.01} ${first.y}`;
  return `M ${first.x} ${first.y} ` + rest.map((p) => `L ${p.x} ${p.y}`).join(' ');
};

/**
 * Piano 008, tavola 7 — «La tua firma»: si firma col dito dentro la card
 * (riga, «×», «Cancella» in alto a destra), poi «Usa questa firma» la salva
 * (stesso invio di Profilo › Firma) e va avanti. Con una firma già salvata la
 * card la mostra: «Cancella» la toglie per rifarla, «Continua» va avanti.
 * In «Da sistemare» si va avanti solo con una firma nuova.
 */
export function SignatureStep() {
  const queryClient = useQueryClient();
  const { user, activeCompanyId, refreshMe } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  const saved = user?.signatureUrl ?? null;
  const redo = Boolean(useDossierFlow()?.notice);

  // La firma salvata si vede finché non si tocca «Cancella» (o non si firma).
  const [showSaved, setShowSaved] = useState(Boolean(saved) && !redo);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const [saving, setSaving] = useState(false);
  const size = useRef({ width: 0, height: 0 });
  const live = useRef<Stroke>([]);
  const busy = useRef(false);
  busy.current = saving;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !busy.current,
      onMoveShouldSetPanResponder: () => !busy.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        setShowSaved(false);
        live.current = [{ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }];
        setCurrent([...live.current]);
      },
      onPanResponderMove: (e) => {
        live.current = [...live.current, { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }];
        setCurrent([...live.current]);
      },
      onPanResponderRelease: () => {
        const done = live.current;
        live.current = [];
        setCurrent(null);
        if (done.length) setStrokes((prev) => [...prev, done]);
      },
      onPanResponderTerminate: () => {
        live.current = [];
        setCurrent(null);
      },
    }),
  ).current;

  const clear = useCallback(() => {
    setShowSaved(false);
    setStrokes([]);
    setCurrent(null);
    live.current = [];
  }, []);

  const leave = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
    exit.done();
  };

  const save = async () => {
    const { width, height } = size.current;
    if (!strokes.length || !width || !height || saving) return;
    setSaving(true);
    try {
      await regloApi.uploadSignature({ strokes: strokes.map((points) => ({ points })), width, height, strokeWidth: STROKE_WIDTH });
      await refreshMe();
      await leave();
    } catch (error) {
      Alert.alert('Salvataggio non riuscito', error instanceof Error ? error.message : 'Riprova tra poco.');
      setSaving(false);
    }
  };

  const ink = strokes.length > 0 || Boolean(current?.length);
  const all = current ? [...strokes, current] : strokes;
  const keep = showSaved && Boolean(saved);

  return (
    <DossierStepShell
      stepKey="signature"
      direction={direction}
      progress={0.6}
      onBack={exit.leave}
      onClose={exit.close}
      cta={
        keep
          ? { title: 'Continua', onPress: leave, testID: 'signature-cta' }
          : { title: 'Usa questa firma', onPress: save, loading: saving, disabled: !strokes.length, testID: 'signature-cta' }
      }
    >
      <DossierStep art="penna" title="La tua firma" subtitle="Finirà sulla tua patente." testID="signature-step">
        <View
          style={[s.pad, CLAY_SHADOW.raise]}
          onLayout={(e) => (size.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
          accessibilityLabel="Firma qui"
          testID="signature-pad"
          {...pan.panHandlers}
        >
          {keep ? <Image source={{ uri: saved! }} style={s.sig} resizeMode="contain" /> : null}
          {!keep && !ink ? <Text style={s.hint}>Firma qui</Text> : null}
          <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
            {all.map((stroke, i) => (
              <Path key={i} d={toPath(stroke)} stroke="#111111" strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
          </Svg>
          <View style={s.base} pointerEvents="none" />
          <Text style={s.cross} pointerEvents="none">×</Text>
          {keep || ink ? (
            <Pressable
              onPress={clear}
              disabled={saving}
              hitSlop={6}
              style={({ pressed }) => [s.clear, CLAY_SHADOW.raiseSm, pressed && s.pressed]}
              accessibilityRole="button"
              testID="signature-clear"
            >
              <Text style={s.clearText}>Cancella</Text>
            </Pressable>
          ) : null}
        </View>
        <RedoReason />
      </DossierStep>
    </DossierStepShell>
  );
}

// Valori della tavola 7: card 300 alta a 16 dal bordo, riga a 226 (1,5 pt, 25%),
// «×» 500/22 al 35%, «Cancella» 36 alto, 600/15, a 16 dall'angolo.
const s = StyleSheet.create({
  pad: { height: 300, marginHorizontal: -8, borderRadius: 26, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  sig: { position: 'absolute', left: 28, right: 28, top: 60, height: 150 },
  hint: { position: 'absolute', left: 52, top: 192, fontSize: 17, color: CLAY.ink4 },
  base: { position: 'absolute', left: 28, right: 28, top: 226, height: 1.5, backgroundColor: 'rgba(17,17,17,0.25)' },
  cross: { position: 'absolute', left: 28, top: 200, fontSize: 22, fontWeight: '500', color: 'rgba(17,17,17,0.35)' },
  clear: { position: 'absolute', top: 16, right: 16, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#FFFFFF', justifyContent: 'center' },
  clearText: { fontSize: 15, fontWeight: '600', color: CLAY.ink },
  pressed: { opacity: 0.7 },
});
