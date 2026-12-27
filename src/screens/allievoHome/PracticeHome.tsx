/**
 * Home allievo in pratica — CLONE di Esplora di Airbnb (cattura di Tiziano,
 * 14/12/2026, `/tmp/hiro-anteprime/ui-v2/home/airbnb-esplora-home.jpg`),
 * funzionale alla scala di `homeModel` (piano 004, fase 4).
 *
 * Misure prese col righello sulla cattura @3x (pt = px / 3), poi `ab()`;
 * i testi misurati sulla larghezza delle parole in Figtree:
 * - fascia in alto grigio caldo che sfuma nel bianco; capsula bianca alta 58,
 *   20 dai bordi, ombra morbida, testo 14/600 al centro con l'icona;
 * - card protagonista: 24 dai bordi, raggio 24, ombra `card`, padding 20;
 *   riga piccola icona a linea + etichetta 12 grigia, titolo 17/600 su due
 *   righe (passo 20), sottotitolo 13 grigio con la freccina; a destra la pila
 *   di due foto inclinate col bordo bianco (69 × 70), 16 dal bordo;
 * - sezione: titolo 18/600 e freccia tonda 28, 31 sotto la card; carosello di
 *   tessere 106 × 100 raggio 20, 12 fra l'una e l'altra, testo 13 (passo 19)
 *   rientrato di 4, 11 sotto la foto;
 * - suggerimenti: card bianche 314 × 115 raggio 24, titolo 14,5/600 (passo
 *   18, fino a 3 righe), icona 3D a destra, bottone GRIGIO a capsula alto 28.
 * Nessun bottone nero (Esplora non ne ha). Lime dove Airbnb ha il rosa (il
 * cuore sulle foto): il segno della prossima guida nel carosello.
 */
import React, { memo, useEffect, useRef, useState } from 'react';
import { FlatList, Image, Platform, useWindowDimensions, ImageSourcePropType, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image as PhotoImage } from 'expo-image';
import { MINI_MAP, MiniMapBackdrop, backdropSeed } from '../../components/road/MiniMapBackdrop';
import { useInstructorPhotoUrl } from '../../services/userPhotos';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { RouteArt } from '../../components/studentLesson/RouteThumb';
import { fetchRoadForAppointment, roadForAppointmentKey } from '../StudentDoneLessonSheet';
import { formatKm } from '../../road/format';
import { durationWords, lessonMinutes, lessonStatus, LESSON_STATUS_LINE } from '../../utils/studentLessons';
import { Cascade, CascadeItem, EmptyMoment, GrowIn, LoadingDots, PhotoLabel, PlusGlyph, PressableScale, SectionHeader, SkEmptyMoment, SkHomePrimary, SkRail, SmoothSwap, useBonesShape } from '../../components/v2';
import { HOME_MOVE, rowEnter, rowExit } from './homeMotion';
import { useTabBarOverlap } from '../../components/tabBarSpace';
import { DossierHomeBlock, redoCardLook } from '../../components/fascicolo/DossierHomeEntry';
import { TimelineHomeSection, useHasTimeline } from '../../components/timeline/TimelineEntry';
import { car34Art } from '../../road/markerArt';
import { VITA_ART } from '../../theme/vitaArt';
import { V2_FONT } from '../../theme/fonts';
import { V2, V2_CAROUSEL, V2_GAP, V2_GUTTER, V2_RADIUS, V2_RADIUS_HERO, V2_SHADOW, V2_THUMB, V2_TYPE, ab } from '../../theme/v2';
import { setBookingOrigin, setCapsuleRect } from '../../flow/bookingOrigin';
import { capsuleHidden, searchProgress } from '../../flow/bookingSearch';
import { isMotoLicenseCategory } from '../../utils/license';
import { monthShort, timeRangeWords, weekdayWord } from '../../utils/studentLessons';
import { isAnyExam } from '../../utils/examKind';
import {
  lessonWho,
  longDay,
  shortDay,
  timeRange,
  type HomeAction,
  type HomeLesson,
  type HomeModel,
  type HomeOffer,
  type HomePromo,
  type HomePromoArt,
  type PrimaryCard,
  type DossierHomeState,
  type StopArt,
} from './homeModel';

const ART: Record<HomePromoArt | 'esame' | 'moto' | 'cartellina' | 'avvertenza', ImageSourcePropType> = {
  biglietto: require('../../../assets/icons3d-ai/biglietto.png'),
  persone: require('../../../assets/icons3d-ai/persone.png'),
  orologio: require('../../../assets/vita/orologio.png'),
  agenda: require('../../../assets/quiz3d/calendario.png'),
  campanella: require('../../../assets/vita/campanella.png'),
  volante: require('../../../assets/vita/volante.png'),
  salvadanaio: require('../../../assets/vita/salvadanaio.png'),
  lucchetto: require('../../../assets/vita/lucchetto.png'),
  esame: require('../../../assets/vita/esame.png'),
  moto: require('../../../assets/icons3d-ai/moto.png'),
  cartellina: VITA_ART.iscrizione,
  avvertenza: VITA_ART.avvertenza,
};

/** Le icone del momento «non puoi prenotare» con la proporzione del PNG (@3x). Il calendario resta quello di oggi. */
const STOP_ART: Record<StopArt | 'agenda', { source: ImageSourcePropType; ratio: number }> = {
  salvadanaio: { source: ART.salvadanaio, ratio: 1 },
  lucchetto: { source: ART.lucchetto, ratio: 1 },
  esame: { source: ART.esame, ratio: 1 },
  tessera: { source: require('../../../assets/vita/tessera.png'), ratio: 1 },
  timbroGrigio: { source: require('../../../assets/icons3d-ai/timbro-grigio.png'), ratio: 214 / 266 },
  agenda: { source: ART.agenda, ratio: 361 / 384 },
};

const NONE_LINE = "Quando l'autoscuola ti fissa una guida, la trovi qui.";

/** Il momento sotto la capsula: Home vuota (si prenota), non si prenota (motivo), prenotazione dall'app spenta. */
type MomentSpec = {
  art: ImageSourcePropType;
  w: number;
  h: number;
  round: boolean;
  title: string;
  line: string | null;
  action: { label: string; action: HomeAction } | null;
  /** Senza capsula (prenotazione dall'app spenta o «solo eccezioni») il momento parte più in basso. */
  bare: boolean;
  testID: string;
};
function momentOf(primary: PrimaryCard): MomentSpec | null {
  const sized = (a: StopArt | 'agenda') => ({ art: STOP_ART[a].source, w: Math.round(EMPTY_WHEEL * STOP_ART[a].ratio), h: EMPTY_WHEEL, round: false });
  switch (primary.kind) {
    case 'book':
      return {
        art: ART.volante,
        w: EMPTY_WHEEL,
        h: EMPTY_WHEEL,
        round: true,
        title: 'Nessuna guida in programma',
        line: [primary.line, primary.credits].filter(Boolean).join('\n'),
        action: null,
        bare: false,
        testID: 'home-book-empty',
      };
    case 'stop':
      return { ...sized(primary.art), title: primary.title, line: primary.line, action: primary.action, bare: false, testID: 'home-stop' };
    case 'none':
      // Una riga calda, senza dire chi decide le guide e senza CTA (Tiziano 16/12/2026).
      return { ...sized('agenda'), title: 'Nessuna guida in programma', line: NONE_LINE, action: null, bare: true, testID: 'home-none' };
    default:
      return null;
  }
}

