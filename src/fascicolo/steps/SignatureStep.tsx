import React, { useCallback, useRef, useState } from 'react';
import { Alert, Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import { V2_FONT } from '../../theme/fonts';
import { V2 } from '../../theme/v2';
import { useDossierExit } from '../dossierFlow';
import { useRedoNotice } from '../redoNotice';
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
 * Piano 008, tavola 7 e anteprima 009/fascicolo 08 — «La tua firma»: si firma
 * col dito nel riquadro col filo (linea di base, «Cancella» in basso a destra), poi «Usa questa firma» la salva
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
  const redo = Boolean(useRedoNotice());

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
      {/* Mentre si firma la pagina resta ferma (Tiziano 15/12/2026): il passo non scorre mai. */}
      <DossierStep title="La tua firma" subtitle="Finirà sulla tua patente." scroll={false} testID="signature-step">
        <View
          style={s.pad}
          onLayout={(e) => (size.current = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
          accessibilityLabel="Firma qui"
          testID="signature-pad"
          {...pan.panHandlers}
        >
          {keep ? <Image source={{ uri: saved! }} style={s.sig} resizeMode="contain" /> : null}
          {!keep && !ink ? <Text style={s.hint}>Firma qui</Text> : null}
          <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
            {all.map((stroke, i) => (
              <Path key={i} d={toPath(stroke)} stroke={V2.ink} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
          </Svg>
          <View style={s.base} pointerEvents="none" />
          {/* «Cancella» sottolineato in basso a destra (anteprima 009/fascicolo 08), al posto della × piccola. */}
          <Pressable
            onPress={clear}
            disabled={saving || !(keep || ink)}
            hitSlop={12}
            style={({ pressed }) => [s.clear, pressed && s.pressed]}
            accessibilityRole="button"
            testID="signature-clear"
          >
            <Text style={s.clearText}>Cancella</Text>
          </Pressable>
        </View>
        <RedoReason />
      </DossierStep>
    </DossierStepShell>
  );
}

// Anteprima 009/fascicolo 08: riquadro bianco alto 220 col filo #DDDDDD, raggio 12;
// linea di base a 20 dai lati e 56 dal fondo, «Firma qui» 14 grigio sopra, «Cancella» 600/14 sottolineato.
const s = StyleSheet.create({
  pad: { height: 220, marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: V2.lineStrong, backgroundColor: V2.bg, overflow: 'hidden' },
  sig: { position: 'absolute', left: 20, right: 20, top: 16, bottom: 60 },
  hint: { position: 'absolute', left: 20, bottom: 64, fontFamily: V2_FONT.regular, fontSize: 14, lineHeight: 20, color: V2.ink3 },
  base: { position: 'absolute', left: 20, right: 20, bottom: 56, height: 1, backgroundColor: V2.lineStrong },
  clear: { position: 'absolute', right: 16, bottom: 16 },
  clearText: { fontFamily: V2_FONT.semibold, fontSize: 14, lineHeight: 20, color: V2.ink, textDecorationLine: 'underline' },
  pressed: { opacity: 0.55 },
});
