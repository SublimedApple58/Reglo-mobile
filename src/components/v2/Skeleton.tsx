import React, { useEffect, useRef } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { V2, V2_ARROW_BUTTON, V2_CARD_PAD, V2_CTA_HEIGHT, V2_CTA_RADIUS, V2_GUTTER, V2_RADIUS, V2_RADIUS_HERO, V2_RADIUS_SMALL, V2_BUTTON_SMALL, V2_THUMB, ab } from '../../theme/v2';
import { HERO_FACE, HERO_WHO_W } from './ProfileHeroCard';
import { PageGutterCtx } from './List';

/**
 * Skeleton v2 con la FORMA VERA del contenuto: blocchi `Bone` grigi tenui dentro
 * un `SkeletonPulse` che respira lentamente in opacità (nessuno spinner, nessun
 * luccichio che corre). All'arrivo dei dati: dissolvenza di 200 ms.
 */
export function SkeletonPulse({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(1);
  useEffect(() => {
    const t = { duration: 700, reduceMotion: ReduceMotion.Never };
    o.value = withRepeat(withSequence(withTiming(0.55, t), withTiming(1, t)), -1, false, undefined, ReduceMotion.Never);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

export function Bone({ w, h, r = 8, style }: { w: number | `${number}%`; h: number | `${number}%`; r?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: V2.fill }, style]} />;
}

/*
 * Forme pronte per `CascadeItem bones={…}` (piano 013, principio di Tiziano 16/12/2026): ricalcano le misure dei
 * componenti veri, così gli ossi cadono alle stesse quote del contenuto e la dissolvenza non sposta niente.
 * Il respiro e la dissolvenza li dà la `Cascade` (una sola per schermata): qui solo forme ferme.
 */

/** Una riga di testo: alta quanto la riga vera (`line`), l'osso al centro alto `h`. */
export function SkText({ w, line, h, style }: { w: number | `${number}%`; line: number; h: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: line, justifyContent: 'center' }, style]}>
      <Bone w={w} h={h} r={Math.min(6, h / 2)} />
    </View>
  );
}

/** Titolo di sezione 18/24 (`V2_TYPE.sectionTitle`). */
export function SkSectionTitle({ w = 232, style }: { w?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  return <SkText w={w} line={24} h={16} style={style} />;
}

/** Volti tondi col nome sotto (striscia «Guidano con te»): volto `size`, 14 sopra, nome a 8 (riga 19). */
export function SkFaces({ n, size = 58, gap = 16 }: { n: number; size?: number; gap?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap, paddingTop: 14, paddingBottom: 4 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: Math.max(64, size), alignItems: 'center' }}>
          <Bone w={size} h={size} r={size / 2} />
          <Bone w={40} h={11} r={5} style={{ marginTop: 12 }} />
        </View>
      ))}
    </View>
  );
}

const ROW_WIDTHS = ['48%', '56%', '40%', '52%', '44%', '58%'] as const;

/**
 * Riga di lista alta 76 con davanti un volto tondo (`avatar`, 48) o un riquadro (`thumb`, 64 raggio 12, come
 * `RowCard`) e due righe di testo. `i` sceglie la larghezza del nome (varia un po' fra le righe).
 */
export function SkRow({ i = 0, avatar = 48, thumb, lines = 2 }: { i?: number; avatar?: number; thumb?: number; lines?: 1 | 2 }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76 }}>
      {thumb ? <Bone w={thumb} h={thumb} r={12} /> : avatar ? <Bone w={avatar} h={avatar} r={avatar / 2} /> : null}
      <View style={{ flex: 1, gap: 8 }}>
        <Bone w={ROW_WIDTHS[i % ROW_WIDTHS.length]} h={15} r={6} />
        {lines === 2 ? <Bone w="62%" h={12} r={6} /> : null}
      </View>
    </View>
  );
}

/** `n` righe `SkRow` una sotto l'altra (lista che non c'è ancora). */
export function SkRows({ n = 6, avatar, thumb, lines }: { n?: number; avatar?: number; thumb?: number; lines?: 1 | 2 }) {
  return (
    <View>
      {Array.from({ length: n }, (_, i) => (
        <SkRow key={i} i={i} avatar={avatar} thumb={thumb} lines={lines} />
      ))}
    </View>
  );
}

/**
 * Una card intera (in evidenza, mappa, copertina): un osso solo alto `h`. `top`: il margine che la card vera ha
 * sopra di sé dentro il blocco (sopra il contenuto l'osso occupa il resto dell'altezza).
 */
export function SkCard({ h, r = 20, top, style }: { h: number | `${number}%`; r?: number; top?: number; style?: StyleProp<ViewStyle> }) {
  if (top) {
    return (
      <View style={[{ paddingTop: top }, typeof h === 'number' ? null : { flexGrow: 1 }, style]}>
        <View style={[{ borderRadius: r, backgroundColor: V2.fill }, typeof h === 'number' ? { height: h } : { flexGrow: 1 }]} />
      </View>
    );
  }
  return <Bone w="100%" h={h} r={r} style={style} />;
}