/** Misure di Esplora (pt a 390). */
const BAR_SIDE = ab(20);
const BAR_H = ab(58);
const BAR_GAP = ab(24);
/** Zoom nativo (iOS 18+ via `Link.AppleZoom`; altrove expo-router fa un push). */
const ZOOM = Platform.OS === 'ios';
const PROMO_W = ab(314);
const PROMO_H = ab(115);
const TILE = V2_CAROUSEL.small;
const SOLID_AT = ab(24);
/** Home vuota: il volante sotto la capsula (tavola `home2.png`, 132 pt). */
const EMPTY_WHEEL = ab(132);

export type PracticeHomeProps = {
  /** null = dati in arrivo: lo skeleton con la stessa forma. */
  model: HomeModel | null;
  refreshing: boolean;
  onRefresh: () => void;
  onAction: (action: HomeAction) => void;
  /** Road: i percorsi delle guide fatte (stessa cache della tab Guide). */
  road: { companyId: string | null; visible: boolean };
  /** REG-981: il fascicolo dopo il via e l'apertura dritta della voce. */
  dossier?: DossierHomeState | null;
  onDossier?: (step: string) => void;
};

export function PracticeHome({ model, refreshing, onRefresh, onAction, road, dossier, onDossier }: PracticeHomeProps) {
  const entry = model ? model.entry : { label: 'Prenota una guida', action: { kind: 'book' } as HomeAction, off: false };

  // Nessuna guida in programma (Tiziano 16/12/2026, tavole `home2.png` colonna 1 e proposta 1 di «non può
  // prenotare»): niente card; la capsula resta in cima (accesa, o spenta se ora non si può), sotto il momento
  // piccolo con l'icona, titolo, riga e al massimo un'azione grigia, poi «Le tue ultime guide» in righe. Con la
  // prenotazione dall'app spenta o «solo eccezioni» niente capsula e niente spiegazione (design-system §3.4bis).
  const moment = model ? momentOf(model.primary) : null;
  // Piano allievi/005 fase 8: esame prenotato + timeline in cache = la ruota sta in cima al posto della card esame.
  const hasTimeline = useHasTimeline();
  const wheelOnTop = !moment && model?.primary.kind === 'exam' && hasTimeline;
  const dossierBlockOn = !!(model?.dossier && dossier && onDossier && (model.dossier.card || model.dossier.rows.length));
  const momentBones = useBonesShape(
    moment ? { w: moment.w, h: moment.h, round: moment.round, bare: moment.bare, lines: moment.line ? (moment.line.length > 56 || moment.line.includes('\n') ? 2 : 1) : 0, button: !!moment.action } : null,
  );
  let step = 0;
  // Livello 2, i suggerimenti: chiamata nel punto in cui compaiono, così la cascata resta in ordine.
  const renderPromos = () =>
    model ? (
      // Piano 022 H: i suggerimenti che arrivano o se ne vanno (posti liberi, crediti) aprono e chiudono lo spazio.
      <CascadeItem index={step++}>
        <GrowIn show={model.promos.length > 0}>
          <View style={s.promos}>
          <FlatList
            horizontal
            data={model.promos}
            keyExtractor={(p) => p.key}
            renderItem={({ item }) => <PromoCard promo={item} onAction={onAction} wide={model.promos.length === 1} />}
            showsHorizontalScrollIndicator={false}
            style={s.promoList}
            contentContainerStyle={s.promoRail}
            ItemSeparatorComponent={Gap}
            snapToInterval={PROMO_W + V2_GAP}
            decelerationRate="fast"
            removeClippedSubviews={false}
          />
          </View>
        </GrowIn>
      </CascadeItem>
    ) : null;
  return (
    <HomeFrame
      entry={entry ? { label: entry.label, icon: 'plus', off: entry.off, onPress: () => onAction(entry.action) } : null}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
        {/* Skeleton (piano 013): la card protagonista e la fila «Prossime guide» con la loro forma, nel flusso
            finché il modello non c'è e SOPRA il contenuto in cache finché la tab non è a fuoco; poi dissolvenza. */}
        {/* Piano 023 M: solo opacità (card con l'ombra: l'ombra definitiva sfuma con la card, come Airbnb). */}
        <Cascade fast={!!model} pending={!model} fadeOnly>
          {/* Piano 023 M: la card protagonista entra col «pop» di Airbnb (scala, rotazione e molla misurate). */}
          <CascadeItem
            pop
            index={step++}
            bones={
              momentBones ? (
                <SkEmptyMoment
                  artW={momentBones.w}
                  artH={momentBones.h}
                  artR={momentBones.round ? momentBones.h / 2 : undefined}
                  compact
                  lines={momentBones.lines}
                  button={momentBones.button}
                  style={momentBones.bare ? s.bareMoment : s.emptyMoment}
                />
              ) : (
                <SkHomePrimary />
              )
            }
          >
            {/* Piano 022 H: momento ↔ card e prossima guida che cambia si scambiano in dissolvenza, l'altezza va
                alla nuova misura e chi sta sotto scivola con lei. */}
            {/* Piano 023 M: senza modello niente contenuto, così gli ossi stanno NEL FLUSSO con la misura della card
                (prima `SmoothSwap` vuoto contava come contenuto: ossi sopra un blocco alto 0 e la card, arrivando,
                spingeva giù la fila). */}
            {model ? (
            <SmoothSwap swapKey={wheelOnTop ? 'timeline-wheel' : primaryKey(model, moment)}>
            {moment ? (
              <EmptyMoment
                art={moment.art}
                artW={moment.w}
                artH={moment.h}
                size="compact"
                title={moment.title}
                line={moment.line}
                action={moment.action ? { label: moment.action.label, onPress: () => onAction(moment.action!.action), testID: `${moment.testID}-action` } : null}
                style={moment.bare ? s.bareMoment : s.emptyMoment}
                testID={moment.testID}
              />
            ) : wheelOnTop ? (
              // Piano allievi/005 fase 8: con l'esame prenotato la ruota del percorso prende il posto della card esame.
              <TimelineHomeSection />
            ) : model && (model.primary.kind === 'exam' || model.primary.kind === 'next' || model.primary.kind === 'offer') ? (
              <Primary card={model.primary} onAction={onAction} />
            ) : model && model.primary.kind === 'redo' && onDossier ? (
              <Hero text={redoHeroText(model.primary, onDossier)} />
            ) : null}
            </SmoothSwap>
            ) : null}
          </CascadeItem>

          {/* REG-981: UNA card piccola del fascicolo subito sotto la protagonista, il resto in righe. */}
          {/* Piano 018: card condizionale, sempre montata: entra ed esce con GrowIn (niente scatti). */}
          <CascadeItem index={step++}>
            <GrowIn show={dossierBlockOn && !wheelOnTop}>
              {dossierBlockOn && model?.dossier && dossier && onDossier ? (
                <View style={[s.pad, s.dossierBlock]}>
                  <DossierHomeBlock state={dossier} slot={model.dossier} onOpen={onDossier} />
                </View>
              ) : null}
            </GrowIn>
          </CascadeItem>

          {/* Piano 022 H: la sezione resta montata; arriva o se ne va con GrowIn (spazio che si apre, dissolvenza),
              la riga singola diventa fila (e viceversa) con SmoothSwap, una tessera nuova entra al suo posto mentre
              le altre scivolano (`itemLayoutAnimation`).
              Piano 023 M: montata ANCHE senza modello, con gli ossi della fila (la forma più comune) e il margine della
              sezione: a freddo l'impalcatura è card + fila, non la sola card (prima la fila compariva dopo, sotto lo
              skeleton, allungando la pagina). Sopra la cache gli ossi stanno alle quote vere (margine compreso). */}
          <CascadeItem
            index={step++}
            bones={
              !model || model.later.lessons.length > 1 ? (
                <View style={s.section}>
                  <SkRail n={model ? Math.min(3, model.later.lessons.length) : 3} w={TILE.w} h={TILE.h} />
                </View>
              ) : null
            }
          >
            {model ? (
                <GrowIn show={model.later.lessons.length > 0}>
                  <View style={s.section}>
                    <SectionHeader
                      title="Prossime guide"
                      onPress={model.later.all ? () => onAction({ kind: 'allLessons' }) : undefined}
                      arrowLabel={`Tutte le guide in programma, ${model.later.total}`}
                    />
                    <SmoothSwap swapKey={model.later.lessons.length === 1 ? 'row' : 'rail'}>
                      {model.later.lessons.length === 1 ? (
                        <LessonRow lesson={model.later.lessons[0]} next={model.later.nextId === model.later.lessons[0].id} onAction={onAction} />
                      ) : (
                        <LessonRail lessons={model.later.lessons} nextId={model.later.nextId} onAction={onAction} />
                      )}
                    </SmoothSwap>
                  </View>
                </GrowIn>
            ) : null}
          </CascadeItem>

          {/* Piano allievi/005 fase 8: con la ruota in cima il blocco del fascicolo (righe-card, stessa forma della ruota)
              scende dopo «Prossime guide», così la ruota non è mai attaccata a una riga-card. */}
          {wheelOnTop ? (
            <CascadeItem index={step++}>
              <GrowIn show={dossierBlockOn}>
                {dossierBlockOn && model?.dossier && dossier && onDossier ? (
                  <View style={[s.pad, s.section]}>
                    <DossierHomeBlock state={dossier} slot={model.dossier} onOpen={onDossier} />
                  </View>
                ) : null}
              </GrowIn>
            </CascadeItem>
          ) : null}

          {/* Piano allievi/005 (tavola i0, Tiziano 26/12): in pratica SEMPRE un pezzo di filo già aperto dopo «Prossime
              guide» — l'ultima fatta, la prossima in lime, quella dopo; «›» apre il foglio. Con la Home mezza vuota
              sale da sé sotto il momento. Senza timeline non c'è (niente vuoto). */}
          {model && !wheelOnTop ? (
            <CascadeItem index={step++}>
              <TimelineHomeSection style={s.section} />
            </CascadeItem>
          ) : null}

          {model ? (
            <>
              {moment ? null : renderPromos()}

              {moment && model.recent.lessons.length ? (
                <CascadeItem index={step++} style={s.recentRows}>
                  <PressableScale
                    onPress={() => onAction({ kind: 'allDone' })}
                    accessibilityRole="button"
                    accessibilityLabel={`Le tue ultime guide, tutte le guide fatte, ${model.recent.total}`}
                    style={c.recentHead}
                  >
                    <Text style={c.recentTitle}>Le tue ultime guide</Text>
                    <Ionicons name="chevron-forward" size={ab(18)} color={V2.ink} />
                  </PressableScale>
                  {model.recent.lessons.slice(0, 2).map((l, i) => (
                    <DoneRow key={l.id} lesson={l} first={i === 0} road={road} onAction={onAction} />
                  ))}
                </CascadeItem>
              ) : null}

              {/* Home vuota: i suggerimenti (posti liberi, gruppi) dopo le ultime guide, come nella tavola. */}
              {moment ? renderPromos() : null}

              {/* Solo con Road: senza percorsi le tessere sarebbero tutte uguali (il pin). */}
              {!moment && road.visible && model.recent.lessons.length ? (
                <CascadeItem index={step++} style={s.section}>
                  <SectionHeader
                    title="Le tue ultime guide"
                    onPress={() => onAction({ kind: 'allDone' })}
                    arrowLabel={`Tutte le guide fatte, ${model.recent.total}`}
                  />
                  <FlatList
                    horizontal
                    data={model.recent.lessons}
                    keyExtractor={(l) => l.id}
                    renderItem={({ item }) => <DoneTile lesson={item} road={road} onAction={onAction} />}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={s.rail}
                    ItemSeparatorComponent={Gap}
                    snapToInterval={TILE.w + V2_GAP}
                    decelerationRate="fast"
                  />
                </CascadeItem>
              ) : null}

            </>
          ) : null}
        </Cascade>
    </HomeFrame>
  );
}

