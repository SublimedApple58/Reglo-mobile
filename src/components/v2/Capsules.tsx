import React, { startTransition, useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  makeMutable,
  ReduceMotion,
  useAnimatedStyle,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import * as Haptics from '../../utils/haptics';
import { V2, V2_GUTTER } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Pill di FILTRO in cima a una pagina (v2): «Prendi · Cedi» (Passaguida),
 * «Fatte · In programma» (Guide), «La mia · Tutti» (Agenda). Le misure sono
 * quelle delle «Today · Upcoming» della schermata Oggi di Airbnb Host: alte 40,
 * distanza 12, quella scelta #383838 con l'ombra (mai lime), le altre grigio
 * chiaro.
 *
 * Sono filtri, NON tab (Tiziano 15/12/2026): niente cursore che scorre e niente
 * trascinamento, solo il tocco. La pill scelta cambia colore con una
 * dissolvenza semplice (180 ms): lo strato scuro con l'ombra di ogni pill entra
 * o esce in opacità, la misura non cambia mai (niente ombre ricreate). La
 * dissolvenza parte dal tocco, sul thread della UI, PRIMA che React rifaccia la
 * schermata: `onChange` arriva come aggiornamento non urgente
 * (`startTransition`).
 *
 * Il contenuto sotto lo cambia `FilterPager` (il nuovo entra sopra il vecchio, elenchi
 * sempre montati); chi ha un contenuto suo (l'Agenda) usa solo le pill.
 *
 * `dot`: il puntino lime «c'è qualcosa di nuovo», solo sulla pill NON scelta.
 */
export const FILTER_FADE = { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;

export type FilterOption<T extends string> = { value: T; label: string; dot?: boolean };

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  onPick,
  testID,
  align = 'center',
}: {
  options: Array<FilterOption<T>>;
  value: T;
  onChange: (v: T) => void;
  /** Chiamata subito al tocco, prima di `onChange` (es. `FilterPager` avvia la dissolvenza del contenuto). */
  onPick?: (v: T) => void;
  testID?: string;
  /** `left`: sotto un titolo grande allineato a sinistra, col margine della pagina. */
  align?: 'center' | 'left';
}) {
  // Un valore per pill (0 spenta, 1 scelta): le pill di una riga non cambiano numero.
  const lit = useMemo(
    () => options.map((o) => makeMutable(o.value === value ? 1 : 0)),
    [options.length],
  );

  // Dove sta andando ogni pill: il cambio partito dal tocco non si riavvia quando arriva `value`.
  const target = useRef<T>(value);
  // Cambio arrivato da fuori (link con `?view=`, ritorno da un'altra schermata): stessa dissolvenza.
  useEffect(() => {
    if (target.current === value) return;
    target.current = value;
    options.forEach((o, i) => {
      if (lit[i]) lit[i].value = withTiming(o.value === value ? 1 : 0, FILTER_FADE);
    });
  }, [value, options, lit]);

  const pick = useCallback(
    (v: T) => {
      if (v === target.current) return;
      target.current = v;
      Haptics.selectionAsync().catch(() => undefined);
      options.forEach((o, i) => {
        lit[i].value = withTiming(o.value === v ? 1 : 0, FILTER_FADE);
      });
      onPick?.(v);
      startTransition(() => onChange(v));
    },
    [lit, onChange, onPick, options, value],
  );

  return (
    <View style={[s.row, align === 'left' && s.rowLeft]} accessibilityRole="tablist" testID={testID}>
      {options.map((o, i) => (
        <Pill
          key={o.value}
          label={o.label}
          on={o.value === value}
          lit={lit[i]}
          dot={!!o.dot && o.value !== value}
          onPress={() => pick(o.value)}
          testID={testID ? `${testID}-${o.value}` : undefined}
        />
      ))}
    </View>
  );
}

/** I nomi di prima: Passaguida, Guide e Agenda le chiamavano così. */
export const Capsules = FilterPills;
export const ScopeCapsules = FilterPills;

function Pill({
  label,
  on,
  lit,
  dot,
  onPress,
  testID,
}: {
  label: string;
  on: boolean;
  lit: SharedValue<number>;
  dot: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const dark = useAnimatedStyle(() => ({ opacity: lit.value }));
  const tx = useAnimatedStyle(() => ({ color: interpolateColor(lit.value, [0, 1], [V2.ink, '#FFFFFF']) }));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={dot ? `${label}, novità` : label}
      testID={testID}
      hitSlop={4}
    >
      {/* Niente stato «premuto» di React: un ridisegno al rilascio cadrebbe proprio sul primo fotogramma
          della dissolvenza (scatto misurato il 16/12/2026). La risposta al tocco è il cambio di colore. */}
      <View style={s.cap}>
        <Animated.View pointerEvents="none" style={[s.dark, dark]} />
        <Animated.Text style={[s.tx, tx]}>{label}</Animated.Text>
        {dot ? <NewDot style={s.dot} /> : null}
      </View>
    </Pressable>
  );
}

/**
 * Il puntino lime «nuovo» (tavola 82): lime pieno con un filo lime più scuro
 * (`limeEdge`) e l'anello bianco, così si legge anche sul grigio chiaro; mai
 * il filo nero (il lime non tocca il nero, 13/12/2026). Lo usa anche la riga della guida.
 */
export function NewDot({ style }: { style?: object }) {
  return (
    <View style={[d.ring, style]} pointerEvents="none">
      <View style={d.dot} />
    </View>
  );
}

const SHADOW = [{ offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(0,0,0,0.18)' }];

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  rowLeft: { justifyContent: 'flex-start', paddingHorizontal: V2_GUTTER },
  cap: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: V2.fill,
  },
  // Lo strato della pill scelta: stessa misura della pill, entra ed esce solo in opacità (ombra compresa).
  dark: { ...StyleSheet.absoluteFillObject, borderRadius: 20, backgroundColor: '#383838', boxShadow: SHADOW },
  tx: { fontFamily: V2_FONT.medium, fontSize: 15, lineHeight: 20, color: V2.ink },
  dot: { position: 'absolute', top: 4, right: 6 },
});

const d = StyleSheet.create({
  ring: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: V2.brand, borderWidth: 1.5, borderColor: V2.brandEdge },
});