/*
 * Forme della fase 2 (piano 013): ognuna ricalca un componente vero con le sue misure (padding, altezze di riga,
 * miniature), così sopra il contenuto in cache gli ossi cadono alle stesse quote. Le righe crescono
 * (`flexGrow`) quando stanno sopra una riga vera più alta: restano centrate come il contenuto.
 */

/** Cornice di una card bianca (hero, card di Road): il bordo tenue al posto dell'ombra, stesso raggio. */
const frame = (r: number) => ({ borderRadius: r, borderWidth: 1, borderColor: V2.line }) as const;

/** `ProfileHeroCard`: volto, nome e autoscuola nella colonna di sinistra, `stats` numeri a destra. */
export function SkHero({ stats = 2, style }: { stats?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', flexGrow: 1 }, frame(V2_RADIUS_HERO), style]}>
      <View style={[{ alignItems: 'center', paddingVertical: ab(34) }, stats ? { width: HERO_WHO_W } : { flex: 1 }]}>
        <Bone w={HERO_FACE} h={HERO_FACE} r={HERO_FACE / 2} />
        <SkText w={96} line={30} h={20} style={{ marginTop: ab(10) }} />
        <SkText w={120} line={ab(16)} h={10} style={{ marginTop: ab(1) }} />
      </View>
      {stats ? (
        <View style={{ flex: 1, paddingRight: ab(24) }}>
          {Array.from({ length: stats }, (_, i) => (
            <View key={i} style={[{ paddingTop: ab(10), paddingBottom: ab(11) }, i > 0 && { borderTopWidth: 1, borderTopColor: V2.line }]}>
              <SkText w={56} line={24} h={18} />
              <SkText w={i ? 40 : 84} line={16} h={10} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const LIST_WIDTHS = ['34%', '46%', '28%', '40%', '52%', '30%'] as const;

/**
 * `ListSection` + `ListRow` (righe del Profilo): titolo 18/24, righe alte 72 (20 sopra e sotto) con l'icona 24 a
 * sinistra e il filo fra l'una e l'altra. `rows`: per ogni riga 1 = solo la voce, 2 = voce + riga grigia sotto.
 * `first` e `flush` come la sezione vera.
 */
export function SkListSection({
  rows,
  title = true,
  first,
  flush,
  icon = true,
  top,
}: {
  rows: Array<1 | 2>;
  title?: boolean;
  first?: boolean;
  flush?: boolean;
  /** Righe senza l'icona a sinistra (es. «I tuoi dati»). */
  icon?: boolean;
  /** Margine sopra al posto di quello della sezione (es. lo `style` della prima sezione di una pagina). */
  top?: number;
}) {
  // Dentro una `PushPage` il margine laterale lo dà la pagina, come per la `ListSection` vera.
  const padded = React.useContext(PageGutterCtx);
  return (
    <View style={{ paddingHorizontal: flush || padded ? 0 : V2_GUTTER, marginTop: top ?? (first ? 0 : ab(40)), flexGrow: 1 }}>
      {title ? <SkText w={120} line={24} h={16} style={{ marginBottom: 4 }} /> : null}
      {rows.map((n, i) => (
        <View key={i}>
          {i > 0 ? <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line }} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: ab(72), paddingVertical: ab(20), gap: ab(13) }}>
            {icon ? <Bone w={24} h={24} r={7} /> : null}
            <View style={{ flex: 1 }}>
              <SkText w={LIST_WIDTHS[i % LIST_WIDTHS.length]} line={24} h={14} />
              {n === 2 ? <SkText w="30%" line={18} h={10} style={{ marginTop: 2 }} /> : null}
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * `ThumbRow` di Road: miniatura 64 raggio 12 (o 48 raggio 10, `small`), titolo 16/20 e grigio 14/18 sotto.
 * `round`: volto 48 al posto della miniatura (`PersonRowV2`). `pad`, `subLine`, `subGap`: le misure di altre
 * righe con la miniatura (Veicoli: 12, 19, 4).
 */
export function SkThumbRow({ i = 0, small, round, lines = 2, pad = ab(10), subLine = 18, subGap = 3 }: { i?: number; small?: boolean; round?: boolean; lines?: 1 | 2; pad?: number; subLine?: number; subGap?: number }) {
  const t = small ? ab(48) : ab(64);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: pad, minHeight: 44, flexGrow: 1 }}>
      <Bone w={t} h={t} r={round ? t / 2 : small ? 10 : 12} />
      <View style={{ flex: 1 }}>
        <SkText w={ROW_WIDTHS[i % ROW_WIDTHS.length]} line={20} h={14} />
        {lines === 2 ? <SkText w="68%" line={subLine} h={10} style={{ marginTop: subGap }} /> : null}
      </View>
    </View>
  );
}

/** `n` righe `SkThumbRow` (lista con la miniatura che non c'è ancora). */
export function SkThumbRows({ n = 3, ...row }: { n?: number; small?: boolean; round?: boolean; lines?: 1 | 2; pad?: number; subLine?: number; subGap?: number }) {
  return (
    <View>
      {Array.from({ length: n }, (_, i) => (
        <SkThumbRow key={i} i={i} {...row} />
      ))}
    </View>
  );
}

/** Titolo di sezione + `n` righe `SkThumbRow` (sezioni della tab Road, `marginTop` della sezione vera, `titleGap` sotto il titolo); `button`: il bottone 48 sotto. */
export function SkThumbSection({ n, small, top = ab(24), titleGap = ab(4), button }: { n: number; small?: boolean; top?: number; titleGap?: number; button?: boolean }) {
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      <SkText w={150} line={24} h={16} style={{ marginBottom: titleGap }} />
      {Array.from({ length: n }, (_, i) => (
        <SkThumbRow key={i} i={i} small={small} />
      ))}
      {button ? <Bone w="100%" h={V2_CTA_HEIGHT} r={8} style={{ marginTop: ab(12) }} /> : null}
    </View>
  );
}

/**
 * Card protagonista della tab Road (`TodayCard`): cornice raggio 16, padding 12, miniatura 64 raggio 10, titolo
 * 18/22 e grigio 14/18, la CTA 48 dentro. `cta2`: il bottone 48 sotto la card («Avvia un'altra guida», «Riprova»).
 */
export function SkActionCard({ top = ab(16), cta2 }: { top?: number; cta2?: boolean }) {
  return (
    <View style={{ marginTop: top }}>
      <View style={[{ padding: ab(12) }, frame(16)]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: ab(14) }}>
          <Bone w={ab(64)} h={ab(64)} r={10} />
          <View style={{ flex: 1 }}>
            <SkText w="58%" line={ab(22)} h={16} />
            <SkText w="74%" line={ab(18)} h={10} style={{ marginTop: 2 }} />
          </View>
        </View>
        <Bone w="100%" h={V2_CTA_HEIGHT} r={8} style={{ marginTop: ab(12) }} />
      </View>
      {cta2 ? <Bone w="100%" h={V2_CTA_HEIGHT} r={8} style={{ marginTop: ab(12) }} /> : null}
    </View>
  );
}

/** Riga delle Notifiche: volto 48 (se c'è una persona), titolo 16/20, dettaglio 14/18, ora a destra. */
export function SkNoticeRow({ i = 0, face, lines = 1 }: { i?: number; face?: boolean; lines?: 0 | 1 | 2 }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(12), minHeight: ab(72), flexGrow: 1 }}>
      {face ? <Bone w={ab(48)} h={ab(48)} r={ab(24)} /> : null}
      <View style={{ flex: 1 }}>
        <SkText w={ROW_WIDTHS[i % ROW_WIDTHS.length]} line={20} h={14} />
        {lines ? <SkText w="80%" line={ab(18)} h={10} style={{ marginTop: 3 }} /> : null}
        {lines === 2 ? <SkText w="55%" line={ab(18)} h={10} /> : null}
      </View>
      <SkText w={34} line={18} h={10} style={{ alignSelf: 'flex-start', marginTop: 2 }} />
    </View>
  );
}

/**
 * Titolo di sezione + lista in una card (`ClayList` delle schermate non ancora migrate, es. Oggi del titolare):
 * `n` righe col volto `avatar`. Sopra la lista vera le righe si dividono l'altezza (`flex`), così stanno alle
 * quote delle righe vere; al loro posto ognuna è alta `avatar + 24`.
 */
export function SkListCard({ n, avatar = 44, r = 24, titleLine = 26 }: { n: number; avatar?: number; r?: number; titleLine?: number }) {
  return (
    <View style={{ flexGrow: 1 }}>
      <SkText w={110} line={titleLine} h={16} style={{ marginBottom: 10 }} />
      <View style={[{ flexGrow: 1, paddingVertical: 4 }, frame(r)]}>
        {Array.from({ length: n }, (_, i) => (
          <View key={i} style={{ flex: 1, minHeight: avatar + 24, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18 }}>
            <Bone w={avatar} h={avatar} r={avatar / 2} />
            <View style={{ flex: 1, gap: 8 }}>
              <Bone w={ROW_WIDTHS[i % ROW_WIDTHS.length]} h={14} r={6} />
              <Bone w="62%" h={10} r={5} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/*
 * Forme della fase 3 (piano 013): dettaglio allievo, i suoi fogli, le sottosezioni di Tu.
 */

const DETAIL_WIDTHS = ['38%', '30%', '46%', '34%', '42%', '26%'] as const;

/**
 * `ListSection detail` (righe di dettaglio, niente fili) e le righe guida (`LessonHistoryRow`): 16 sopra e sotto,
 * voce 16/20 e grigia 16/20 a 3,5 sotto; `icon` = l'icona 24 in alto a sinistra a 16 dal testo. `title`: il
 * titolo di sezione 18/24 (4 sotto); `top` = il margine della sezione vera. `lines` 1 = solo la voce.
 * `toggle`: l'interruttore 48×32 a destra (riga «Orario da definire»). `pad`, `subGap`, `subLine`: le misure di righe simili (Luoghi: 14 e 4; voci del Pagellino: 14,5, 4 e 19).
 */
export function SkDetailRows({ n, icon = true, title, top = 0, lines = 2, pad = ab(16), subGap = ab(3.5), subLine = 20, toggle }: { n: number; icon?: boolean; title?: boolean; top?: number; lines?: 1 | 2; pad?: number; subGap?: number; subLine?: number; toggle?: boolean }) {
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      {title ? <SkText w={150} line={24} h={16} style={{ marginBottom: 4 }} /> : null}
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: ab(16), paddingVertical: pad }}>
          {icon ? <Bone w={24} h={24} r={7} /> : null}
          <View style={{ flex: 1 }}>
            <SkText w={DETAIL_WIDTHS[i % DETAIL_WIDTHS.length]} line={20} h={14} />
            {lines === 2 ? <SkText w="58%" line={subLine} h={12} style={{ marginTop: subGap }} /> : null}
          </View>
          {toggle ? <Bone w={48} h={32} r={16} /> : null}
        </View>
      ))}
    </View>
  );
}

