import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  ReduceMotion,
  SharedValue,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CLAY } from '../theme/clay';
import { V2_TYPE, V2 } from '../theme/v2';
import { V2_FONT } from '../theme/fonts';
import { BackArrow } from './v2/BackArrow';
import { IconButton } from './v2/IconButton';

/** Campo di ricerca nella barra: 40 alto, 8 pt sopra e sotto nella barra da 56 (piano 021 fase 4). */
const SEARCH_H = 40;

/** Altezza della barra sotto la safe area: ci stanno i bottoni clay da 40 e la ricerca. */
export const NAV_BAR_H = 56;
/** Dopo quanto scorrere il titolo grande è sparito sotto la barra. */
const LARGE_TITLE_H = 40;

/** Scroll condiviso fra barra e titolo grande: va su un `Animated.ScrollView`. */
export function useLargeTitleScroll() {
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });
  return { scrollY, onScroll };
}

type Search = {
  active: boolean;
  onActiveChange: (active: boolean) => void;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  testID?: string;
  /** Etichetta della lente (accessibilità). La lente la disegna la barra, primo tondo a destra prima di `actions`. */
  lensLabel?: string;
  lensTestID?: string;
  /** 0 = chiusa, 1 = aperta, animato sul thread UI dalla barra: la schermata ci lega ciò che si chiude con la
   *  ricerca (titolo grande, pill) senza aspettare un suo disegno. */
  progress?: SharedValue<number>;
};

/**
 * Barra di navigazione clay a titolo grande (REG-639, giro dopo la prova
 * sull'iPhone di Tiziano): come la large title di iOS. Fissa e opaca sotto la
 * safe area, il titolo grande sta nel contenuto (`ClayLargeTitle`) e scorrendo
 * lascia il posto al titolo piccolo nella barra; la linea sottile compare solo
 * quando il contenuto passa sotto. Indietro a sinistra, azioni a destra (bottoni
 * tondi clay). Con `search` la ricerca si apre nella barra stessa, con
 * «Annulla», come la search bar nativa. Lo scroll va SOTTO la barra (non
 * dietro): così il pull-to-refresh resta visibile.
 */