/** `plus` = il «+» della capsula «Prenota una guida» (`PlusGlyph`, Tiziano 16/12/2026: niente lente). */
/** `off` = capsula spenta: ferma al suo posto, grigia col filo, senza ombra, non si tocca (ora non si può prenotare). */
export type HomeEntry = { label: string; icon: React.ComponentProps<typeof Ionicons>['name'] | 'plus'; onPress: () => void; off?: boolean };

/**
 * La cornice di ogni Home dell'allievo (pratica, teoria, attesa, patentato):
 * la capsula in alto come la ricerca di Esplora, sulla fascia grigio caldo che
 * scorrendo diventa bianca col filo; sotto, il contenuto che scorre.
 * `entry` null = niente capsula (resta la fascia).
 */
export function HomeFrame({
  entry,
  refreshing,
  onRefresh,
  children,
  side,
  fill = false,
  testID = 'home-screen',
}: {
  entry: HomeEntry | null;
  /** Il contenuto riempie almeno lo schermo: un blocco con `marginTop: 'auto'` sta in fondo (patentato, «Esci dall'app»). */
  fill?: boolean;
  /** A destra della capsula (o da solo): il volto che apre il profilo, quando non c'è la tab. */
  side?: React.ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const barOverlap = useTabBarOverlap();
  const capsuleRef = useRef<View>(null);
  // La misura della capsula vale solo finché la Home c'è.
  useEffect(() => () => setCapsuleRect(null), []);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // Scorrendo, la fascia diventa bianca e compare il filo (come Esplora).
  const solid = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, SOLID_AT], [0, 1], 'clamp') }));
  // Piano 005: la capsula è la stessa cosa della prima card della ricerca. L'ombra segue la molla del pannello
  // (sfuma aprendo, torna chiudendo); bianco, lente e scritta spariscono solo mentre la card ne ha preso il posto.
  const capShadow = useAnimatedStyle(() => ({ opacity: interpolate(searchProgress.value, [0, 0.15], [1, 0], 'clamp') }));
  const capBody = useAnimatedStyle(() => ({ opacity: 1 - capsuleHidden.value }));
  const bar = !!entry || !!side;
  // Senza capsula (home in attesa: solo il volto a destra) la testata è quella di una pagina: 52, card a 8 (anteprima 009 iscrizione/11).
  const barH = entry ? BAR_H : ab(52);
  const top = insets.top + (bar ? barH + (entry ? BAR_GAP : ab(8)) : ab(16));
  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <Animated.ScrollView
        style={s.root}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: top, paddingBottom: barOverlap + ab(32), flexGrow: fill ? 1 : undefined }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink3} progressViewOffset={top} />}
        testID={testID}
      >
        {children}
      </Animated.ScrollView>

      {/* Fascia in alto: grigio caldo che sfuma nel bianco; scorrendo, bianca col filo. */}
      <View pointerEvents="box-none" style={[s.band, { height: insets.top + (bar ? barH + (entry ? ab(16) : 0) : 0) }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[StyleSheet.absoluteFill, s.bandFade]} />
          <Animated.View style={[StyleSheet.absoluteFill, s.bandSolid, solid]} />
        </View>
        {bar ? (
          <View style={[s.barRow, { marginTop: insets.top }, !entry && s.barRowBare]}>
            {entry ? (
              // La capsula si misura al tocco: la ricerca parte da qui e si ingrandisce (zoom come Airbnb).
              <View
                ref={capsuleRef}
                collapsable={false}
                style={s.flex}
                onLayout={() =>
                  capsuleRef.current?.measureInWindow((x, y, width, height) =>
                    setCapsuleRect({ x, y, width, height, label: entry.label }),
                  )
                }
              >
                <PressableScale
                  disabled={!!entry.off}
                  accessibilityState={{ disabled: !!entry.off }}
                  onPress={() => {
                    const node = capsuleRef.current;
                    if (!node) return entry.onPress();
                    node.measureInWindow((x, y, width, height) => {
                      setBookingOrigin({ x, y, width, height, label: entry.label });
                      entry.onPress();
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={entry.label}
                  style={[s.capsule, s.capsuleInWrap]}
                  testID="home-entry"
                >
                  {entry.off ? (
                    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.capsuleBody, s.capsuleOff]} />
                  ) : (
                    <>
                      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.capsuleShadow, capShadow]} />
                      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.capsuleBody, capBody]} />
                    </>
                  )}
                  <Animated.View pointerEvents="none" style={[s.capsuleRow, capBody]}>
                    {entry.icon === 'plus' ? (
                      <PlusGlyph size={ab(17)} color={entry.off ? V2.inkOff : V2.ink} />
                    ) : (
                      <Ionicons name={entry.icon} size={ab(17)} color={entry.off ? V2.inkOff : V2.ink} />
                    )}
                    <Text style={[s.capsuleText, entry.off && s.capsuleTextOff]}>{entry.label}</Text>
                  </Animated.View>
                </PressableScale>
              </View>
            ) : (
              <View style={s.flex} />
            )}
            {side}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const Gap = () => <View style={{ width: V2_GAP }} />;

// ── Livello 1: la card «Visualizza i dettagli del viaggio» ───────────────────

export type HeroText = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  title: string;
  sub: string | null;
  /** Icona 3D o auto del veicolo; null = la foto/mappa della guida (`media`). */
  art: ImageSourcePropType | null;
  media?: HomeLesson;
  /** Un'azione della Home pratica o, per le altre Home, una funzione. */
  action: HomeAction | (() => void) | null;
  testID: string;
};