/** `RowCard` bianca: cornice raggio 20, padding 8, riquadro 64 raggio 12, titolo 14/19 e grigio 13/19. `top` = margine sopra. */
export function SkRowCard({ top = 0 }: { top?: number }) {
  return (
    <View style={{ paddingTop: top, flexGrow: 1 }}>
      <View style={[{ flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: ab(12), padding: V2_CARD_PAD, minHeight: V2_THUMB.row + V2_CARD_PAD * 2 }, frame(V2_RADIUS)]}>
        <Bone w={V2_THUMB.row} h={V2_THUMB.row} r={V2_RADIUS_SMALL} />
        <View style={{ flex: 1 }}>
          <SkText w="46%" line={19} h={13} />
          <SkText w="70%" line={19} h={10} />
        </View>
      </View>
    </View>
  );
}

/** `SummaryPill`: capsula alta 40 a sinistra. `top` = margine sopra. */
export function SkPill({ w = ab(132), top = 0 }: { w?: number; top?: number }) {
  return (
    <View style={{ paddingTop: top }}>
      <Bone w={w} h={ab(40)} r={ab(20)} />
    </View>
  );
}

/** `StatBox`: riquadro raggio 18, padding 20, `cols` colonne col numero 20/24 e l'etichetta 14/18 a 4 sotto. */
export function SkStatBox({ cols = 3, top = 0 }: { cols?: number; top?: number }) {
  return (
    <View style={{ paddingTop: top, flexGrow: 1 }}>
      <View style={[{ flexGrow: 1, flexDirection: 'row', paddingVertical: ab(20), paddingHorizontal: ab(16) }, frame(ab(18))]}>
        {Array.from({ length: cols }, (_, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <SkText w={48} line={24} h={18} />
            <SkText w={64} line={18} h={10} style={{ marginTop: ab(4) }} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Piede di un foglio con il tondo 48 a sinistra e la CTA 48 (dettaglio allievo: «Chiama» + «Scrivi su WhatsApp»). */
export function SkCtaRow({ square = true }: { square?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: ab(12) }}>
      {square ? <Bone w={V2_CTA_HEIGHT} h={V2_CTA_HEIGHT} r={V2_CTA_RADIUS} /> : null}
      <View style={{ flex: 1, height: V2_CTA_HEIGHT, borderRadius: V2_CTA_RADIUS, backgroundColor: V2.fill }} />
    </View>
  );
}

/** `PickRow` (scelta in un foglio): alta 64, 12 sopra e sotto, volto 48 (`leading`), voce 16/24 e grigio 14/18, cerchio 24. */
/** Una riga di scelta (`PickRow`): nome 16/24, grigio 14/18 a 2, cerchio 24; alta 64 come la vera. */
export function SkPickRow({ i = 0, leading, sub = true }: { i?: number; leading?: boolean; sub?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64), paddingVertical: ab(12) }}>
      {leading ? <Bone w={ab(48)} h={ab(48)} r={ab(24)} /> : null}
      <View style={{ flex: 1 }}>
        <SkText w={ROW_WIDTHS[i % ROW_WIDTHS.length]} line={24} h={14} />
        {sub ? <SkText w="35%" line={18} h={10} style={{ marginTop: 2 }} /> : null}
      </View>
      <Bone w={24} h={24} r={12} />
    </View>
  );
}

