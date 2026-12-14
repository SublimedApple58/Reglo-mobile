import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { GROUPED, GroupChrome, type FieldPosition } from './v2/TextField';
import { countryPickerStore } from '../stores/countryPickerStore';
import {
  ITALY,
  flagOf,
  formatNational,
  looksLikeEmail,
  nationalDigits,
  splitInternational,
  toE164,
  type PhoneCountry,
} from '../utils/phoneCountries';

const ERROR = V2.danger;
const N = ReduceMotion.Never;
const msgIn = FadeIn.duration(200).reduceMotion(N);
const msgOut = FadeOut.duration(150).reduceMotion(N);

export type PhoneValue = { country: PhoneCountry; text: string };

/** Valore iniziale da un numero già scritto (es. `+39333…` o `333…`). */
export function phoneValueFrom(raw?: string | null): PhoneValue {
  const split = raw ? splitInternational(raw) : null;
  return split
    ? { country: split.country, text: formatNational(split.country, split.national) }
    : { country: ITALY, text: formatNational(ITALY, raw ?? '') };
}

/** Il campo contiene un'email (solo con `allowEmail`). */
export const phoneIsEmail = (v: PhoneValue) => looksLikeEmail(v.text);

/** Cosa mandare al server: l'email così com'è, altrimenti il numero in E.164. */
export function phoneSubmitValue(v: PhoneValue): string {
  const text = v.text.trim();
  if (!text) return '';
  if (looksLikeEmail(text)) return text;
  return toE164(v.country, text);
}

/**
 * Abbastanza cifre per un numero vero. Con +39 almeno 9 (un cellulare italiano
 * ne ha 9–10; REG-802, lo stesso controllo lo fa il server), con gli altri
 * prefissi la regola generale.
 */
export const phoneIsComplete = (v: PhoneValue) =>
  !looksLikeEmail(v.text) && nationalDigits(v.text) >= (v.country.dial === '39' ? 9 : 6);

type Props = Omit<TextInputProps, 'value' | 'onChangeText' | 'onChange' | 'style'> & {
  label: string;
  value: PhoneValue;
  onChange: (value: PhoneValue) => void;
  /** «Email o telefono» (Accedi, Password dimenticata): il prefisso compare solo quando si scrive un numero. */
  allowEmail?: boolean;
  /** Errore attaccato al campo: filo rosso e messaggio subito sotto, in dissolvenza. */
  error?: string | null;
  /** Riserva sotto il campo la riga dell'errore: quando compare non sposta nulla. */
  reserveErrorSpace?: boolean;
  /** Posto in un gruppo di campi (Accedi: sopra la password, una cornice sola). */
  position?: FieldPosition;
  /**
   * Rotta del foglio «Prefisso». Va registrata nello stack in cui sta il campo:
   * `/(auth)/country-picker` prima del login, `/onboarding/country-picker`
   * nell'onboarding (a sessione aperta l'AuthGate rimanda via da `(auth)`).
   */
  pickerHref?: '/(auth)/country-picker' | '/onboarding/country-picker';
};

/**
 * IL campo telefono di Reglo, nella cornice dei campi v2 (Airbnb: etichetta
 * grigia dentro in alto, filo nero da 2 quando è acceso): sulla riga del
 * valore, a sinistra il prefisso (bandierina e `+39`, Italia preselezionata)
 * che apre il foglio «Prefisso» con ricerca, poi il numero. Incollare `+41…` o
 * `0041…` sceglie da sé il paese. Con `allowEmail` è il campo unico di Airbnb
 * «email o telefono»: il prefisso entra alla prima cifra.
 */
