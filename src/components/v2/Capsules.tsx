import React, { startTransition, useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolateColor,
  makeMutable,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import * as Haptics from '../../utils/haptics';
import { V2, V2_GUTTER } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { UserPhotoCircle } from '../UserPhotoCircle';
import { initialsOf } from '../../road/format';

/**
 * Pill di FILTRO in cima a una pagina (v2): «Prendi · Cedi» (Passaguida),
 * «Fatte · In programma» (Guide), «I miei · Tutti» (Allievi), «La mia · Tutti»
 * (Agenda). Le misure sono quelle delle «Today · Upcoming» della schermata Oggi
 * di Airbnb Host: alte 40, distanza 12, quella scelta #383838 con l'ombra (mai
 * lime), le altre grigio chiaro.
 *
 * Sono filtri, NON tab (Tiziano 15/12/2026): niente cursore che scorre e niente
 * trascinamento, solo il tocco.
 *
 * Fluidità (Tiziano 16/12/2026, «per niente fluido» → cambio di approccio): il
 * tocco è un gesto sul thread della UI (`Gesture.Tap`), che avvia da sé la
 * dissolvenza (180 ms) di UN valore condiviso, `FilterMotion.t` (da quale pill a
 * quale si va: `from`/`to`). Da quel valore discendono il colore delle pill e
 * l'opacità dei contenuti (`FilterPager`, Allievi): il JS non serve per partire e
 * nessun ridisegno di React cade durante la corsa (su iOS Reanimated 4 manda gli
 * stili animati attraverso l'albero delle viste: un commit a metà ferma i
 * fotogrammi). Lo stato React (`onChange`) arriva a dissolvenza finita
 * (`commit="end"`); l'Agenda, che il contenuto lo cambia da sé, lo riceve
 * subito come aggiornamento non urgente (`commit="start"`, il default).
 *
 * `dot`: il puntino lime «c'è qualcosa di nuovo», solo sulla pill NON scelta.
 */
export const FILTER_FADE = { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;

/** Un volto sopra una scheda (`look="tabs"`): foto, altrimenti le iniziali. */
export type FilterFace = { key: string; userId: string | null; name: string };

export type FilterOption<T extends string> = {
  value: T;
  label: string;
  dot?: boolean;
  /** `look="tabs"`: i volti sopra la parola (uno = grande 34, più = piccoli 26 sovrapposti, al massimo 3). */
  faces?: FilterFace[];
};

/** Il cambio di pill: da `from` a `to` (indici), `t` da 0 a 1. A riposo `from === to` e `t = 1`. */
export type FilterMotion = { from: SharedValue<number>; to: SharedValue<number>; t: SharedValue<number> };

export function useFilterMotion(index: number): FilterMotion {
  // Creato una volta: l'indice iniziale vale solo al primo disegno.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({ from: makeMutable(index), to: makeMutable(index), t: makeMutable(1) }), []);
}

/** Quanto è accesa la pill `i` (0–1). */
export function filterLit(m: FilterMotion, i: number) {
  'worklet';
  if (m.to.value === i) return m.t.value;
  if (m.from.value === i) return 1 - m.t.value;
  return 0;
}

/**
 * Opacità del contenuto `i`, con i contenuti in ordine fisso (l'indice più alto sta sopra, fondo
 * pieno): durante il cambio quello sotto resta pieno e quello sopra entra o esce in dissolvenza.
 * Così non c'è mai un fotogramma vuoto e niente `zIndex` animato.
 */
export function filterLayer(m: FilterMotion, i: number) {
  'worklet';
  const a = m.from.value;
  const b = m.to.value;
  if (a === b) return i === b ? 1 : 0;
  if (i === Math.min(a, b)) return 1;
  if (i === Math.max(a, b)) return i === b ? m.t.value : 1 - m.t.value;
  return 0;
}

/** Avvia il cambio verso `i` (thread della UI o JS). false = era già lì. */
function startFilter(m: FilterMotion, i: number, onDone: ((i: number) => void) | null) {
  'worklet';
  const cur = m.to.value;
  if (cur === i) return false;
  if (m.from.value === i) {
    // Ripensamento a metà corsa: si torna indietro da dove si è, senza salti.
    m.from.value = cur;
    m.to.value = i;
    m.t.value = 1 - m.t.value;
  } else {
    m.from.value = m.t.value >= 0.5 ? cur : m.from.value;
    m.to.value = i;
    m.t.value = 0;
  }
  m.t.value = withTiming(1, FILTER_FADE, (done) => {
    if (!done) return;
    m.from.value = i;
    if (onDone) runOnJS(onDone)(i);
  });
  return true;
}

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  onPick,
  onPickUI,
  motion,
  commit = 'start',
  testID,
  align = 'center',
  look = 'pills',
  off = 'fill',
}: {
  /**
   * Pill NON scelta: `fill` grigia (default), `outline` bianca a contorno come «Non letti» di Airbnb Messaggi
   * (Allievi proposta 2, Tiziano 18/12/2026). PROVVISORIO: aspetto e animazione si finalizzano sui riferimenti
   * Airbnb (screenshot + video) che manda Tiziano.
   */
  off?: 'fill' | 'outline';
  /**
   * `tabs` (piano 018 fase 6, anteprima fase3b A scelta da Tiziano il 17/12/2026): schede alla Airbnb
   * («Alloggi · Esperienze · Servizi»): volti sopra, parola 12 sotto, lineetta nera sotto quella scelta.
   * Stesso tocco e stessa dissolvenza delle pill.
   */
  look?: 'pills' | 'tabs';
  options: Array<FilterOption<T>>;
  value: T;
  onChange: (v: T) => void;
  /** JS, subito dopo il tocco (la dissolvenza è già partita). */
  onPick?: (v: T) => void;
  /** Worklet sul thread della UI, nello stesso fotogramma del tocco (es. la barra in alto che segue la lista nuova). */
  onPickUI?: (i: number) => void;
  /** Il cambio condiviso con i contenuti; senza, le pill ne hanno uno loro. */
  motion?: FilterMotion;
  /** Quando arriva `onChange`: `end` a dissolvenza finita (contenuti guidati da `motion`), `start` subito. */
  commit?: 'start' | 'end';
  testID?: string;
  /**
   * `left`: sotto un titolo grande allineato a sinistra, col margine della pagina. `inline`: dentro una riga
   * che ha già il suo margine (es. Allievi: «I miei» «Tutti» + la tendina della fase).
   */
  align?: 'center' | 'left' | 'inline';
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const own = useFilterMotion(index);
  const m = motion ?? own;

  const commitAt = useCallback(
    (i: number) => {
      const o = options[i];
      if (o) startTransition(() => onChange(o.value));
    },
    [onChange, options],
  );
  const picked = useCallback(
    (i: number) => {
      const o = options[i];
      if (!o) return;
      Haptics.selectionAsync().catch(() => undefined);
      onPick?.(o.value);
      if (commit === 'start') startTransition(() => onChange(o.value));
    },
    [commit, onChange, onPick, options],
  );
  const onDone = commit === 'end' ? commitAt : null;

  // Cambio arrivato da fuori (link con `?view=`, ritorno da un'altra schermata): stessa dissolvenza.
  useEffect(() => {
    if (m.to.value !== index) startFilter(m, index, null);
  }, [index, m]);

  if (look === 'tabs') {
    return (
      <View style={t.row} accessibilityRole="tablist" testID={testID}>
        {options.map((o, i) => (
          <FaceTab
            key={o.value}
            index={i}
            label={o.label}
            faces={o.faces ?? []}
            on={o.value === value}
            motion={m}
            onDone={onDone}
            onPickUI={onPickUI}
            onPicked={picked}
            testID={testID ? `${testID}-${o.value}` : undefined}
          />
        ))}
      </View>
    );
  }

  return (
    <View
      style={[s.row, align === 'left' && s.rowLeft, align === 'inline' && s.rowInline]}
      accessibilityRole="tablist"
      testID={testID}
    >
      {options.map((o, i) => (
        <Pill
          key={o.value}
          index={i}
          label={o.label}
          outline={off === 'outline'}
          on={o.value === value}
          motion={m}
          dot={!!o.dot && o.value !== value}
          onDone={onDone}
          onPickUI={onPickUI}
          onPicked={picked}
          testID={testID ? `${testID}-${o.value}` : undefined}
        />
      ))}
    </View>
  );
}

/**
 * Pill-INTERRUTTORE (piano 018, Allievi variante A «come Messaggi di Airbnb», Tiziano 18/12/2026): «I miei» accesa
 * = solo i propri, spenta = tutta la scuola. Stessa pill, stesso tocco sul thread della UI e stessa dissolvenza di
 * `FilterPills`, con `motion` condiviso: accesa = indice 0, spenta = indice 1 (i contenuti in `FilterPager` restano
 * «I miei» = 0, «Tutti» = 1).
 */
export function FilterToggle({
  label,
  on,
  onChange,
  onPick,
  onPickUI,
  motion,
  commit = 'start',
  testID,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  onPick?: (on: boolean) => void;
  onPickUI?: (i: number) => void;
  motion?: FilterMotion;
  commit?: 'start' | 'end';
  testID?: string;
}) {
  const own = useFilterMotion(on ? 0 : 1);
  const m = motion ?? own;
  const commitAt = useCallback((i: number) => startTransition(() => onChange(i === 0)), [onChange]);
  const picked = useCallback(
    (i: number) => {
      Haptics.selectionAsync().catch(() => undefined);
      onPick?.(i === 0);
      if (commit === 'start') startTransition(() => onChange(i === 0));
    },
    [commit, onChange, onPick],
  );
  const onDone = commit === 'end' ? commitAt : null;
  const index = on ? 0 : 1;
  useEffect(() => {
    if (m.to.value !== index) startFilter(m, index, null);
  }, [index, m]);

  const tap = useMemo(
    () =>
      Gesture.Tap().onEnd((_e, ok) => {
        if (!ok) return;
        const next = m.to.value === 0 ? 1 : 0;
        if (!startFilter(m, next, onDone)) return;
        if (onPickUI) onPickUI(next);
        runOnJS(picked)(next);
      }),
    [m, onDone, onPickUI, picked],
  );
  const onA11yTap = useCallback(() => {
    const next = m.to.value === 0 ? 1 : 0;
    if (startFilter(m, next, onDone)) picked(next);
  }, [m, onDone, picked]);
  const dark = useAnimatedStyle(() => ({ opacity: filterLit(m, 0) }));
  const tx = useAnimatedStyle(() => ({ color: interpolateColor(filterLit(m, 0), [0, 1], [V2.ink, '#FFFFFF']) }));
  return (
    <GestureDetector gesture={tap}>
      <View
        style={s.cap}
        accessible
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        accessibilityLabel={label}
        onAccessibilityTap={onA11yTap}
        testID={testID}
        hitSlop={4}
        collapsable={false}
      >
        <Animated.View pointerEvents="none" style={[s.dark, dark]} />
        <Animated.Text style={[s.tx, tx]}>{label}</Animated.Text>
      </View>
    </GestureDetector>
  );
}

/** Misure della pill, per chi ne disegna una uguale fuori di qui (`FilterMenuPill`). */
export const FILTER_PILL = {
  height: 40,
  paddingHorizontal: 20,
  radius: 20,
  on: '#383838',
  shadow: [{ offsetX: 0, offsetY: 2, blurRadius: 6, spreadDistance: 0, color: 'rgba(0,0,0,0.18)' }],
} as const;

/** I nomi di prima: Passaguida, Guide e Agenda le chiamavano così. */
export const Capsules = FilterPills;
export const ScopeCapsules = FilterPills;

function Pill({
  index,
  label,
  outline,
  on,
  motion,
  dot,
  onDone,
  onPickUI,
  onPicked,
  testID,
}: {
  index: number;
  label: string;
  outline: boolean;
  on: boolean;
  motion: FilterMotion;
  dot: boolean;
  onDone: ((i: number) => void) | null;
  onPickUI?: (i: number) => void;
  onPicked: (i: number) => void;
  testID?: string;
}) {
  // Il tocco parte sul thread della UI: dissolvenza avviata nello stesso fotogramma, il JS dopo.
  const tap = useMemo(
    () =>
      Gesture.Tap().onEnd((_e, ok) => {
        if (!ok) return;
        if (!startFilter(motion, index, onDone)) return;
        if (onPickUI) onPickUI(index);
        runOnJS(onPicked)(index);
      }),
    [index, motion, onDone, onPickUI, onPicked],
  );
  // VoiceOver non passa dal gesto: stesso cambio da JS.
  const onA11yTap = useCallback(() => {
    if (startFilter(motion, index, onDone)) onPicked(index);
  }, [index, motion, onDone, onPicked]);
  const dark = useAnimatedStyle(() => ({ opacity: filterLit(motion, index) }));
  const tx = useAnimatedStyle(() => ({ color: interpolateColor(filterLit(motion, index), [0, 1], [V2.ink, '#FFFFFF']) }));
  return (
    <GestureDetector gesture={tap}>
      <View
        style={outline ? s.capOutline : s.cap}
        accessible
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={dot ? `${label}, novità` : label}
        onAccessibilityTap={onA11yTap}
        testID={testID}
        hitSlop={4}
        collapsable={false}
      >
        {/* A contorno lo strato scuro copre anche il filo (sporge di 1). */}
        <Animated.View pointerEvents="none" style={[s.dark, outline && s.darkOverEdge, dark]} />
        <Animated.Text style={[s.tx, tx]}>{label}</Animated.Text>
        {dot ? <NewDot style={s.dot} /> : null}
      </View>
    </GestureDetector>
  );
}

/** Una scheda coi volti (`look="tabs"`): la parola scelta scura 600, le altre grigie 500 coi volti velati. */
function FaceTab({
  index,
  label,
  faces,
  on,
  motion,
  onDone,
  onPickUI,
  onPicked,
  testID,
}: {
  index: number;
  label: string;
  faces: FilterFace[];
  on: boolean;
  motion: FilterMotion;
  onDone: ((i: number) => void) | null;
  onPickUI?: (i: number) => void;
  onPicked: (i: number) => void;
  testID?: string;
}) {
  const tap = useMemo(
    () =>
      Gesture.Tap().onEnd((_e, ok) => {
        if (!ok) return;
        if (!startFilter(motion, index, onDone)) return;
        if (onPickUI) onPickUI(index);
        runOnJS(onPicked)(index);
      }),
    [index, motion, onDone, onPickUI, onPicked],
  );
  const onA11yTap = useCallback(() => {
    if (startFilter(motion, index, onDone)) onPicked(index);
  }, [index, motion, onDone, onPicked]);
  // Parola: due strati (grigia 500 sotto, scura 600 sopra) che si scambiano in dissolvenza: il peso non si anima.
  const litStyle = useAnimatedStyle(() => ({ opacity: filterLit(motion, index) }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: 1 - filterLit(motion, index) }));
  const faceStyle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * filterLit(motion, index) }));
  const many = faces.length > 1;
  const shown = faces.slice(0, 3);
  const size = many ? 26 : 34;
  return (
    <GestureDetector gesture={tap}>
      <View
        style={t.tab}
        accessible
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={label}
        onAccessibilityTap={onA11yTap}
        testID={testID}
        hitSlop={6}
        collapsable={false}
      >
        <Animated.View style={[t.faces, faceStyle]}>
          {shown.map((f, i) => (
            <View
              key={f.key}
              style={[
                t.ring,
                { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, marginLeft: i === 0 ? 0 : -4 - 4, zIndex: shown.length - i },
              ]}
            >
              <UserPhotoCircle userId={f.userId} size={size}>
                <View style={[t.face, { width: size, height: size, borderRadius: size / 2 }]}>
                  <Text style={[t.initials, { fontSize: many ? 9 : 12 }]} numberOfLines={1}>{initialsOf(f.name)}</Text>
                </View>
              </UserPhotoCircle>
            </View>
          ))}
        </Animated.View>
        <View>
          <Animated.Text style={[t.label, dimStyle]}>{label}</Animated.Text>
          <Animated.Text style={[t.label, t.labelOn, t.over, litStyle]}>{label}</Animated.Text>
        </View>
        <Animated.View pointerEvents="none" style={[t.underline, litStyle]} />
      </View>
    </GestureDetector>
  );
}