/**
 * Un invito a una guida di gruppo (`GroupLessonInvitesScreen`): 24 sopra e sotto, filo sopra se `divided`, giorno
 * 18/24, orario 16/22 a 2, `details` righe 14/18 (12 sopra, 2 fra loro), posti 16/24 a 4, due bottoni 40 a 16.
 */
export function SkInvite({ details = 1, divided, actions = true }: { details?: number; divided?: boolean; actions?: boolean }) {
  return (
    <View style={[{ paddingVertical: ab(24), flexGrow: 1 }, divided && { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line }]}>
      <SkText w="58%" line={24} h={16} />
      <SkText w="36%" line={22} h={13} style={{ marginTop: ab(2) }} />
      {/* Volto 40 dell'istruttore, «Con …» 16 e le righe grigie del mezzo (piano 016 fase 2). */}
      <View style={{ marginTop: ab(16), flexDirection: 'row', alignItems: 'center', gap: ab(12) }}>
        <Bone w={ab(40)} h={ab(40)} r={ab(20)} />
        <View style={{ flex: 1 }}>
          <SkText w="56%" line={20} h={13} />
          {Array.from({ length: details }, (_, i) => <SkText key={i} w={i ? '64%' : '40%'} line={18} h={11} style={{ marginTop: ab(2) }} />)}
        </View>
      </View>
      <SkText w="40%" line={24} h={13} style={{ marginTop: ab(16) }} />
      {actions ? (
        <View style={{ flexDirection: 'row', gap: ab(8), marginTop: ab(16) }}>
          <View style={{ flex: 1 }}><Bone w="100%" h={V2_BUTTON_SMALL} r={V2_RADIUS_SMALL} /></View>
          <View style={{ flex: 1 }}><Bone w="100%" h={V2_BUTTON_SMALL} r={V2_RADIUS_SMALL} /></View>
        </View>
      ) : (
        <SkText w="70%" line={18} h={11} style={{ marginTop: ab(16) }} />
      )}
    </View>
  );
}