export const PhoneField = forwardRef<TextInput, Props>(function PhoneField(
  {
    label,
    value,
    onChange,
    allowEmail,
    error,
    reserveErrorSpace,
    position = 'single',
    pickerHref = '/(auth)/country-picker',
    placeholder,
    onFocus,
    onBlur,
    ...input
  },
  ref,
) {
  const router = useRouter();
  const innerRef = useRef<TextInput | null>(null);
  const [focused, setFocused] = useState(false);
  const latest = useRef(value);
  latest.current = value;

  const email = allowEmail && looksLikeEmail(value.text);
  // Con «email o telefono» il prefisso aspetta la prima cifra: per l'email non c'entra.
  const showPrefix = allowEmail ? value.text.trim().length > 0 && !email : true;

  const setRefs = (node: TextInput | null) => {
    innerRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const change = (text: string) => {
    // Incollato con prefisso internazionale → il paese si sceglie da sé.
    if (!looksLikeEmail(text)) {
      const split = splitInternational(text);
      if (split) {
        onChange({ country: split.country, text: formatNational(split.country, split.national) });
        return;
      }
      onChange({ ...latest.current, text: formatNational(latest.current.country, text) });
      return;
    }
    onChange({ ...latest.current, text });
  };

  const openPicker = () => {
    Keyboard.dismiss();
    countryPickerStore.set({
      selectedIso: value.country.iso,
      onPick: (country) => {
        onChange({ ...latest.current, country });
        // Il foglio si sta chiudendo: la tastiera torna a foglio chiuso.
        setTimeout(() => innerRef.current?.focus(), 420);
      },
    });
    router.push(pickerHref);
  };

  const defaultPlaceholder = value.country.iso === 'IT' ? '333 123 4567' : 'Numero di telefono';

  return (
    // zIndex FISSO e vista mai appiattita (14/12/2026): se lo stile cambia col focus, su iOS (Fabric) la
    // vista nativa viene ricreata o riordinata e il TextInput perde subito il focus (non si riusciva a scrivere).
    <View style={position !== 'single' ? s.raised : null} collapsable={false}>
      <Pressable
        onPress={() => innerRef.current?.focus()}
        accessible={false}
        style={[s.box, error ? s.err : null, focused && s.on, position !== 'single' && GROUPED.box]}
      >
        {position !== 'single' ? <GroupChrome position={position} focus={focused} error={!!error} /> : null}
        <Text style={s.label} numberOfLines={1}>
          {label}
        </Text>
        <View style={s.line}>
          {showPrefix ? (
            <Animated.View entering={allowEmail ? msgIn : undefined} style={s.prefixWrap}>
              <Pressable
                onPress={openPicker}
                hitSlop={{ top: 12, bottom: 12, left: 12 }}
                style={({ pressed }) => [s.prefix, pressed && s.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Prefisso ${value.country.name} +${value.country.dial}. Cambia`}
                testID="phone-country"
              >
                <Text style={s.flag}>{flagOf(value.country.iso)}</Text>
                <Text style={s.dial}>+{value.country.dial}</Text>
                <Ionicons name="chevron-down" size={12} color={V2.ink} />
              </Pressable>
              <View style={s.divider} />
            </Animated.View>
          ) : null}
          <TextInput
            ref={setRefs}
            keyboardType={allowEmail ? undefined : 'phone-pad'}
            textContentType={allowEmail ? 'username' : 'telephoneNumber'}
            autoComplete={allowEmail ? 'username' : 'tel-national'}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={placeholder ?? defaultPlaceholder}
            placeholderTextColor={V2.ink3}
            selectionColor={V2.ink}
            cursorColor={V2.ink}
            accessibilityLabel={label}
            {...input}
            value={value.text}
            onChangeText={change}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={s.input}
          />
        </View>
      </Pressable>
      <View style={reserveErrorSpace ? s.errorSlot : null}>
        {error ? (
          <Animated.Text entering={msgIn} exiting={msgOut} style={s.error} testID="phone-error">
            {error}
          </Animated.Text>
        ) : null}
      </View>
    </View>
  );
});

/** Stato del campo: `const phone = usePhoneValue(params.phone)`. */
export function usePhoneValue(initial?: string | null) {
  const [value, setValue] = useState<PhoneValue>(() => phoneValueFrom(initial));
  // Il numero può arrivare dopo (es. param di navigazione): lo si prende una volta.
  const seeded = useRef(!!initial);
  useEffect(() => {
    if (!seeded.current && initial) {
      seeded.current = true;
      setValue(phoneValueFrom(initial));
    }
  }, [initial]);
  return useMemo(() => ({ value, setValue }), [value]);
}


// Stesse misure di `TextField` v2 (Airbnb 1:1).
const s = StyleSheet.create({
  raised: { zIndex: 2 },
  box: {
    borderWidth: 1,
    borderColor: '#B0B0B0',
    borderRadius: 12,
    paddingHorizontal: ab(12),
    paddingTop: ab(8),
    paddingBottom: ab(6),
    minHeight: ab(58),
    backgroundColor: V2.bg,
  },
  on: { borderWidth: 2, borderColor: V2.ink, paddingHorizontal: ab(12) - 1, paddingTop: ab(8) - 1, paddingBottom: ab(6) - 1 },
  err: { borderColor: ERROR },
  label: { ...V2_TYPE.meta, fontSize: 12, lineHeight: 16 },
  line: { flexDirection: 'row', alignItems: 'center' },
  prefixWrap: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  prefix: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: 10, alignSelf: 'stretch' },
  pressed: { opacity: 0.55 },
  flag: { fontSize: 17, lineHeight: 22 },
  dial: { ...V2_TYPE.body, color: V2.ink },
  divider: { width: StyleSheet.hairlineWidth * 2, height: 18, backgroundColor: V2.lineStrong, marginRight: 10 },
  input: { ...V2_TYPE.body, flex: 1, color: V2.ink, paddingVertical: 2, padding: 0 },
  errorSlot: { minHeight: 24 },
  error: { ...V2_TYPE.meta, fontSize: ab(12), lineHeight: ab(16), color: ERROR, marginTop: ab(8) },
});
