import React from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewProps } from 'react-native';
import Animated, { FadeIn, FadeOut, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useRoute } from '@react-navigation/native';
import { useTabBarKind, useTabBarOverlap, useTabPageReserve } from '../tabBarSpace';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrow } from './BackArrow';
import { PageGutterCtx } from './List';
import { useTabBarCover } from '../sheetPresence';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';

/** Titolo grande 26/32 a 8 sotto la barra. */
const TITLE_BOTTOM = ab(8) + 32;

/**
 * Pagina spinta da destra (§4.1, push nativo), come le pagine interne di
 * Airbnb («Informazioni personali», «Pagamenti»): in alto a sinistra il
 * tasto indietro tondo grigio 40 (a destra, se serve, un comando dello stesso
 * tipo), il titolo grande 26/600 a sinistra NEL contenuto (scorre via), poi
 * il contenuto con il margine 24. Fondo bianco, niente card attorno.
 *
 * Header (principio, Tiziano 13/12/2026): a scroll 0 solo i comandi; quando il
 * titolo grande passa sotto la barra entrano INSIEME, in dissolvenza veloce,
 * il titolo piccolo 16/600 al centro e il filo sottile.
 *
 * `footer`: barra d'azione fissa in fondo (bianca, filo sopra, area sicura),
 * per il «Salva» di una pagina che si modifica. Entra e esce da chi la passa.
 * Come ogni barra d'azione temporanea (§4.1) prende il posto della tab bar,
 * che sfuma via finché la barra c'è.
 */
export function PushPage({
  title,
  lead,
  leadPending,
  right,
  children,
  footer,
  scrollProps,
  scrollRef,
  noBack,
  testID,
}: {
  title: string;
  lead?: string | null;
  /** La riga sotto il titolo arriva coi dati: finché manca tiene il suo spazio (una riga vuota), poi entra in
   *  dissolvenza. Mai una frase segnaposto che poi cambia di colpo (Tiziano 14/12/2026). */
  leadPending?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scrollProps?: Omit<ScrollViewProps, 'contentContainerStyle' | 'children' | 'onScroll'>;
  /** Per scorrere a una sezione (es. Disponibilità aperta da «Assenze»). */
  scrollRef?: React.RefObject<ScrollView | null>;
  /** Pagina di una tab (niente indietro): a destra resta solo il comando. */
  noBack?: boolean;
  testID?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useTabBarCover(!!footer);
  // Lo spazio che lo stack tiene per la tab bar: coperta la barra, il piede ci scende dentro.
  const reserve = useTabPageReserve(useRoute().name);
  // Barra di vetro di iOS: la pagina ci scorre sotto fino in fondo, l'aria per l'ultimo elemento sta nello scroll.
  const barOverlap = useTabBarOverlap();
  const underBar = useTabBarKind() === 'native' && reserve === 0 ? barOverlap : 0;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const lineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [TITLE_BOTTOM - 20, TITLE_BOTTOM], [0, 1], 'clamp'),
  }));
  return (
    <View style={s.root} testID={testID}>
      <StatusBar style="dark" />
      <View style={[s.bar, { paddingTop: insets.top + 4 }]}>
        <Animated.View pointerEvents="none" style={[s.barFill, lineStyle]}>
          <Text style={[s.barTitle, { top: insets.top + 4 }]} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
        {noBack ? <View /> : <BackArrow onPress={() => router.back()} testID="page-back" />}
        {right ?? null}
      </View>
      <Animated.ScrollView
        ref={scrollRef as never}
        showsVerticalScrollIndicator={false}
        {...scrollProps}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[s.content, { paddingBottom: (footer ? ab(96) : Math.max(insets.bottom, underBar)) + ab(48) }]}
      >
        <Text style={s.title} accessibilityRole="header">{title}</Text>
        {leadPending ? (
          <Text style={[s.lead, { opacity: 0 }]} accessibilityElementsHidden> </Text>
        ) : lead ? (
          // Ogni cambio di frase («2 da leggere» → «Tutte lette»): la copia invisibile tiene l'altezza, sopra la
          // vecchia esce (120 ms) e poi la nuova entra (190 ms): mai le due frasi sovrapposte da leggere. (piano 007)
          <View>
            <Text style={[s.lead, { opacity: 0 }]} accessibilityElementsHidden>{lead}</Text>
            <Animated.Text
              key={lead}
              entering={FadeIn.delay(110).duration(190)}
              exiting={FadeOut.duration(120)}
              style={[s.lead, s.leadOver]}
            >
              {lead}
            </Animated.Text>
          </View>
        ) : null}
        <PageGutterCtx.Provider value>{children}</PageGutterCtx.Provider>
      </Animated.ScrollView>
      {footer ? <View style={[s.footer, { bottom: -reserve, paddingBottom: Math.max(insets.bottom, ab(16)) }]}>{footer}</View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  // minHeight 44 (bersaglio della freccia): senza freccia (pagina-tab) la barra non cambia altezza quando il comando
  // a destra sparisce, e la pagina non sale di colpo (piano 011, «segna tutte come lette»).
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: ab(44), paddingHorizontal: ab(16), paddingBottom: ab(8), backgroundColor: V2.bg, zIndex: 1, boxSizing: 'content-box' },
  barFill: {
    ...StyleSheet.absoluteFillObject,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: V2.line,
  },
  barTitle: { ...V2_TYPE.subhead, position: 'absolute', left: ab(72), right: ab(72), height: ab(40), lineHeight: ab(40), textAlign: 'center' },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: ab(8) },
  title: { ...V2_TYPE.title, fontSize: 26, lineHeight: 32 },
  lead: { ...V2_TYPE.callout, marginTop: ab(8) },
  leadOver: { position: 'absolute', top: 0, left: 0, right: 0 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: V2_GUTTER,
    paddingTop: ab(16),
    backgroundColor: V2.bg,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: V2.line,
  },
});