export function ClayNavBar({
  title,
  scrollY,
  onBack,
  actions,
  search,
  overlay,
  look = 'clay',
}: {
  /** `v2`: font Figtree, margine 24, filo `#EBEBEB` (design system v2, fase 6). */
  look?: 'clay' | 'v2';
  title: string;
  scrollY: SharedValue<number>;
  onBack?: () => void;
  actions?: React.ReactNode;
  search?: Search;
  /**
   * Barra SOPRA una copertina (es. la foto della sede in Disponibilità):
   * trasparente in cima, diventa bianca opaca col titolo piccolo quando lo
   * scroll arriva a questo punto (dove il titolo grande passa sotto la barra).
   */
  overlay?: number;
}) {
  const insets = useSafeAreaInsets();
  // La barra apre la ricerca da sola (piano 021 fase 4): lo stato aperto/chiuso della barra è suo, la schermata
  // lo riceve (`onActiveChange(true)`) solo a campo aperto. Se la schermata ridisegna la lista nello stesso istante,
  // Reanimated tiene ferma la UI per il disegno e l'animazione arriva già finita (un salto di un fotogramma).
  const [searching, setSearching] = useState(!!search?.active);
  const activeProp = !!search?.active;
  useEffect(() => {
    if (!activeProp) setSearching(false);
  }, [activeProp]);

  const titleAt = overlay ?? LARGE_TITLE_H;
  const inlineTitle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [titleAt * 0.6, titleAt], [0, 1], Extrapolation.CLAMP),
  }));
  // Header nativo (Tiziano 13/12/2026, principio): a scroll 0 solo i comandi; il
  // titolo piccolo e il filo entrano INSIEME, in dissolvenza, quando il titolo
  // grande passa sotto la barra. Mai il filo prima del titolo.
  const lineFrom = overlay ? overlay - 8 : titleAt * 0.6;
  const lineTo = overlay ? overlay : titleAt;
  // Anche in ricerca il filo segue lo scroll: a scroll 0 non c'è (come iOS), entra quando la lista passa sotto.
  const hairline = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [lineFrom, lineTo], [0, 1], Extrapolation.CLAMP),
  }));

  /*
   * Ricerca (piano 021 fase 4, Tiziano 18/12/2026: «l'animazione non è fluida»). Prima le due barre si
   * scambiavano smontandosi (key + FadeIn/FadeOut di montaggio) con la tastiera nello stesso fotogramma. Ora
   * restano SEMPRE montate e si anima solo sul thread UI: il fondo grigio del campo nasce sulla lente (40×40,
   * stesso punto) e si allarga fino al posto del campo in 220 ms, i comandi escono in dissolvenza, «Annulla» entra
   * da destra; chiudendo torna sulla lente. Titolo grande e pill della schermata seguono lo stesso valore
   * (`search.progress`). React (lista) e tastiera arrivano a movimento finito.
   */
  const ownSv = useSharedValue(searching ? 1 : 0);
  const sv = search?.progress ?? ownSv;
  const fieldW = useSharedValue(0);
  const fieldX = useSharedValue(0);
  const rowW = useSharedValue(0);
  // La lente è il primo tondo a destra: il suo bordo destro dal bordo dello schermo = margine 16 + quanto resta
  // del gruppo dei tondi dopo di lei (`actions`).
  const sideW = useSharedValue(0);
  const lensEnd = useSharedValue(0);
  const inputRef = useRef<TextInput>(null);
  const onActiveChange = search?.onActiveChange;
  // Il fuoco (la tastiera) a campo aperto: far comparire la tastiera tiene fermo il thread principale per un
  // attimo (~300 ms la prima volta) e l'animazione ci finiva sotto, arrivando già finita.
  const notifyOpen = useCallback(() => {
    inputRef.current?.focus();
    onActiveChange?.(true);
  }, [onActiveChange]);
  const openSearch = () => {
    setSearching(true);
    sv.value = withTiming(1, { duration: 220, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never }, (done) => {
      if (done) runOnJS(notifyOpen)();
    });
  };
  useEffect(() => {
    if (searching) return;
    inputRef.current?.blur();
    sv.value = withTiming(0, { duration: 220, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never });
  }, [searching, sv]);
  const navRowStyle = useAnimatedStyle(() => ({ opacity: interpolate(sv.value, [0, 0.55], [1, 0], Extrapolation.CLAMP) }));
  const pillStyle = useAnimatedStyle(() => {
    const full = fieldW.value || SEARCH_H;
    const lensRight = 16 + Math.max(0, sideW.value - lensEnd.value);
    const openRight = rowW.value ? rowW.value - fieldX.value - full : lensRight;
    return {
      width: interpolate(sv.value, [0, 1], [SEARCH_H, full], Extrapolation.CLAMP),
      right: interpolate(sv.value, [0, 1], [lensRight, openRight], Extrapolation.CLAMP),
      // Sulla lente il fondo grigio è lo stesso tondo: entra subito aprendo, chiudendo sparisce solo all'arrivo.
      opacity: interpolate(sv.value, [0, 0.08], [0, 1], Extrapolation.CLAMP),
    };
  });
  const fieldContentStyle = useAnimatedStyle(() => ({ opacity: interpolate(sv.value, [0.35, 1], [0, 1], Extrapolation.CLAMP) }));
  const cancelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(sv.value, [0.3, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(sv.value, [0.3, 1], [8, 0], Extrapolation.CLAMP) }],
  }));
  const overlayBg = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [titleAt * 0.55, titleAt * 0.9], [0, 1], Extrapolation.CLAMP),
  }));

  const closeSearch = () => {
    Keyboard.dismiss();
    setSearching(false);
    search?.onChangeText('');
    search?.onActiveChange(false);
  };

  return (
    <View
      style={[s.bar, look === 'v2' && s.barV2, overlay !== undefined && s.overlayBar, { paddingTop: insets.top, height: insets.top + NAV_BAR_H }]}
      pointerEvents="box-none"
    >
      {overlay !== undefined ? <Animated.View style={[StyleSheet.absoluteFill, s.overlayFill, overlayBg]} pointerEvents="none" /> : null}
      {search ? (
        <View style={[s.searchLayer, { top: insets.top }]} pointerEvents={searching ? 'box-none' : 'none'}>
          {/* Il fondo grigio che nasce dalla lente (vista senza ombra: si animano larghezza e posizione). */}
          <Animated.View style={[s.searchPill, pillStyle]} />
          <View
            style={[s.row, s.rowV2]}
            onLayout={(e) => {
              rowW.value = e.nativeEvent.layout.width;
            }}
          >
            <View
              style={s.field}
              onLayout={(e) => {
                fieldW.value = e.nativeEvent.layout.width;
                fieldX.value = e.nativeEvent.layout.x;
              }}
            >
              <Animated.View style={[s.searchContent, fieldContentStyle]}>
                <Ionicons name="search" size={18} color={V2.ink} />
                <TextInput
                  ref={inputRef}
                  value={search.value}
                  onChangeText={search.onChangeText}
                  placeholder={search.placeholder}
                  placeholderTextColor={V2.ink3}
                  returnKeyType="search"
                  autoCapitalize="none"
                  autoCorrect={false}
                  clearButtonMode="while-editing"
                  style={s.searchInput}
                  testID={search.testID}
                />
              </Animated.View>
            </View>
            <Animated.View style={cancelStyle}>
              <Pressable onPress={closeSearch} hitSlop={10} style={({ pressed }) => pressed && { opacity: 0.5 }} testID="nav-search-cancel">
                <Text style={[s.cancel, s.cancelV2]}>Annulla</Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>
      ) : null}
      {(
        <Animated.View style={[s.row, look === 'v2' && s.rowV2, navRowStyle]} pointerEvents={searching ? 'none' : 'box-none'}>
          <View style={s.side}>
            {onBack ? (
              // Freccia nuda anche nelle pagine clay (Tiziano 16/12/2026: mai il tondo bianco con l'ombra).
              <BackArrow onPress={onBack} testID="page-back" />
            ) : null}
          </View>
          <Animated.Text style={[s.inlineTitle, look === 'v2' && s.inlineTitleV2, inlineTitle]} numberOfLines={1} pointerEvents="none">
            {title}
          </Animated.Text>
          <View
            style={[s.side, s.sideRight]}
            onLayout={(e) => {
              sideW.value = e.nativeEvent.layout.width;
            }}
          >
            {search ? (
              <View
                collapsable={false}
                onLayout={(e) => {
                  lensEnd.value = e.nativeEvent.layout.x + e.nativeEvent.layout.width;
                }}
              >
                <IconButton icon="search" onPress={openSearch} label={search.lensLabel ?? search.placeholder} testID={search.lensTestID} />
              </View>
            ) : null}
            {actions}
          </View>
        </Animated.View>
      )}
      <Animated.View style={[s.hairline, look === 'v2' && s.hairlineV2, hairline]} pointerEvents="none" />
    </View>
  );
}

