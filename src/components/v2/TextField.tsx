import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

/** Posto del campo in un gruppo (Airbnb: Nome sopra Cognome in UNA cornice, un filo in mezzo). */
export type FieldPosition = 'single' | 'top' | 'middle' | 'bottom';

/**
 * Campo di testo v2, come i campi di Airbnb («Nome legale», «Numero di
 * telefono»): riquadro con il filo grigio e raggio 12, l'etichetta piccola
 * grigia DENTRO in alto e il valore 16 nero sotto; acceso = filo nero da 2.
 * Cursore e selezione neri (mai il blu di sistema).
 *
 * Gruppi (accesso, registrazione): `position` `top` / `middle` / `bottom`
 * fonde i campi in una cornice sola come «Completa la registrazione» di
 * Airbnb; il campo acceso passa sopra gli altri col suo filo nero.
 * `trailing`: un comando dentro il campo, a destra («Mostra» della password).
 *
 * Margini e spaziature vanno in `containerStyle` (il riquadro); `style` resta
 * al testo che si scrive. Prima i margini finivano dentro e il campo restava
 * attaccato a ciò che sta sopra (tavola 41).
 */
export const TextField = forwardRef<
  TextInput,
  TextInputProps & {
    label: string;
    error?: boolean;
    containerStyle?: StyleProp<ViewStyle>;
    position?: FieldPosition;
    trailing?: React.ReactNode;
  }