type HeroCard = Extract<PrimaryCard, { kind: 'exam' | 'next' | 'offer' }>;

function heroText(card: HeroCard): HeroText {
  switch (card.kind) {
    case 'exam':
      return {
        icon: 'school-outline',
        label: 'Esame di guida',
        title: card.title,
        sub: [card.when, card.place].filter(Boolean).join(' · '),
        art: ART.esame,
        action: { kind: 'exam' },
        testID: 'home-exam-card',
      };
    case 'next': {
      const l = card.lesson;
      const moto = !!l.groupLessonId && (l.groupLessonKind === 'moto' || isMotoLicenseCategory(l.vehicle?.licenseCategory));
      return {
        icon: l.groupLessonId ? 'people-outline' : 'car-outline',
        label: card.meta,
        title: `${longDay(l.startsAt)}\n${timeRange(l)}`,
        sub: lessonWho(l, card.swapAsked),
        // L'auto 3D solo se rappresenta il veicolo della guida; altrimenti la
        // foto dell'istruttore o la mappa del punto di partenza.
        // Piano 016 fase 7: la guida di gruppo ha le sue persone (moto: la moto), mai l'auto della singola.
        art: moto ? ART.moto : l.groupLessonId ? ART.persone : l.vehicle ? car34Art(l.vehicle.color ?? 'bianco') : null,
        media: l,
        action: { kind: 'lesson', lesson: l },
        testID: 'home-next-lesson',
      };
    }
    case 'offer':
      // L'etichetta col conto alla rovescia la scrive `OfferHero`.
      return {
        icon: 'ticket-outline',
        label: 'Si è liberato un posto',
        title: `${shortDay(card.offer.slot.startsAt)}\n${timeRange(card.offer.slot)}`,
        sub: 'Prendilo prima degli altri',
        art: ART.biglietto,
        action: { kind: 'offer', id: card.offer.id },
        testID: 'home-offer-card',
      };
  }
}

