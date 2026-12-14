import React, { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  return (
    <View
      style={[
        s.box,
        night && sn.box,
        error && s.err,
        focus && s.on,
        focus && night && sn.on,
        grouped && GROUPED.box,
        // zIndex FISSO (mai legato al focus): su iOS (Fabric) un cambio di zIndex riordina le viste native,
        // il TextInput esce e rientra nella finestra e perde il focus appena l'ha preso (14/12/2026, «Accedi»).
        // Nel gruppo i campi stanno sempre sopra la cornice: il riquadro nero del campo acceso si vede.
        grouped && s.raised,
        containerStyle,
      ]}
    >
      {grouped ? <GroupChrome position={position} focus={focus} error={!!error} /> : null}
      <View style={s.texts}>
        <Text style={[s.label, night && sn.label]} numberOfLines={1}>
          {label}
        </Text>
        <TextInput
          ref={ref}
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
    </View>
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
      style={[s.box, active && s.on]}
      testID={testID}
    >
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

/** Filo fra i campi e riquadro del campo acceso, per un campo dentro `FieldGroup`. */
export function GroupChrome({ position, focus, error }: { position: FieldPosition; focus: boolean; error: boolean }) {
  return (
    <>
      {position === 'middle' || position === 'bottom' ? <View pointerEvents="none" style={GROUPED.seam} /> : null}
      {focus || error ? (
        <View pointerEvents="none" style={[GROUPED.ring, RING_CORNERS[position], focus ? GROUPED.ringOn : GROUPED.ringErr]} />
      ) : null}
    </>
  );
}

/**
 * Angoli del riquadro acceso nel gruppo: quelli della cornice dove la tocca, dritti sul filo fra i campi
 * (Tiziano 14/12/2026: col raggio 12 anche in basso il nero non combaciava con la cornice grigia).
 */
const RING_CORNERS: Record<FieldPosition, ViewStyle> = {
  single: { borderRadius: 12 },
  top: { borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  middle: {},
  bottom: { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
};

/** Stile del riquadro di un campo dentro `FieldGroup` (niente bordo proprio: lo dà il gruppo). */
export const GROUPED = StyleSheet.create({
  group: { borderRadius: 12, backgroundColor: V2.bg },
  frame: { ...StyleSheet.absoluteFillObject, borderRadius: 12, borderWidth: 1, borderColor: '#B0B0B0', zIndex: 1 },
  box: {
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    paddingHorizontal: ab(12) + 1,
    paddingTop: ab(8) + 1,
    paddingBottom: ab(6) + 1,
  },
  seam: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: '#B0B0B0' },
  ring: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  ringOn: { borderWidth: 2, borderColor: V2.ink },
  ringErr: { borderWidth: 1, borderColor: V2.danger },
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
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#B0B0B0',
    borderRadius: R,
    paddingHorizontal: ab(12),
    paddingTop: ab(8),
    paddingBottom: ab(6),
    minHeight: ab(58),
    backgroundColor: V2.bg,
  },
  texts: { flex: 1, minWidth: 0 },
  on: { borderWidth: 2, borderColor: V2.ink, paddingHorizontal: ab(12) - 1, paddingTop: ab(8) - 1, paddingBottom: ab(6) - 1 },
  // Il campo acceso (o in errore) sta sopra i vicini: il suo filo non resta coperto.
  raised: { zIndex: 2 },
  err: { borderColor: V2.danger },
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
  box: { borderColor: '#48484A', backgroundColor: 'transparent' },
  on: { borderColor: SHEET_NIGHT.ink },
  label: { color: SHEET_NIGHT.ink3 },
  input: { color: SHEET_NIGHT.ink },
});