/**
 * Il momento dell'offerta di un posto (`SlotOfferSheet`): biglietto 132 (4 sopra), titolo 22/28 a 18, `lines`
 * righe 16/22 a 6, e (`countdown`) «Scade tra» 16/24 a 20 con la barra 200×4 a 10.
 */
export function SkOfferMoment({ lines = 2, countdown = true }: { lines?: number; countdown?: boolean }) {
  return (
    <View style={{ alignItems: 'center', paddingHorizontal: ab(8), flexGrow: 1 }}>
      <Bone w={ab(132)} h={ab(132)} r={ab(28)} style={{ marginTop: ab(4) }} />
      <SkText w={ab(220)} line={28} h={18} style={{ marginTop: ab(18), alignItems: 'center' }} />
      <View style={{ marginTop: ab(6), alignItems: 'center' }}>
        {Array.from({ length: lines }, (_, i) => <SkText key={i} w={i ? ab(170) : ab(250)} line={22} h={13} style={{ alignItems: 'center' }} />)}
      </View>
      {countdown ? (
        <>
          <SkText w={ab(140)} line={24} h={13} style={{ marginTop: ab(20), alignItems: 'center' }} />
          <Bone w={ab(200)} h={4} r={2} style={{ marginTop: ab(10) }} />
        </>
      ) : null}
    </View>
  );
}

/** `InfoPair` (Istruttore | Veicolo): riquadro raggio 16, 20 sopra e sotto, titolo 16/20 e valore 16/20 a 8. `top` sopra. */
export function SkInfoPair({ top = 0 }: { top?: number }) {
  const col = (end?: boolean) => (
    <View style={{ flex: 1, alignItems: end ? 'flex-end' : 'flex-start', paddingHorizontal: ab(24) }}>
      <SkText w={70} line={20} h={14} />
      <SkText w={96} line={20} h={12} style={{ marginTop: ab(8) }} />
    </View>
  );
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      <View style={[{ flexDirection: 'row', paddingVertical: ab(20) }, frame(ab(16))]}>
        {col()}
        {col(true)}
      </View>
    </View>
  );
}

/** `TextField` (anche a più righe): riquadro col filo, raggio 12, alto almeno 58, etichetta 12/16 e valore. `top` sopra. */
export function SkField({ top = 0, h = ab(58) }: { top?: number; h?: number }) {
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      <View style={[{ minHeight: h, paddingHorizontal: ab(12) + 1, paddingTop: ab(8) + 1 }, frame(12)]}>
        <SkText w={40} line={16} h={9} />
        <SkText w="46%" line={24} h={12} style={{ marginTop: 2 }} />
      </View>
    </View>
  );
}

/** Un giorno di posti (`LastMinuteSheet`): titolo 18/24 (20 sopra, 4 sotto) e `n` righe `SkPickRow`. */
export function SkPickDay({ n, top = ab(20) }: { n: number; top?: number }) {
  return (
    <View style={{ flexGrow: 1 }}>
      <SkText w={120} line={24} h={16} style={{ marginTop: top, marginBottom: ab(4) }} />
      {Array.from({ length: n }, (_, i) => <SkPickRow key={i} i={i} />)}
    </View>
  );
}

/** Lista di scelta che non c'è ancora: `n` righe `SkPickRow`. */
export function SkPickRows({ n = 3, leading }: { n?: number; leading?: boolean }) {
  return (
    <View style={{ flexGrow: 1 }}>
      {Array.from({ length: n }, (_, i) => <SkPickRow key={i} i={i} leading={leading} />)}
    </View>
  );
}