/** REG-981: «Rifai la foto» protagonista, nella stessa card della prossima guida (livello 1). */
export function redoHeroText(card: Extract<PrimaryCard, { kind: 'redo' }>, onDossier: (step: string) => void): HeroText {
  // Piano 018: le richieste della segreteria hanno la loro etichetta e l'icona a linea di cosa si fa (tavola approvata).
  const look = redoCardLook(card);
  return {
    icon: look.icon,
    label: card.label ?? 'Da rifare · te lo chiede la segreteria',
    title: card.title,
    sub: look.sub,
    art: look.art,
    // «Inviato» non si tocca: sta lì un attimo e se ne va.
    action: card.ask === 'sent' ? null : () => onDossier(card.step),
    testID: 'home-redo-card',
  };
}

const Primary = memo(function Primary({ card, onAction }: { card: HeroCard; onAction: (a: HomeAction) => void }) {
  const t = heroText(card);
  if (card.kind === 'offer') return <OfferHero offer={card.offer} text={t} onAction={onAction} />;
  return <Hero text={t} onAction={onAction} />;
});

export function Hero({ text, label, onAction }: { text: HeroText; label?: string; onAction?: (a: HomeAction) => void }) {
  const action = text.action;
  const body = (
    <>
      <View style={h.text}>
        <View style={h.labelRow}>
          <Ionicons name={text.icon} size={ab(14)} color={V2.ink2} />
          <Text style={h.label} numberOfLines={1}>
            {label ?? text.label}
          </Text>
        </View>
        <Text style={h.title} numberOfLines={2}>
          {text.title}
        </Text>
        {text.sub ? (
          <View style={h.subRow}>
            <Text style={h.sub} numberOfLines={1}>
              {text.sub}
            </Text>
            {action ? <Ionicons name="chevron-forward" size={ab(13)} color={V2.ink2} style={h.chev} /> : null}
          </View>
        ) : null}
      </View>
      <PhotoStack art={text.art} lesson={text.media} />
    </>
  );
  const run = action ? (typeof action === 'function' ? action : () => onAction?.(action)) : null;
  return run ? (
    <PressableScale onPress={run} accessibilityRole="button" accessibilityLabel={`${label ?? text.label}, ${text.title}`} style={h.card} testID={text.testID}>
      {body}
    </PressableScale>
  ) : (
    <View style={h.card} testID={text.testID}>
      {body}
    </View>
  );
}

/** Il posto liberato: il conto alla rovescia nell'etichetta (timer locale). */
const OfferHero = memo(function OfferHero({ offer, text, onAction }: { offer: HomeOffer; text: HeroText; onAction: (a: HomeAction) => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(id);
  }, []);
  const minutes = Math.max(1, Math.ceil((new Date(offer.expiresAt).getTime() - now) / 60000));
  return <Hero text={text} label={`Posto liberato · ancora ${minutes} min`} onAction={onAction} />;
});

/**
 * La pila di due foto inclinate col bordo bianco, SOLO per una foto vera (istruttore o mappa della guida).
 * L'icona 3D sta da sola sul fondo della card, senza cornici né tessere (Tiziano 16/12/2026: niente box nel box).
 */
const PhotoStack = memo(function PhotoStack({ art, lesson }: { art: ImageSourcePropType | null; lesson?: HomeLesson }) {
  if (art) {
    return (
      <View style={h.stack} accessibilityElementsHidden>
        <Image source={art} style={h.artBare} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>
    );
  }
  return (
    <View style={h.stack} accessibilityElementsHidden>
      <View style={[h.photo, h.photoBack]}>
        <View style={[h.photoIn, h.photoInBack]} />
      </View>
      <View style={[h.photo, h.photoFront]}>
        <View style={h.photoIn}>
          {lesson ? <LessonMedia lesson={lesson} size={ab(69)} /> : null}
        </View>
      </View>
    </View>
  );
});

// ── «Prossime guide»: le tessere dei «Visualizzati di recente» ──────────────

/**
 * Il contenuto vero di ogni guida, diverso da tessera a tessera (le foto di
 * Airbnb): la foto dell'istruttore; senza foto, la mappa minimale del punto
 * di partenza (`MiniMapBackdrop`, la stessa di Road) col segno lime su bianco.
 */
const LessonMedia = memo(function LessonMedia({ lesson, size }: { lesson: HomeLesson; size: number }) {
  const photo = useInstructorPhotoUrl(lesson.instructor?.id);
  // Piano 016 fase 7: la guida di gruppo ha un'immagine sua (le persone; il gruppo moto la moto) al posto della foto
  // dell'istruttore, ovunque in Home: come Airbnb distingue un'esperienza da una casa, si vede a colpo d'occhio.
  if (lesson.groupLessonId) {
    const moto = lesson.groupLessonKind === 'moto' || isMotoLicenseCategory(lesson.vehicle?.licenseCategory);
    return <Image source={moto ? ART.moto : ART.persone} style={{ width: size * 0.58, height: size * 0.58, marginTop: size * 0.24 }} resizeMode="contain" accessibilityIgnoresInvertColors />;
  }
  if (photo) {
    return <PhotoImage source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityIgnoresInvertColors />;
  }
  const lat = Number(lesson.location?.latitude);
  const lng = Number(lesson.location?.longitude);
  const seed = Number.isFinite(lat) && Number.isFinite(lng) ? backdropSeed([lng, lat]) : 0;
  return (
    <>
      <MiniMapBackdrop size={size} seed={seed} />
      <View style={c.pin} />
    </>
  );
});

/**
 * Piano 022 H: la fila delle prossime guide. Una tessera nuova (guida appena presa) entra appena più piccola che
 * cresce e si accende (`rowEnter`), le altre le fanno spazio scivolando (`itemLayoutAnimation`); una che se ne va
 * si spegne. Al primo disegno niente entrate: le tessere sono già al loro posto.
 */
const LessonRail = memo(function LessonRail({ lessons, nextId, onAction }: { lessons: HomeLesson[]; nextId: string | null; onAction: (a: HomeAction) => void }) {
  const seen = useRef<Set<string> | null>(null);
  const fresh = seen.current ? new Set(lessons.filter((l) => !seen.current!.has(l.id)).map((l) => l.id)) : new Set<string>();
  useEffect(() => {
    seen.current = new Set(lessons.map((l) => l.id));
  }, [lessons]);
  return (
    <Animated.FlatList
      horizontal
      data={lessons}
      keyExtractor={(l) => l.id}
      renderItem={({ item }) => (
        <Animated.View entering={fresh.has(item.id) ? rowEnter : undefined} exiting={rowExit}>
          <LessonTile lesson={item} next={nextId === item.id} onAction={onAction} />
        </Animated.View>
      )}
      itemLayoutAnimation={HOME_MOVE}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.rail}
      ItemSeparatorComponent={Gap}
      snapToInterval={TILE.w + V2_GAP}
      decelerationRate="fast"
    />
  );
});