>(function TextField({ label, error, style, containerStyle, onFocus, onBlur, position = 'single', trailing, ...rest }, ref) {
  const [focus, setFocus] = useState(false);
  // Sopra Road di notte (`SheetNightContext`): filo grigio scuro, testo chiaro.
  const night = useSheetNight();
  const grouped = position !== 'single';
  // Tutto il riquadro accende il campo, anche l'etichetta in alto (Airbnb): prima il tocco
  // sull'etichetta («Cognome») non arrivava al TextInput, che occupa solo la parte bassa.
  const inner = useRef<TextInput>(null);
  useImperativeHandle(ref, () => inner.current as TextInput, []);
  return (
    <Pressable
      onPress={() => inner.current?.focus()}
      disabled={rest.editable === false}
      accessible={false}
      style={[
        // Lo stile del riquadro non cambia MAI col focus (né bordo né padding): cornice e filo nero sono
        // strati a parte (`FieldChrome`), così il filo entra in dissolvenza e la vista nativa resta ferma.
        s.box,
        night && sn.box,
        grouped && GROUPED.box,
        // zIndex FISSO (mai legato al focus): su iOS (Fabric) un cambio di zIndex riordina le viste native,
        // il TextInput esce e rientra nella finestra e perde il focus appena l'ha preso (14/12/2026, «Accedi»).
        // Nel gruppo i campi stanno sempre sopra la cornice: il riquadro nero del campo acceso si vede.
        grouped && s.raised,
        containerStyle,
      ]}
    >
      <FieldChrome position={position} focus={focus} error={!!error} night={night} />
      <View style={s.texts}>
        <Text style={[s.label, night && sn.label]} numberOfLines={1}>
          {label}
        </Text>
        <TextInput
          ref={inner}
          {...rest}
          accessibilityLabel={label}
          placeholderTextColor={night ? SHEET_NIGHT.ink4 : V2.ink3}
          selectionColor={night ? SHEET_NIGHT.ink : V2.ink}
          cursorColor={night ? SHEET_NIGHT.ink : V2.ink}
          keyboardAppearance={night ? 'dark' : rest.keyboardAppearance}
          onFocus={(e) => {
            setFocus(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            onBlur?.(e);
          }}
          style={[rest.multiline ? s.input : s.inputLine, night && sn.input, style]}
        />
      </View>
      {trailing ? <View style={s.trailing}>{trailing}</View> : null}
    </Pressable>
  );
});

/**
 * Campo che non si scrive ma si sceglie (data di nascita): stessa cornice di
 * `TextField`, valore nero o segnaposto grigio, freccia giù a destra. `active`
 * = la scelta è aperta (filo nero da 2), come un campo acceso.
 */
export function SelectField({
  label,
  value,
  placeholder,
  onPress,
  active,
  testID,
}: {
  label: string;
  value?: string | null;
  placeholder: string;
  onPress?: () => void;
  active?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value ?? placeholder}`}
      style={s.box}
      testID={testID}
    >
      <FieldChrome position="single" focus={!!active} error={false} />
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[s.input, !value && s.placeholder]} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
      </View>
      {onPress ? <Ionicons name="chevron-down" size={16} color={V2.ink} style={s.chevron} /> : null}
    </Pressable>
  );
}

/** «Mostra» / «Nascondi» dentro il campo password (`trailing`), sottolineato come in Airbnb. */
export function PasswordReveal({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <Text onPress={onToggle} suppressHighlighting style={s.reveal} accessibilityRole="button">
      {visible ? 'Nascondi' : 'Mostra'}
    </Text>
  );
}

/**
 * Cornice di un gruppo di campi (Nome sopra Cognome, Email sopra Password):
 * un solo riquadro grigio raggio 12, un filo fra i campi; il campo acceso si
 * disegna il suo riquadro nero da 2 sopra. I campi dentro vanno con
 * `position` `top` / `middle` / `bottom`.
 *
 * Perché non i raggi per angolo sui campi: su iOS un bordo con angoli diversi
 * diventa un'immagine stirata e lascia due sbavature grigie dove i campi si
 * toccano (visto il 14/12/2026 su «Accedi»). Qui ogni riquadro ha un raggio solo.
 */
export function FieldGroup({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[GROUPED.group, style]}>
      {children}
      <View pointerEvents="none" style={GROUPED.frame} />
    </View>
  );
}

/** Il filo nero entra ed esce in dissolvenza, come Airbnb (Tiziano 14/12/2026: «compare di botto»). */
const RING_IN = { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never };
const RING_W = 2;

/**
 * Cornice di un campo (singolo o dentro `FieldGroup`), sempre montata e mai legata allo stile del riquadro:
 * - campo singolo: cornice grigia da 1 (rossa in errore) come strato a sé — su iOS il bordo di una vista sta
 *   SOPRA i figli, e un bordo nativo del riquadro coprirebbe metà del filo nero;
 * - campo nel gruppo: il filo grigio fra i campi sta in fondo al campo sopra (`top`/`middle`);
 * - filo nero da 2 del campo acceso, in dissolvenza (180 ms, all'entrata e all'uscita: passando da Email a
 *   Password i due fili si incrociano).
 *
 * Angoli (Tiziano 14/12/2026, «rettangolino grigio» nell'angolo del campo Email): un bordo con raggi diversi
 * per angolo su iOS diventa un'immagine stirata e lascia sbavature. Qui ogni bordo ha UN raggio solo: nel
 * gruppo un riquadro raggio 12 che sborda di 12 oltre il filo fra i campi, ritagliato, più una barra dritta
 * da 2 sul filo. Il nero copre il filo grigio (sborda di 1 sul campo vicino) e gli angoli esterni sono quelli
 * della cornice del gruppo.
 */
export function FieldChrome({
  position,
  focus,
  error,
  night = false,
}: {
  position: FieldPosition;
  focus: boolean;
  error: boolean;
  night?: boolean;
}) {
  const on = useSharedValue(focus ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(focus ? 1 : 0, RING_IN);
  }, [focus, on]);
  const fade = useAnimatedStyle(() => ({ opacity: on.value }));
  const ink = night ? SHEET_NIGHT.ink : V2.ink;
  if (position === 'single') {
    return (
      <>
        <View pointerEvents="none" style={[CHROME.frame, night && CHROME.frameNight, error && CHROME.frameErr]} />
        <Animated.View pointerEvents="none" style={[CHROME.ring, { borderColor: ink }, fade]} />
      </>
    );
  }
  return (
    <>
      {position === 'top' || position === 'middle' ? <View pointerEvents="none" style={GROUPED.seam} /> : null}
      {error ? <GroupRing position={position} color={V2.danger} width={1} /> : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
        <GroupRing position={position} color={ink} width={RING_W} />
      </Animated.View>
    </>
  );
}

/** Per compatibilità: il nome di prima della cornice dei campi raggruppati. */
export const GroupChrome = FieldChrome;

/** Riquadro di un campo nel gruppo: raggio unico, ritagliato dove tocca i vicini, barre dritte sul filo. */
function GroupRing({ position, color, width }: { position: Exclude<FieldPosition, 'single'>; color: string; width: number }) {
  const openTop = position !== 'top';
  const openBottom = position !== 'bottom';
  return (
    // Sopra sborda di 1: il filo grigio sta in fondo al campo di sopra e il nero lo copre.
    <View pointerEvents="none" style={[CHROME.clip, openTop && { top: -1 }]}>
      <View style={[CHROME.box, { borderWidth: width, borderColor: color }, openTop && { top: -R }, openBottom && { bottom: -R }]} />
      {openTop ? <View style={[CHROME.bar, { top: 0, height: width, backgroundColor: color }]} /> : null}
      {openBottom ? <View style={[CHROME.bar, { bottom: 0, height: width, backgroundColor: color }]} /> : null}
    </View>
  );
}

/** Stile del riquadro di un campo dentro `FieldGroup` (niente bordo proprio: lo dà il gruppo). */
export const GROUPED = StyleSheet.create({
  group: { borderRadius: 12, backgroundColor: V2.bg },
  frame: { ...StyleSheet.absoluteFillObject, borderRadius: 12, borderWidth: 1, borderColor: '#B0B0B0', zIndex: 1 },
  box: { backgroundColor: 'transparent' },
  seam: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 1, backgroundColor: '#B0B0B0' },
});

const CHROME = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFillObject, borderRadius: 12, borderWidth: 1, borderColor: '#B0B0B0' },
  frameNight: { borderColor: '#48484A' },
  frameErr: { borderColor: V2.danger },
  ring: { ...StyleSheet.absoluteFillObject, borderRadius: 12, borderWidth: RING_W },
  clip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  box: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12 },
  bar: { position: 'absolute', left: 0, right: 0 },
});

/** Riga d'aiuto sotto un campo (Airbnb: «Assicurati che corrisponda al nome sul documento»): 12 grigio. */
export function FieldNote({ children, tone, style, testID }: { children: React.ReactNode; tone?: 'error'; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[s.noteWrap, style]}>
      <Text style={[s.note, tone === 'error' && s.noteError]} testID={testID}>
        {children}
      </Text>
    </View>
  );
}

const R = 12;

/**
 * Valore di un campo a UNA riga (anche `PhoneField`): 16 su 24 come Airbnb, altezza fissa e NIENTE lineHeight.
 * Su iOS il lineHeight in un TextInput a una riga spinge il testo in basso e taglia le code (g, p, @:
 * «istruttore@reglo.it», Tiziano 14/12/2026).
 */
export const V2_INPUT_LINE = {
  fontSize: V2_TYPE.body.fontSize,
  fontFamily: V2_TYPE.body.fontFamily,
  letterSpacing: V2_TYPE.body.letterSpacing,
  color: V2.ink,
  height: ab(24),
  padding: 0,
} as const;

const s = StyleSheet.create({
  // Niente bordo: la cornice è `FieldChrome` (1 di filo compreso nel padding, misure di prima).
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: R,
    paddingHorizontal: ab(12) + 1,
    paddingTop: ab(8) + 1,
    paddingBottom: ab(6) + 1,
    minHeight: ab(58),
    backgroundColor: V2.bg,
  },
  texts: { flex: 1, minWidth: 0 },
  // Il campo acceso (o in errore) sta sopra i vicini: il suo filo non resta coperto.
  raised: { zIndex: 2 },
  label: { ...V2_TYPE.meta, fontSize: 12, lineHeight: 16 },
  input: { ...V2_TYPE.body, color: V2.ink, paddingVertical: 2, padding: 0 },
  inputLine: V2_INPUT_LINE,
  trailing: { marginLeft: ab(12), justifyContent: 'center' },
  placeholder: { color: V2.ink3 },
  reveal: { ...V2_TYPE.buttonSmall, textDecorationLine: 'underline', color: V2.ink, paddingVertical: ab(8) },
  chevron: { marginLeft: ab(12) },
  noteWrap: { marginTop: ab(8) },
  note: { ...V2_TYPE.meta, fontSize: ab(12), lineHeight: ab(16) },
  noteError: { color: V2.danger },
});

const sn = StyleSheet.create({
  box: { backgroundColor: 'transparent' },
  label: { color: SHEET_NIGHT.ink3 },
  input: { color: SHEET_NIGHT.ink },
});