const t = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 44 },
  tab: { width: 84, alignItems: 'center', gap: 5, paddingBottom: 9 },
  faces: { height: 38, flexDirection: 'row', alignItems: 'center' },
  ring: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  face: { backgroundColor: '#EFEFEF', alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: V2_FONT.semibold, color: V2.ink, letterSpacing: -0.2 },
  label: { fontFamily: V2_FONT.medium, fontSize: 12, lineHeight: 15, color: '#6A6A6A', textAlign: 'center' },
  labelOn: { fontFamily: V2_FONT.semibold, color: V2.ink },
  over: { ...StyleSheet.absoluteFillObject },
  underline: { position: 'absolute', bottom: 0, left: 6, right: 6, height: 2, borderRadius: 1, backgroundColor: V2.ink },
});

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
  rowInline: { justifyContent: 'flex-start', gap: 8 },
  cap: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: V2.fill,
  },
  // Non scelta a contorno (anteprima proposta 2: bianca, filo #DDDDDD). Provvisoria fino ai riferimenti Airbnb.
  capOutline: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDDDDD',
  },
  // Lo strato della pill scelta: stessa misura della pill, entra ed esce solo in opacità (ombra compresa).
  dark: { ...StyleSheet.absoluteFillObject, borderRadius: 20, backgroundColor: '#383838', boxShadow: SHADOW },
  darkOverEdge: { top: -1, left: -1, right: -1, bottom: -1 },
  tx: { fontFamily: V2_FONT.medium, fontSize: 15, lineHeight: 20, color: V2.ink },
  dot: { position: 'absolute', top: 4, right: 6 },
});

const d = StyleSheet.create({
  ring: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: V2.brand, borderWidth: 1.5, borderColor: V2.brandEdge },
});