/** Chi è la card protagonista: cambia quando cambia cosa racconta (momento, prossima guida, esame…). */
function primaryKey(model: HomeModel | null, moment: MomentSpec | null) {
  if (!model) return 'none';
  if (moment) return `moment:${moment.testID}`;
  const p = model.primary;
  if (p.kind === 'next') return `next:${p.lesson.id}`;
  if (p.kind === 'offer') return `offer:${p.offer.id ?? ''}`;
  // Piano 018: da una richiesta all'altra («3 cose» → «2 cose», poi «Inviato») il testo cambia in dissolvenza.
  if (p.kind === 'redo') return `redo:${p.title}`;
  return p.kind;
}

const LessonTile = memo(function LessonTile({ lesson, next, onAction }: { lesson: HomeLesson; next: boolean; onAction: (a: HomeAction) => void }) {
  const d = new Date(lesson.startsAt);
  const who = lesson.instructor?.name?.trim().split(/\s+/)[0] ?? null;
  const group = !!lesson.groupLessonId;
  const moto = group && (lesson.groupLessonKind === 'moto' || isMotoLicenseCategory(lesson.vehicle?.licenseCategory));
  const sub = [timeRangeWords(lesson), group ? 'guida di gruppo' : who].filter(Boolean).join(' · ');
  return (
    <PressableScale
      onPress={() => onAction({ kind: 'lesson', lesson })}
      accessibilityRole="button"
      accessibilityLabel={`${next ? 'Prossima, ' : ''}${weekdayWord(lesson.startsAt)} ${d.getDate()}, ${sub}`}
      style={c.card}
      testID={`home-upcoming-${lesson.id}`}
    >
      <View style={c.tile}>
        <LessonMedia lesson={lesson} size={TILE.w} />
        {/* L'etichetta bianca di Airbnb, solo dove dice una cosa vera. */}
        {group ? <PhotoLabel label={next ? 'Prossima · di gruppo' : moto ? 'Di gruppo · moto' : 'Di gruppo'} /> : next ? <PhotoLabel label="Prossima" /> : null}
      </View>
      <Text style={c.caption} numberOfLines={1}>
        {`${weekdayWord(lesson.startsAt).slice(0, 3)} ${d.getDate()} ${monthShort(lesson.startsAt)}`}
      </Text>
      <Text style={c.line} numberOfLines={1}>
        {timeRangeWords(lesson)}
      </Text>
    </PressableScale>
  );
});

/**
 * Guida fatta: il percorso vero di Road sulla mappa minimale (lo stesso disegno
 * della tab Guide, `RouteArt`); senza percorso la foto dell'istruttore o la zona.
 */
const DoneTile = memo(function DoneTile({
  lesson,
  road,
  onAction,
}: {
  lesson: HomeLesson;
  road: PracticeHomeProps['road'];
  onAction: (a: HomeAction) => void;
}) {
  const completed = lessonStatus(lesson) === 'completed';
  const fetchable = road.visible && completed && !lesson.groupLessonId && !isAnyExam(lesson.type);
  const detail = useQuery({
    queryKey: roadForAppointmentKey(road.companyId, lesson.id),
    queryFn: () => fetchRoadForAppointment(lesson.id),
    enabled: fetchable,
    staleTime: 5 * 60_000,
  }).data;
  const track = detail && detail.track.length > 1 ? detail.track : null;
  const d = new Date(lesson.startsAt);
  const status = LESSON_STATUS_LINE[lessonStatus(lesson)]?.label ?? null;
  const line = completed
    ? [durationWords(lessonMinutes(lesson)), track ? `${formatKm(detail!.distanceMeters)} km` : null].filter(Boolean).join(' · ')
    : status ?? '';
  const art = track ? (
    <>
      <MiniMapBackdrop size={TILE.w} seed={backdropSeed(track[0])} />
      <RouteArt track={track} w={TILE.w} h={TILE.h} pad={ab(16)} k={1.1} />
    </>
  ) : fetchable && detail === undefined ? null : (
    <LessonMedia lesson={lesson} size={TILE.w} />
  );
  // §4.1: zoom sulla miniatura piatta del percorso, che si allarga nella copertina
  // mappa della guida (iOS 18+); senza percorso la pagina arriva col push.
  const zoom = ZOOM && !!track;
  const tile = (
    <PressableScale
      onPress={zoom ? undefined : () => onAction({ kind: 'done', lesson })}
      accessibilityRole="button"
      accessibilityLabel={`${weekdayWord(lesson.startsAt)} ${d.getDate()}, ${line}`}
      style={c.card}
      testID={`home-done-${lesson.id}`}
    >
      {zoom ? (
        <Link.AppleZoom>
          <View collapsable={false} style={c.tile}>
            {art}
          </View>
        </Link.AppleZoom>
      ) : (
        <View style={c.tile}>{art}</View>
      )}
      <Text style={c.caption} numberOfLines={1}>
        {`${weekdayWord(lesson.startsAt).slice(0, 3)} ${d.getDate()} ${monthShort(lesson.startsAt)}`}
      </Text>
      <Text style={c.line} numberOfLines={1}>
        {line}
      </Text>
    </PressableScale>
  );
  if (!zoom) return tile;
  // Il Link naviga; prima il seed della pagina (senza spingerla).
  return (
    <Link href="/(tabs)/home/done-lesson" onPress={() => onAction({ kind: 'done', lesson, navigate: false })} asChild>
      {tile}
    </Link>
  );
});

/**
 * Guida fatta in riga (Home vuota, tavola `home2.png`): miniatura 64 col percorso (o foto/zona), «Gio 11 dic ·
 * 10:00 · 1 h», sotto l'istruttore. Come `DoneTile`: zoom sulla miniatura piatta del percorso (§4.1).
 */
