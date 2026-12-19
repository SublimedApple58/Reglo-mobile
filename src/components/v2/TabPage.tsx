import React from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_TYPE, ab } from '../../theme/v2';
import { useTabBarOverlap } from '../tabBarSpace';
import { HeaderFade } from './HeaderFade';
import { BackArrow } from './BackArrow';

/** Testata a scroll 0: titolo grande a 66 sotto l'area sicura. */
const TITLE_TOP = 66;
/** Barra collassata: alta 44 sotto l'area sicura (come la barra nativa di iOS). */
const BAR = 44;
/** Senza titolo (come Viaggi di Airbnb, che si apre sulla card del soggiorno): il contenuto parte 12 sotto l'ora. */
const NO_TITLE_TOP = 12;

/**
 * Pagina di una tab come quelle di Airbnb (Profilo, Preferiti, Esplora; §V2.0):
 * fondo bianco, comandi tondi in alto a destra (`actions`, es. campanella),
 * titolo grande 29,5/700 a 66 pt sotto l'area sicura, poi il contenuto.
 *
 * Header nativo che collassa (principio, Tiziano 13/12/2026): a scroll 0 solo
 * il titolo grande; quando passa sotto la barra entrano INSIEME, in
 * dissolvenza veloce, la fascia bianca col titolo piccolo 16/600 al centro e
 * il filo sottile. Senza barra, sotto l'ora resta la fascia bianca che sfuma
 * (`HeaderFade`). Ritorno al tocco della tab e «tira per aggiornare» restano
 * quelli di sistema.
 *
 * Senza `title` (Home Quiz, Tiziano 16/12/2026): niente titolo grande né barra che collassa; il contenuto parte
 * subito sotto l'ora e sotto l'ora resta solo la fascia bianca che sfuma.
 */
export function TabPage({
  title,
  subtitle,
  actions,
  refreshing,
  onRefresh,
  onBack,
  children,
  testID,
}: {
  title?: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Pagina spinta (non tab): tondo indietro fermo in alto a sinistra. */
  onBack?: () => void;
  children: React.ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  // Fondo: la barra (la pagina ci scorre sotto) e 32 d'aria, come Airbnb.
  const barOverlap = useTabBarOverlap();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Il titolo grande (alto 36) passa sotto il bordo della barra: lì la barra è piena.
  const fadeTo = TITLE_TOP + 36 - BAR;
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [fadeTo - 20, fadeTo], [0, 1], 'clamp'),
  }));
  return (
    <View style={s.root} testID={testID}>
      <Animated.ScrollView
        style={s.root}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: insets.top + (title ? TITLE_TOP : ab(NO_TITLE_TOP)), paddingBottom: Math.max(insets.bottom, barOverlap) + ab(32) }}
        contentInsetAdjustmentBehavior="never"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={V2.ink3} progressViewOffset={insets.top} /> : undefined}
      >
        {actions ? <View style={[s.actions, { top: insets.top + 6 }]}>{actions}</View> : null}
        {title ? (
          <View style={s.head}>
            <Text style={s.title} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? typeof subtitle === 'string' ? <Text style={s.subtitle}>{subtitle}</Text> : subtitle : null}
          </View>
        ) : null}
        {children}
      </Animated.ScrollView>
      <View pointerEvents="none" style={[s.band, { height: insets.top }]} />
      <HeaderFade top={insets.top} />
      {title ? (
        <Animated.View pointerEvents="none" style={[s.bar, { height: insets.top + BAR }, barStyle]}>
          <Text style={[s.barTitle, { top: insets.top }]} numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
      ) : null}
      {onBack ? <BackArrow onPress={onBack} style={[s.back, { top: insets.top + 2 }]} testID="page-back" /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  band: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: V2.bg },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: V2.bg,
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    borderBottomColor: V2.line,
  },
  barTitle: { ...V2_TYPE.subhead, position: 'absolute', left: ab(72), right: ab(72), height: BAR, lineHeight: BAR, textAlign: 'center' },
  back: { position: 'absolute', left: V2_HEADER_INSET },
  actions: { position: 'absolute', right: V2_HEADER_INSET, flexDirection: 'row', gap: 12, zIndex: 1 },
  head: { paddingHorizontal: V2_GUTTER, marginBottom: 28, gap: 4 },
  title: { ...V2_TYPE.largeTitle },
  subtitle: { ...V2_TYPE.callout },
});