/**
 * Titolo grande + riga grigia di contesto: primo elemento dello scroll.
 * `greeting` (facoltativo): il saluto sopra il titolo, come nell'Agenda.
 */
export function ClayLargeTitle({ title, subtitle, greeting }: { title: string; subtitle?: string | null; greeting?: string | null }) {
  return (
    <View style={s.large}>
      {greeting ? <Text style={s.greeting} numberOfLines={1}>{greeting}</Text> : null}
      <Text style={s.largeTitle} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: CLAY.bg, zIndex: 10 },
  overlayBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'transparent' },
  overlayFill: { backgroundColor: CLAY.bg },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 },
  side: { minWidth: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sideRight: { flex: 1, justifyContent: 'flex-end' },
  // Centrato su tutta la barra (non fra i lati, che possono avere 0 o 2 bottoni).
  inlineTitle: { position: 'absolute', left: 116, right: 116, textAlign: 'center', fontSize: 17, fontWeight: '600', color: V2.ink, letterSpacing: -0.3 },
  barV2: { backgroundColor: '#FFFFFF' },
  rowV2: { paddingHorizontal: 16 },
  inlineTitleV2: { fontFamily: V2_TYPE.subhead.fontFamily, fontWeight: undefined, color: '#222222' },
  hairlineV2: { backgroundColor: '#EBEBEB' },
  field: { flex: 1, height: SEARCH_H, justifyContent: 'center' },
  searchLayer: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2 },
  searchPill: { position: 'absolute', top: (NAV_BAR_H - SEARCH_H) / 2, height: SEARCH_H, borderRadius: SEARCH_H / 2, backgroundColor: V2.fill },
  searchContent: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: SEARCH_H },
  searchInput: { flex: 1, fontFamily: V2_FONT.regular, fontSize: 16, color: V2.ink, paddingVertical: 0 },
  cancel: { fontSize: 16, fontWeight: '500', color: V2.ink, letterSpacing: -0.2 },
  cancelV2: { ...V2_TYPE.body, fontWeight: undefined },
  hairline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(17,17,17,0.14)' },
  large: { paddingTop: 2 },
  scrollPad: { paddingTop: 4 },
  largeTitle: { fontSize: 32, fontWeight: '600', color: V2.ink, letterSpacing: -0.9 },
  subtitle: { fontSize: 15, lineHeight: 21, color: CLAY.ink3, marginTop: 2 },
  greeting: { fontSize: 15, fontWeight: '500', color: CLAY.ink3, marginBottom: 1 },
});

/**
 * Schermata intera con la barra a titolo grande (il componente unico da usare
 * nelle pagine dell'app istruttore): barra fissa sopra, poi lo scroll col
 * titolo grande come primo elemento. `contentContainerStyle` NON deve
 * aggiungere la safe area in alto: ci pensa la barra.
 */
export const ClayLargeTitleScroll = React.forwardRef<
  Animated.ScrollView,
  Omit<React.ComponentProps<typeof Animated.ScrollView>, 'onScroll' | 'children'> & {
    title: string;
    subtitle?: string | null;
    /** Saluto sopra il titolo grande («Buongiorno, Andrea»). */
    greeting?: string | null;
    onBack?: () => void;
    actions?: React.ReactNode;
    search?: Search;
    /** Nasconde il titolo grande (es. mentre si cerca). */
    hideLargeTitle?: boolean;
    children?: React.ReactNode;
  }
>(function ClayLargeTitleScroll(
  { title, subtitle, greeting, onBack, actions, search, hideLargeTitle, children, contentContainerStyle, ...scroll },
  ref,
) {
  const { scrollY, onScroll } = useLargeTitleScroll();
  return (
    <>
      <ClayNavBar title={title} scrollY={scrollY} onBack={onBack} actions={actions} search={search} />
      <Animated.ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        {...scroll}
        contentContainerStyle={[s.scrollPad, contentContainerStyle]}
      >
        {hideLargeTitle ? null : <ClayLargeTitle title={title} subtitle={subtitle} greeting={greeting} />}
        {children}
      </Animated.ScrollView>
    </>
  );
});