const DoneRow = memo(function DoneRow({
  lesson,
  first,
  road,
  onAction,
}: {
  lesson: HomeLesson;
  first: boolean;
  road: PracticeHomeProps['road'];
  onAction: (a: HomeAction) => void;
}) {
  const completed = lessonStatus(lesson) === 'completed';
  const fetchable = road.visible && completed && !lesson.groupLessonId && !isAnyExam(lesson.type);
  const detail = useQuery({
    queryKey: roadForAppointmentKey(road.companyId, lesson.id),
    queryFn: () => fetchRoadForAppointment(lesson.id),
    enabled: fetchable,
    staleTime: 5 * 60_000,
  }).data;
  const track = detail && detail.track.length > 1 ? detail.track : null;
  const d = new Date(lesson.startsAt);
  const clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const title = `${weekdayWord(lesson.startsAt).slice(0, 3)} ${d.getDate()} ${monthShort(lesson.startsAt)} · ${clock} · ${durationWords(lessonMinutes(lesson))}`;
  const status = completed ? null : LESSON_STATUS_LINE[lessonStatus(lesson)]?.label ?? null;
  const who = lesson.groupLessonId ? 'Guida di gruppo' : lesson.instructor?.name?.trim() || null;
  const sub = [status, who].filter(Boolean).join(' · ');
  const art = track ? (
    <>
      <MiniMapBackdrop size={V2_THUMB.row} seed={backdropSeed(track[0])} />
      <RouteArt track={track} w={V2_THUMB.row} h={V2_THUMB.row} pad={ab(10)} k={1.1} />
    </>
  ) : fetchable && detail === undefined ? null : (
    <LessonMedia lesson={lesson} size={V2_THUMB.row} />
  );
  const zoom = ZOOM && !!track;
  const row = (
    <PressableScale
      onPress={zoom ? undefined : () => onAction({ kind: 'done', lesson })}
      accessibilityRole="button"
      accessibilityLabel={`${title}${sub ? `, ${sub}` : ''}`}
      style={[c.doneRow, !first && c.doneRowLine]}
      testID={`home-done-${lesson.id}`}
    >
      {zoom ? (
        <Link.AppleZoom>
          <View collapsable={false} style={c.rowThumb}>
            {art}
          </View>
        </Link.AppleZoom>
      ) : (
        <View style={c.rowThumb}>{art}</View>
      )}
      <View style={c.rowText}>
        <Text style={c.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={c.rowSub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={ab(16)} color={V2.ink2} />
    </PressableScale>
  );
  if (!zoom) return row;
  return (
    <Link href="/(tabs)/home/done-lesson" onPress={() => onAction({ kind: 'done', lesson, navigate: false })} asChild>
      {row}
    </Link>
  );
});

/** Una guida sola in programma: una riga a tutta larghezza, non una tessera isolata. */
export const LessonRow = memo(function LessonRow({
  lesson,
  next,
  onAction,
}: {
  lesson: HomeLesson;
  next: boolean;
  /** Senza: riga in sola lettura, niente tocco né chevron (REG-981, schermata di blocco). */
  onAction?: (a: HomeAction) => void;
}) {
  const who = lesson.groupLessonId ? 'Guida di gruppo' : lesson.instructor?.name?.trim().split(/\s+/)[0] ?? null;
  const label = `${longDay(lesson.startsAt)}, ${timeRange(lesson)}`;
  const body = (
    <>
      <View style={c.rowThumb}>
        <LessonMedia lesson={lesson} size={V2_THUMB.row} />
      </View>
      <View style={c.rowText}>
        <Text style={c.rowTitle} numberOfLines={1}>
          {next ? `${longDay(lesson.startsAt)}` : longDay(lesson.startsAt)}
        </Text>
        <Text style={c.rowSub} numberOfLines={1}>
          {[timeRange(lesson), who].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </>
  );
  if (!onAction) {
    return (
      <View style={c.row} accessible accessibilityLabel={label} testID={`home-upcoming-${lesson.id}`}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale
      onPress={() => onAction({ kind: 'lesson', lesson })}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={c.row}
      testID={`home-upcoming-${lesson.id}`}
    >
      {body}
      <Ionicons name="chevron-forward" size={ab(16)} color={V2.ink3} />
    </PressableScale>
  );
});

// ── Livello 2: card promo col bottone grigio ─────────────────────────────────

const PromoCard = memo(function PromoCard({ promo, onAction, wide }: { promo: HomePromo; onAction: (a: HomeAction) => void; wide: boolean }) {
  const action = promo.action;
  return (
    <PromoCardView
      title={promo.title}
      cta={promo.cta && action ? promo.cta : null}
      onPress={action ? () => onAction(action) : undefined}
      art={ART[promo.art]}
      wide={wide}
      testID={`home-promo-${promo.key}`}
    />
  );
});

/** La card suggerimento di Esplora, per qualunque Home: testo, bottone grigio, icona 3D. */
export const PromoCardView = memo(function PromoCardView({
  title,
  cta,
  onPress,
  art,
  wide,
  busy,
  testID,
}: {
  title: string;
  cta: string | null;
  onPress?: () => void;
  art: ImageSourcePropType;
  wide: boolean;
  busy?: boolean;
  testID: string;
}) {
  const { width } = useWindowDimensions();
  return (
    <View style={[p.card, wide && { width: width - V2_GUTTER * 2 }]} testID={testID}>
      {/* Card «Milano: prenota un posto…» di Esplora, misurata: colonna di testo larga 190
          con il bottone grigio sotto, icona in una colonna sua centrata sulla card intera. */}
      <View style={p.body}>
        <Text style={p.title} numberOfLines={3}>
          {title}
        </Text>
        {cta && onPress ? (
          <PressableScale onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={cta} style={p.btn} testID={`${testID}-cta`}>
            {busy ? <LoadingDots color={V2.ink} /> : <Text style={p.btnText}>{cta}</Text>}
          </PressableScale>
        ) : null}
      </View>
      <View style={p.artSlot}>
        <Image source={art} style={p.art} resizeMode="contain" accessibilityIgnoresInvertColors />
      </View>
    </View>
  );
});

// ── Caricamento: la stessa forma ─────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  pad: { paddingHorizontal: V2_GUTTER },
  band: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Esplora: #E1E0DE sotto l'ora, bianco ~170 pt più giù (campionato sulla cattura).
  bandFade: { experimental_backgroundImage: 'linear-gradient(180deg, #E4E3E1 0%, #EEEDEB 55%, #FFFFFF 100%)' },
  bandSolid: { backgroundColor: V2.bg, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: V2.line },
  barRowBare: { minHeight: ab(52), paddingHorizontal: ab(16), justifyContent: 'flex-end' },
  barRow: { paddingHorizontal: BAR_SIDE, flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: BAR_H },
  flex: { flex: 1 },
  capsule: {
    flex: 1,
    height: BAR_H,
    borderRadius: BAR_H / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Ombra e corpo separati (piano 005): l'ombra senza fondo sotto, il bianco sopra.
  capsuleShadow: { borderRadius: BAR_H / 2, ...V2_SHADOW.float },
  capsuleBody: { borderRadius: BAR_H / 2, backgroundColor: V2.bg },
  // Spenta (proposta 1, Tiziano 16/12/2026): filo grigio al posto dell'ombra, testo e «+» grigi.
  capsuleOff: { borderWidth: 1, borderColor: V2.line },
  capsuleTextOff: { color: V2.inkOff },
  capsuleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ab(9) },
  // Dentro il contenitore misurato la capsula non si allunga in verticale: solo in larghezza.
  capsuleInWrap: { flex: 0, alignSelf: 'stretch' },
  capsuleText: { fontFamily: V2_FONT.semibold, fontSize: ab(14), lineHeight: ab(18), color: V2.ink, letterSpacing: -0.1 },
  section: { marginTop: ab(31) },
  // Tavola `home2.png`: il volante a 12 sotto la capsula (il contenuto parte a 24), le ultime guide a 23 dalla riga.
  emptyMoment: { marginTop: -ab(12) },
  // Senza capsula il contenuto parte a 16 dall'ora: l'icona scende dove starebbe sotto la capsula.
  bareMoment: { marginTop: ab(40) },
  recentRows: { marginTop: ab(23), marginHorizontal: V2_GUTTER },
  rail: { paddingHorizontal: V2_GUTTER },
  promos: { marginTop: ab(27) },
  dossierBlock: { marginTop: ab(16) },
  // Spazio per l'ombra delle card dentro la lista (la cella taglierebbe l'alone).
  // L'alone di `V2_SHADOW.card` (0/6/24) scende ~30 sotto la card e sale ~18 sopra: la lista orizzontale taglia ai suoi
  // bordi, quindi lo spazio per l'ombra sta DENTRO la lista (design-system §1.5) e i margini negativi lo restituiscono
  // al layout: la card resta dov'era, l'ombra non è più tagliata.
  promoRail: { paddingHorizontal: V2_GUTTER, paddingTop: ab(28), paddingBottom: ab(40) },
  promoList: { marginTop: -ab(12), marginBottom: -ab(24) },
  note: { ...V2_TYPE.footnote, marginTop: ab(12), paddingHorizontal: V2_GUTTER + ab(4) },
  footer: { ...V2_TYPE.footnote, marginTop: ab(8) },
});

const h = StyleSheet.create({
  card: {
    marginHorizontal: V2_GUTTER,
    minHeight: ab(116),
    borderRadius: V2_RADIUS_HERO,
    backgroundColor: V2.bg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: ab(20),
    paddingRight: ab(16),
    paddingVertical: ab(18),
    ...V2_SHADOW.card,
  },
  text: { flex: 1, minWidth: 0, paddingRight: ab(10) },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: ab(5) },
  label: { fontFamily: V2_FONT.regular, fontSize: ab(12), lineHeight: ab(16), color: V2.ink2, flexShrink: 1 },
  title: { fontFamily: V2_FONT.semibold, fontSize: ab(17), lineHeight: ab(20), color: V2.ink, letterSpacing: -0.3, marginTop: ab(6) },
  subRow: { flexDirection: 'row', alignItems: 'center', marginTop: ab(6) },
  sub: { ...V2_TYPE.footnote, flexShrink: 1 },
  chev: { marginLeft: 2, marginTop: 1 },
  stack: { width: ab(86), height: ab(82) },
  photo: {
    position: 'absolute',
    width: ab(69),
    height: ab(70),
    borderRadius: ab(14),
    backgroundColor: '#FFFFFF',
    padding: ab(3),
    ...V2_SHADOW.thumb,
  },
  photoBack: { left: 0, top: ab(5), transform: [{ rotate: '-7deg' }] },
  photoFront: { right: 0, top: ab(4) },
  photoIn: { flex: 1, borderRadius: ab(11), backgroundColor: '#F4F3F1', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoInBack: { backgroundColor: '#ECEBE8' },
  artBare: { width: ab(82), height: ab(82), alignSelf: 'flex-end' },
});

const c = StyleSheet.create({
  card: { width: TILE.w },
  tile: { width: TILE.w, height: TILE.h, borderRadius: V2_RADIUS, backgroundColor: MINI_MAP.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Il punto di partenza: lime con l'anello bianco (il lime tocca solo il bianco).
  pin: { width: ab(14), height: ab(14), borderRadius: ab(7), backgroundColor: V2.brand, borderWidth: ab(3), borderColor: '#FFFFFF', ...V2_SHADOW.thumb },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), marginHorizontal: V2_GUTTER },
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: ab(8) },
  recentTitle: { ...V2_TYPE.sectionTitle, lineHeight: ab(22) },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(12) },
  doneRowLine: { borderTopWidth: 0.5, borderTopColor: V2.line },
  rowThumb: { width: V2_THUMB.row, height: V2_THUMB.row, borderRadius: ab(12), overflow: 'hidden', backgroundColor: MINI_MAP.bg, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { ...V2_TYPE.body, lineHeight: 20 },
  rowSub: { ...V2_TYPE.meta, marginTop: 2 },
  caption: { ...V2_TYPE.caption, marginTop: ab(11), paddingHorizontal: ab(4) },
  line: { ...V2_TYPE.footnote, paddingHorizontal: ab(4) },
});

