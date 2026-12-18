import React, { useCallback, useEffect, useMemo, useState } from "react";
import { InteractionManager, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  makeMutable,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { V2, ab } from "../../theme/v2";
import {
  afterFirstFrame,
  FilterPills,
  layerOpacity,
  useFilterMotion,
  type FilterMotion,
  type FilterOption,
} from "./Capsules";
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
 * - Al tocco (gesto sul thread della UI, `FilterPills`) parte UN valore
 *   condiviso (`FilterMotion`): da lui il colore delle pill e l'opacità delle
 *   pagine. Le pagine stanno in ordine fisso, fondo pieno: durante il cambio
 *   quella sotto resta piena e quella sopra entra o esce in dissolvenza
 *   (la curva delle pill di Airbnb, `FILTER_FADE`). Niente fotogrammi vuoti, niente `zIndex` animato, e ciò che è
 *   uguale nelle due (titolo) non si schiarisce a metà.
 *   React (`onChange`, chi prende i tocchi) arriva a dissolvenza finita, mai
 *   durante (un commit a metà ferma i fotogrammi di Reanimated su iOS).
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
  const motion = useFilterMotion(start);
  // Entrata veloce (Tiziano 16/12/2026): al primo disegno si monta solo la pagina scelta; le altre a
  // interazioni finite, o subito se le tocchi prima.
  const [allMounted, setAllMounted] = useState(false);
  useEffect(() => {
    const h = InteractionManager.runAfterInteractions(() => setAllMounted(true));
    return () => h.cancel();
  }, []);
  // Tocco prima che le altre pagine siano montate: si montano dopo il primo fotogramma, mai nel tocco.
  const mountAll = useCallback(() => afterFirstFrame(() => setAllMounted(true)), []);
  // Dove stanno le pill a scroll 0 (sotto il titolo): lo misura il posto nella pagina.
  const rest = useMemo(() => makeMutable(ab(10) + 36 + ab(6)), []);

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
    const from = ys[motion.from.value].value;
    const scroll = from + (ys[motion.to.value].value - from) * motion.t.value;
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
    const from = ys[motion.from.value].value;
    const scroll = from + (ys[motion.to.value].value - from) * motion.t.value;
    const stick = contentTop - insets.top + rest.value;
    return {
      opacity: interpolate(scroll, [stick - 8, stick], [0, 1], "clamp"),
    };
  });

  return (
    <View style={StyleSheet.absoluteFill} testID={testID}>
      {/* Le pagine in un contenitore loro, in ordine fisso (l'ultima sopra); le pill restano sopra a tutte. */}
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        {options.map((o, i) => (allMounted || o.value === value) && (
          <Page
            key={o.value}
            index={i}
            active={o.value === value}
            y={ys[i]}
            motion={motion}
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
          onPick={mountAll}
          motion={motion}
          commit="end"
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
  motion,
  render,
}: {
  index: number;
  active: boolean;
  y: SharedValue<number>;
  motion: FilterMotion;
  render: (onScroll: FilterPage["onScroll"]) => React.ReactNode;
}) {
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  // Quella sotto resta piena, quella sopra entra o esce; le altre non si vedono (`filterLayer`).
  // `from`/`to`/`t` letti nel corpo dello stile: così segue la pill fotogramma per fotogramma (`layerOpacity`).
  const { from, to, t } = motion;
  const style = useAnimatedStyle(() => ({ opacity: layerOpacity(from.value, to.value, t.value, index) }));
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
