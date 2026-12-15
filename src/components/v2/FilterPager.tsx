import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  makeMutable,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { V2, ab } from "../../theme/v2";
import { FILTER_FADE, FilterPills, type FilterOption } from "./Capsules";
import { HeaderFade } from "./HeaderFade";

/**
 * Pagina con le pill di filtro in cima e un contenuto per ogni pill
 * (Passaguida «Prendi · Cedi», Guide «Fatte · In programma»). Un componente
 * solo per tutte, perché il cambio sia uguale ovunque (Tiziano 15/12/2026).
 *
 * Come cambia, e perché non scatta:
 * - Ogni contenuto è un elenco a sé che scorre per conto suo (`renderPage`
 *   riceve `onScroll`), sempre montato: niente righe smontate e rimontate,
 *   niente `display: none` (che rifaceva partire le layout animation delle card
 *   con l'ombra), niente salti di altezza (ognuno ha la sua).
 * - Al tocco le pill e i contenuti partono insieme sul thread della UI: il
 *   contenuto nuovo entra in dissolvenza (180 ms) SOPRA quello vecchio, che
 *   resta pieno sotto finché il nuovo non è pieno (fondo bianco), poi sparisce.
 *   Così non c'è mai un fotogramma vuoto e ciò che è uguale nei due (titolo)
 *   non si schiarisce a metà, come succedeva con le due opacità incrociate.
 *   React arriva dopo, come aggiornamento non urgente.
 * - Le pill scorrono col titolo e poi si fermano sotto la barra di stato; la
 *   loro posizione segue l'elenco che si vede, e durante la dissolvenza passa
 *   da quella dell'uno a quella dell'altro (niente salti se uno era scorso).
 */
export const FILTER_PILLS_ROW = ab(8) + 40 + ab(8);

export type FilterPage = {
  /** Da passare all'`Animated.ScrollView`/`Animated.FlatList` della pagina. */
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
  /** `paddingTop` del contenuto della pagina. */
  contentTop: number;
  /** Il posto delle pill, da mettere sotto il titolo grande (le pill vere stanno sopra). */
  slot: React.ReactElement;
};

export function FilterPager<T extends string>({
  options,
  value,
  onChange,
  renderPage,
  testID,
}: {
  options: Array<FilterOption<T>>;
  value: T;
  onChange: (v: T) => void;
  renderPage: (key: T, page: FilterPage) => React.ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const contentTop = insets.top + ab(8);
  const n = options.length;
  // Per ogni pagina quanto è scorsa; poi da quale pagina a quale si sta passando e a che punto (0–1).
  const ys = useMemo(
    () => Array.from({ length: n }, () => makeMutable(0)),
    [n],
  );
  const start = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const fromI = useMemo(() => makeMutable(start), []); // eslint-disable-line react-hooks/exhaustive-deps
  const toI = useMemo(() => makeMutable(start), []); // eslint-disable-line react-hooks/exhaustive-deps
  const p = useMemo(() => makeMutable(1), []);
  // Dove stanno le pill a scroll 0 (sotto il titolo): lo misura il posto nella pagina.
  const rest = useMemo(() => makeMutable(ab(10) + 36 + ab(6)), []);

  const target = useRef<T>(value);
  const fadeTo = useCallback(
    (v: T) => {
      target.current = v;
      const i = options.findIndex((o) => o.value === v);
      if (i < 0) return;
      // Cambio rifatto a metà corsa: si riparte da quella che si vede di più.
      fromI.value = p.value >= 0.5 ? toI.value : fromI.value;
      toI.value = i;
      p.value = 0;
      p.value = withTiming(1, FILTER_FADE, (done) => {
        if (done) fromI.value = i;
      });
    },
    [fromI, options, p, toI],
  );
  // Cambio arrivato da fuori (link con `?view=`): stessa dissolvenza.
  useEffect(() => {
    if (target.current !== value) fadeTo(value);
  }, [value, fadeTo]);

  const slot = useMemo(
    () => (
      <View
        style={{ height: FILTER_PILLS_ROW }}
        onLayout={(e) => {
          rest.value = e.nativeEvent.layout.y;
        }}
      />
    ),
    [rest],
  );

  // Lo scorrimento che conta per le pill: da quello della pagina vecchia a quello della nuova, col contenuto.
  const pillsStyle = useAnimatedStyle(() => {
    const scroll =
      ys[fromI.value].value +
      (ys[toI.value].value - ys[fromI.value].value) * p.value;
    return {
      transform: [
        {
          translateY: Math.max(
            0,
            contentTop - insets.top + rest.value - scroll,
          ),
        },
      ],
    };
  });
  const pillsFade = useAnimatedStyle(() => {
    const scroll =
      ys[fromI.value].value +
      (ys[toI.value].value - ys[fromI.value].value) * p.value;
    const stick = contentTop - insets.top + rest.value;
    return {
      opacity: interpolate(scroll, [stick - 8, stick], [0, 1], "clamp"),
    };
  });

  return (
    <View style={StyleSheet.absoluteFill} testID={testID}>
      {/* Le pagine in un contenitore loro: il loro zIndex vale solo tra di loro, le pill restano sopra. */}
      {/* `collapsable={false}`: senza, Fabric appiattisce il contenitore e lo zIndex delle pagine supera le pill. */}
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        {options.map((o, i) => (
          <Page
            key={o.value}
            index={i}
            active={o.value === value}
            y={ys[i]}
            fromI={fromI}
            toI={toI}
            p={p}
            render={(onScroll) =>
              renderPage(o.value, { onScroll, contentTop, slot })
            }
          />
        ))}
      </View>

      {/* Barra di stato bianca ferma; sotto, le pill che scorrono col titolo e poi si fermano in cima. */}
      <View pointerEvents="none" style={[s.band, { height: insets.top }]} />
      <HeaderFade top={insets.top} />
      <Animated.View
        style={[
          s.pills,
          { top: insets.top, height: FILTER_PILLS_ROW },
          pillsStyle,
        ]}
      >
        <Animated.View pointerEvents="none" style={[s.pillsFade, pillsFade]}>
          <HeaderFade top={0} />
        </Animated.View>
        <FilterPills<T>
          options={options}
          value={value}
          onChange={onChange}
          onPick={fadeTo}
          testID={testID ? `${testID}-pills` : undefined}
          align="left"
        />
      </Animated.View>
    </View>
  );
}

function Page({
  index,
  active,
  y,
  fromI,
  toI,
  p,
  render,
}: {
  index: number;
  active: boolean;
  y: SharedValue<number>;
  fromI: SharedValue<number>;
  toI: SharedValue<number>;
  p: SharedValue<number>;
  render: (onScroll: FilterPage["onScroll"]) => React.ReactNode;
}) {
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  // La nuova sta sopra ed entra; la vecchia resta piena sotto; le altre non si vedono.
  const style = useAnimatedStyle(() => {
    const isTo = toI.value === index;
    const isFrom = fromI.value === index;
    return {
      opacity: isTo ? p.value : isFrom ? 1 : 0,
      zIndex: isTo ? 2 : isFrom ? 1 : 0,
    };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, s.page, style]}
      pointerEvents={active ? "auto" : "none"}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
    >
      {render(onScroll)}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  page: { backgroundColor: V2.bg },
  band: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: V2.bg,
  },
  pills: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingTop: ab(8),
    backgroundColor: V2.bg,
  },
  pillsFade: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "100%",
    height: 20,
  },
});