const p = StyleSheet.create({
  card: {
    width: PROMO_W,
    minHeight: PROMO_H,
    borderRadius: V2_RADIUS_HERO,
    backgroundColor: V2.bg,
    paddingLeft: ab(20),
    paddingRight: ab(10),
    paddingTop: ab(16),
    paddingBottom: ab(13),
    flexDirection: 'row',
    alignItems: 'center',
    ...V2_SHADOW.card,
  },
  body: { flex: 1, maxWidth: ab(190), justifyContent: 'center' },
  title: { fontFamily: V2_FONT.medium, fontSize: ab(15), lineHeight: ab(18), color: V2.ink, letterSpacing: -0.2 },
  // Piano 016 fase 7: l'illustrazione protagonista come nelle card di Esplora (~90 pt), non un francobollo da 56.
  artSlot: { width: ab(96), marginLeft: 'auto', alignItems: 'center', justifyContent: 'center' },
  art: { width: ab(90), height: ab(90) },
  btn: {
    alignSelf: 'flex-start',
    height: ab(27),
    borderRadius: ab(14),
    paddingHorizontal: ab(12),
    marginLeft: -ab(4),
    marginTop: ab(10),
    backgroundColor: V2.fill,
    justifyContent: 'center',
  },
  btnText: { fontFamily: V2_FONT.medium, fontSize: ab(14), lineHeight: ab(17), color: V2.ink },
});

/** Gli stili della cornice, per le altre Home (sezioni, note, binari dei caroselli). */
export { s as homeStyles };