/**
 * Numero protagonista (totale delle Ore, voto del Pagellino): numero 56 su riga 64 e `captions` righe grigie
 * 16/22 a 4 l'una dall'altra. `top` = il margine del blocco vero.
 */
export function SkBigNumber({ captions = 1, top = 0, w = '40%' }: { captions?: number; top?: number; w?: number | `${number}%` }) {
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      <SkText w={w} line={ab(64)} h={ab(44)} />
      {Array.from({ length: captions }, (_, i) => (
        <SkText key={i} w={i ? '48%' : '62%'} line={22} h={12} style={{ marginTop: ab(4) }} />
      ))}
    </View>
  );
}

const BAR_HEIGHTS = [0.55, 0.8, 0.35, 0.95, 0.6, 0.25, 0.7, 0.45] as const;

/**
 * Grafico a colonne (Ore): `n` colonne di pari larghezza, ognuna col posto del valore (16), la barra larga il
 * 58% dentro `height` e l'etichetta (16) sotto, 8 fra l'una e l'altra.
 */
export function SkBars({ n = 7, height }: { n?: number; height: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: height + 40 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
          <View style={{ height: 16 }} />
          <View style={{ width: '100%', height, justifyContent: 'flex-end', alignItems: 'center' }}>
            <Bone w="58%" h={Math.round(height * BAR_HEIGHTS[i % BAR_HEIGHTS.length])} r={4} />
          </View>
          <SkText w={22} line={16} h={9} />
        </View>
      ))}
    </View>
  );
}

/** Copertina alta `h` (raggio 20) con il nome 16/20 a 12 sotto e la riga grigia 16/20 a 4; `button`: il bottone 40 a 16. */
export function SkCover({ h, button }: { h: number; button?: boolean }) {
  return (
    <View style={{ flexGrow: 1 }}>
      <Bone w="100%" h={h} r={V2_RADIUS} />
      <SkText w="44%" line={20} h={14} style={{ marginTop: ab(12) }} />
      <SkText w="66%" line={20} h={12} style={{ marginTop: 4 }} />
      {button ? <Bone w="100%" h={ab(40)} r={V2_CTA_RADIUS} style={{ marginTop: ab(16) }} /> : null}
    </View>
  );
}

/** Riga con l'interruttore (`Toggle` 48×32) a destra: voce 16/20 e grigia 16/20 a 4, 16 sopra e sotto. `top` = margine sopra. */
export function SkToggleRow({ top = 0 }: { top?: number }) {
  return (
    <View style={{ marginTop: top, flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(16), flexGrow: 1 }}>
      <View style={{ flex: 1 }}>
        <SkText w="46%" line={20} h={14} />
        <SkText w="78%" line={20} h={12} style={{ marginTop: 4 }} />
      </View>
      <Bone w={48} h={32} r={16} />
    </View>
  );
}

/** Titolo di sezione 18/24 (`top` sopra, `gap` sotto) e il `Segmented` v2: capsula alta 40 a tutta larghezza. */
export function SkSegmented({ top = 0, gap = ab(8), title = true }: { top?: number; gap?: number; title?: boolean }) {
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      {title ? <SkText w={90} line={24} h={16} style={{ marginBottom: gap }} /> : null}
      <Bone w="100%" h={40} r={20} />
    </View>
  );
}

/**
 * Titolo di sezione (`top` sopra, `gap` sotto) e `n` righe d'impostazione senza fili, alte almeno 56 (8 sopra e
 * sotto): voce 16/24 (e grigia 14/18 a 2 se `sub`) e a destra il pallino del colore 24 (`dot`) o l'interruttore.
 */
export function SkSettingRows({ n, top = 0, gap = ab(8), trailing = 'dot', sub, title = true }: { n: number; top?: number; gap?: number; trailing?: 'dot' | 'toggle'; sub?: boolean; title?: boolean }) {
  return (
    <View style={{ marginTop: top, flexGrow: 1 }}>
      {title ? <SkText w={110} line={24} h={16} style={{ marginBottom: gap }} /> : null}
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: ab(56), paddingVertical: ab(8) }}>
          <View style={{ flex: 1 }}>
            <SkText w={LIST_WIDTHS[i % LIST_WIDTHS.length]} line={24} h={14} />
            {sub ? <SkText w="72%" line={18} h={10} style={{ marginTop: 2 }} /> : null}
          </View>
          {trailing === 'dot' ? <Bone w={24} h={24} r={12} /> : <Bone w={48} h={32} r={16} />}
        </View>
      ))}
    </View>
  );
}

/**
 * Griglia di foto a due colonne col testo sotto (Documenti del Profilo): riquadro `aspect` raggio `r`, a 10 la
 * didascalia 13/19 e la riga grigia 13/19; 12 fra le colonne, 24 fra le righe.
 */
export function SkPhotoGrid({ rows = 1, aspect = 1.586, r = 12, top = 0 }: { rows?: number; aspect?: number; r?: number; top?: number }) {
  return (
    <View style={{ gap: ab(24), marginTop: top }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: ab(12) }}>
          {[0, 1].map((c) => (
            <View key={c} style={{ flex: 1, minWidth: 0 }}>
              <View style={{ width: '100%', aspectRatio: aspect, borderRadius: r, backgroundColor: V2.fill }} />
              <SkText w="60%" line={19} h={11} style={{ marginTop: ab(10) }} />
              <SkText w="40%" line={19} h={10} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Editor delle disponibilità dell'allievo (`StudentAvailabilityPicker`): riga «Sono libero sempre» col toggle,
 * a 16 la settimana a riquadri con le misure di `StudentWeekGrid` (testata dei giorni, tre righe di celle 52), la riga del
 * conteggio e la sezione degli orari precisi a 32.
 */
export function SkStudentAvailability() {
  const days = [0, 1, 2, 3, 4, 5, 6];
  return (
    <View>
      <SkListSection rows={[2]} title={false} icon={false} first flush />
      {/* Griglia come `StudentWeekGrid`: righe a 6, colonna etichette 78, testata dei giorni 4+16+3, celle 52 raggio 14. */}
      <View style={{ marginTop: ab(16), gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <View style={{ width: 78 }} />
          {days.map((d) => (
            <View key={d} style={{ flex: 1, alignItems: 'center', paddingTop: 4, paddingBottom: 3 }}>
              <SkText w={20} line={16} h={9} />
            </View>
          ))}
        </View>
        {[0, 1, 2].map((r) => (
          <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 78, paddingLeft: 2 }}>
              <SkText w={56} line={17} h={10} />
              <SkText w={34} line={14} h={8} style={{ marginTop: 1 }} />
            </View>
            {days.map((d) => (
              <View key={d} style={{ flex: 1 }}>
                <Bone w="100%" h={52} r={14} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <SkText w={150} line={18} h={10} style={{ alignItems: 'center', marginTop: ab(14) }} />
      <SkListSection rows={[2]} icon={false} flush top={ab(32)} />
    </View>
  );
}

/**
 * La forma dello skeleton si sceglie con ciò che si sapeva PRIMA di questo disegno: quando i dati arrivano mentre
 * le ossa sono a schermo, restano quelle di prima e si dissolvono (niente ossa che cambiano forma di colpo nel
 * fotogramma in cui entra il contenuto). Con la cache già pronta al montaggio vale subito il valore vero.
 */
export function useBonesShape<T>(value: T): T {
  const prev = useRef(value);
  useEffect(() => {
    prev.current = value;
  });
  return prev.current;
}

/**
 * Il momento di uno stato vuoto dentro una tab (`EmptyMoment`): l'icona `artW`×`artH` raggio 20 al centro, il
 * titolo (25/30 a 32, o 22/27 a 14 con `compact`) e la riga 14/20 a 8 (`lines` righe). Si usa quando i dati già
 * dicono «vuoto» (cache): lo skeleton ha la forma del momento, non quella della lista.
 */
export function SkEmptyMoment({
  artW,
  artH,
  compact,
  lines = 1,
  artR = V2_RADIUS,
  button,
  style,
}: {
  artW: number;
  artH: number;
  /** Raggio dell'osso dell'icona (il volante è tondo: metà lato). */
  artR?: number;
  compact?: boolean;
  lines?: number;
  /** Il bottone grigio dell'azione (`EmptyMoment action`): 40 a tutta larghezza, 20 sotto la riga. */
  button?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ alignItems: 'center', paddingHorizontal: ab(24) }, style]}>
      <Bone w={artW} h={artH} r={artR} />
      <SkText w="62%" line={compact ? ab(27) : ab(30)} h={compact ? 16 : 18} style={{ alignItems: 'center', marginTop: compact ? ab(14) : ab(32), width: '100%' }} />
      {Array.from({ length: lines }, (_, i) => (
        <SkText key={i} w={i ? '44%' : '70%'} line={ab(20)} h={10} style={{ alignItems: 'center', marginTop: i ? 0 : ab(8), width: '100%' }} />
      ))}
      {button ? <Bone w="100%" h={V2_BUTTON_SMALL} r={V2_RADIUS_SMALL} style={{ marginTop: ab(20) }} /> : null}
    </View>
  );
}

/**
 * Card protagonista della Home allievo (`Primary` di `PracticeHome`): cornice tenue raggio 24 alta almeno 116,
 * a sinistra etichetta 12/16, titolo 17/20 a 6 e riga 13/19 a 6; a destra la pila di foto 86×82.
 */
export function SkHomePrimary() {
  return (
    <View style={{ marginHorizontal: V2_GUTTER, flexGrow: 1 }}>
      <View
        style={[
          { flexGrow: 1, minHeight: ab(116), flexDirection: 'row', alignItems: 'center', paddingLeft: ab(20), paddingRight: ab(16), paddingVertical: ab(18) },
          frame(V2_RADIUS_HERO),
        ]}
      >
        <View style={{ flex: 1, paddingRight: ab(10) }}>
          <SkText w="38%" line={ab(16)} h={9} />
          <SkText w="72%" line={ab(20)} h={14} style={{ marginTop: ab(6) }} />
          <SkText w="56%" line={19} h={10} style={{ marginTop: ab(6) }} />
        </View>
        <Bone w={ab(86)} h={ab(82)} r={V2_RADIUS} />
      </View>
    </View>
  );
}

/**
 * Sezione con la testata (`SectionHeader`: titolo 18/24 alto quanto il bottone freccia, 14 sotto) e una fila di
 * tessere `w`×`h` raggio 20 con didascalia 13/19 a 11 e riga 13/19 (Home allievo: «Prossime guide»).
 */
export function SkRail({ n = 3, w, h, r = V2_RADIUS, arrow = V2_ARROW_BUTTON }: { n?: number; w: number; h: number; r?: number; arrow?: number }) {
  return (
    <View>
      <View style={{ paddingHorizontal: V2_GUTTER, minHeight: arrow, justifyContent: 'center', marginBottom: 14 }}>
        <SkSectionTitle w="46%" />
      </View>
      <View style={{ flexDirection: 'row', gap: ab(12), paddingHorizontal: V2_GUTTER, overflow: 'hidden' }}>
        {Array.from({ length: n }, (_, i) => (
          <View key={i} style={{ width: w }}>
            <Bone w={w} h={h} r={r} />
            <SkText w="62%" line={19} h={11} style={{ marginTop: ab(11), marginLeft: ab(4) }} />
            <SkText w="48%" line={19} h={10} style={{ marginLeft: ab(4) }} />
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * «Fatte» della tab Guide dell'allievo: (con il pagellino condiviso) la riga-card «Come stai andando» a 16, la riga
 * del riepilogo 14/18 a 20 (12 senza card), il mese 18/24 a 26 e righe di 76 con la miniatura 64, titolo 16/20 e
 * riga grigia 14/18 a 2.
 */
export function SkGuideDone({ card, n = 3 }: { card?: boolean; n?: number }) {
  return (
    <View>
      {card ? <SkRowCard top={ab(16)} /> : null}
      <SkText w="58%" line={18} h={10} style={{ marginTop: card ? ab(20) : ab(12) }} />
      <SkSectionTitle w="34%" style={{ marginTop: ab(26), marginBottom: ab(4) }} />
      {Array.from({ length: n }, (_, i) => (
        <SkThumbRow key={i} i={i} pad={ab(6)} subLine={18} subGap={2} />
      ))}
    </View>
  );
}

/** «In programma» della tab Guide: card `RowCard` a 16 l'una dall'altra. */
export function SkGuideUpcoming({ n = 2 }: { n?: number }) {
  return (
    <View>
      {Array.from({ length: n }, (_, i) => (
        <SkRowCard key={i} top={ab(16)} />
      ))}
    </View>
  );
}

/**
 * Elenco di riga-card `RowCard` a 12 l'una dall'altra (Passaguida), con il titolo di sezione 18/24 a 32 e 12 sotto
 * quando c'è (`title`).
 */
export function SkRowCards({ n, title }: { n: number; title?: boolean }) {
  return (
    <View>
      {title ? <SkSectionTitle w="46%" style={{ marginTop: ab(32), marginBottom: ab(12) }} /> : null}
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ marginBottom: ab(12) }}>
          <SkRowCard />
        </View>
      ))}
    </View>
  );
}

/** Numeri in fila fra due fili (guida fatta dell'allievo): 16 sopra e sotto, `cols` colonne col numero 18/24 e il grigio 14/18. `top` sopra. */
export function SkStatRow({ cols = 3, top = 0 }: { cols?: number; top?: number }) {
  const rule = StyleSheet.hairlineWidth * 2;
  return (
    <View style={{ marginTop: top, flexDirection: 'row', paddingVertical: ab(16), borderTopWidth: rule, borderBottomWidth: rule, borderColor: V2.line, flexGrow: 1 }}>
      {Array.from({ length: cols }, (_, i) => (
        <View key={i} style={[{ flex: 1 }, i > 0 && { borderLeftWidth: rule, borderLeftColor: V2.line, paddingLeft: ab(16) }]}>
          <SkText w={56} line={24} h={15} />
          <SkText w={64} line={18} h={10} style={{ marginTop: 2 }} />
        </View>
      ))}
    </View>
  );
}

/** Sezione con la testata (`SectionHeader`) e sotto la `StatBox` col margine laterale (Home teoria: «I tuoi numeri»). */
export function SkStatSection({ cols = 3 }: { cols?: number }) {
  return (
    <View>
      <View style={{ paddingHorizontal: V2_GUTTER, minHeight: V2_ARROW_BUTTON, justifyContent: 'center', marginBottom: 14 }}>
        <SkSectionTitle w="40%" />
      </View>
      <View style={{ paddingHorizontal: V2_GUTTER }}>
        <SkStatBox cols={cols} />
      </View>
    </View>
  );
}
