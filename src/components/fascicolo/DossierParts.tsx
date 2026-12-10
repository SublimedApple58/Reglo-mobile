import React, { memo, useEffect, useState } from 'react';
import { ImageSourcePropType, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, Keyframe, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { ClayButton, ClaySurface, Icon3D, markClayRow } from '../clay';
import type { ClayRowPosition } from '../clay';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierItemKey } from '../../types/regloApi';

/**
 * Pezzi del fascicolo (REG-862), riprodotti 1:1 dalle anteprime approvate
 * REG-844 (`plans/gestionale/anteprime-approvate/reg-844/app.html`):
 * card della home (m01), card protagonista e righe della schermata (m02–m03),
 * momento finale (m13).
 */

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
export const DOSSIER_FADE = FadeIn.duration(220).easing(EASE).reduceMotion(ReduceMotion.Never);
const VEIL_OUT = FadeOut.duration(300).easing(EASE).reduceMotion(ReduceMotion.Never);

/** Icona della card protagonista. */
export const DOSSIER_ART: Record<StudentDossierItemKey, ImageSourcePropType> = {
  personal_data: VITA_ART.tessera,
  tax_code: VITA_ART.tessera,
  identity_document: VITA_ART.tessera,
  residence: VITA_ART.edificio,
  photo_signature: VITA_ART.tessera,
  medical_certificate: VITA_ART.certificato,
  contract: VITA_ART.cartellina,
  guardian: VITA_ART.telefono,
};

/** «5 di 8 · mancano 3 cose» (m01). */
export const missingLine = (done: number, total: number) => {
  const left = total - done;
  if (left <= 0) return `${done} di ${total} · tutto fatto`;
  return `${done} di ${total} · ${left === 1 ? 'manca 1 cosa' : `mancano ${left} cose`}`;
};

// ── Tacche (m01: 8 colonne, gap 5, alte 6) ───────────────────────────────────
const Ticks = memo(function Ticks({ done, total }: { done: number; total: number }) {
  return (
    <View style={s.ticks} accessibilityElementsHidden>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[s.tick, i < done ? s.tickOn : s.tickOff]} />
      ))}
    </View>
  );
});

// ── Card della home (m01) ────────────────────────────────────────────────────
export const DossierHomeCard = memo(function DossierHomeCard({
  done,
  total,
  onContinue,
  waiting = null,
  line,
}: {
  done: number;
  total: number;
  onContinue: () => void;
  /**
   * Flusso unico: all'allievo non resta niente da fare, il resto lo guarda
   * l'autoscuola (o aspetta il genitore). La card non dice più «mancano N
   * cose» ma cosa si aspetta («in verifica», «aspetta il genitore»).
   */
  waiting?: string | null;
  /** «In attesa di conferma»: la riga dice cosa resta da fare, per nome («Da fare: Certificato medico»). */
  line?: string;
}) {
  return (
    <ClaySurface testID="home-dossier-card">
      <View style={s.head}>
        <Icon3D source={VITA_ART.cartellina} size={64} />
        <View style={s.headText}>
          <Text style={s.cardTitle}>Il tuo fascicolo</Text>
          <Text style={s.cardLine}>{line ?? (waiting ? `${done} di ${total} · ${waiting}` : missingLine(done, total))}</Text>
        </View>
      </View>
      <Ticks done={done} total={total} />
      <ClayButton title={waiting ? 'Vedi' : 'Continua'} compact onPress={onContinue} testID="home-dossier-continue" />
    </ClaySurface>
  );
});

// ── Seconda card della home (m01): l'autoscuola e il via ─────────────────────
/** Tocco = il fascicolo: è quello che manca perché l'autoscuola dia il via. */
export function DossierSchoolCard({ school, onPress }: { school: string | null; onPress: () => void }) {
  return (
    <DossierList>
      <DossierRow
        title={school ?? 'La tua autoscuola'}
        detail="Ti dà il via appena il fascicolo è completo"
        onPress={onPress}
        testID="home-dossier-school"
      />
    </DossierList>
  );
}

// ── Card protagonista della schermata (m02) ──────────────────────────────────
export const DossierHeroCard = memo(function DossierHeroCard({
  art,
  title,
  line,
  onStart,
}: {
  art: ImageSourcePropType;
  title: string;
  line: string;
  onStart: () => void;
}) {
  return (
    <ClaySurface testID="dossier-hero">
      <Icon3D source={art} size={64} style={s.heroArt} />
      <Text style={s.cardTitle}>{title}</Text>
      <Text style={[s.cardLine, s.heroLine]}>{line}</Text>
      <ClayButton title="Inizia" compact onPress={onStart} testID="dossier-hero-start" />
    </ClaySurface>
  );
});

// ── Righe (m02: liste clay «Da fare» / «Fatti») ──────────────────────────────
function Chevron() {
  return (
    <Svg width={8} height={14} viewBox="0 0 8 14">
      <Path d="M1.5 1.5L6.5 7l-5 5.5" stroke={CLAY.chevron} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function Tick() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={CLAY.ink} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * «Da sistemare» (REG-865): l'unico colore di attenzione del fascicolo, sobrio.
 * Ambra scura per la parola (5:1 sul bianco), ambra per il punto e il filo.
 * Mai un fondo colorato, mai una pillola.
 */
export const ATTENTION = { text: '#B45309', mark: '#F59E0B', ring: 'rgba(245,158,11,0.55)' } as const;

function DossierRowBase({
  title,
  detail,
  value,
  strong,
  attention,
  done,
  onPress,
  highlighted,
  onLayout,
  divider,
  first,
  last,
  testID,
}: {
  title: string;
  detail?: string | null;
  value?: string | null;
  /** Parola a destra in nero 600 («Da firmare»). */
  strong?: boolean;
  /** Voce rimandata dalla segreteria: punto e parola in ambra, motivo per esteso su due righe. */
  attention?: boolean;
  done?: boolean;
  /** Senza: la riga non si tocca e non ha freccia (voce senza schermata). */
  onPress?: () => void;
  /** Aperta da un link diretto (REG-877): un velo che si dissolve. */
  highlighted?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
} & ClayRowPosition & { testID?: string }) {
  const pad = { paddingTop: first ? 16 : 12, paddingBottom: last ? 16 : 12 };
  // Il velo del link diretto resta il tempo di trovarlo, poi si dissolve.
  const [veil, setVeil] = useState(!!highlighted);
  useEffect(() => {
    if (!highlighted) return;
    setVeil(true);
    const t = setTimeout(() => setVeil(false), 1800);
    return () => clearTimeout(t);
  }, [highlighted]);
  const body = (
    <>
      {divider ? <View style={s.divider} /> : null}
      {veil ? (
        <Animated.View entering={DOSSIER_FADE} exiting={VEIL_OUT} style={[StyleSheet.absoluteFill, s.highlight]} pointerEvents="none" />
      ) : null}
      <View style={s.rowText}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {detail ? (
          <Text style={[s.rowDetail, attention && s.rowDetailAttention]} numberOfLines={attention ? 2 : 1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {attention ? <View style={s.attentionDot} /> : null}
      {value ? (
        <Text style={[s.rowValue, strong && s.rowValueStrong, attention && s.rowValueAttention]}>{value}</Text>
      ) : null}
      {done ? <Tick /> : onPress ? <Chevron /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={[s.row, pad]} testID={testID} onLayout={onLayout}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => [s.row, pad, pressed && s.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={[title, detail, value].filter(Boolean).join(', ')}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}
export const DossierRow = markClayRow(DossierRowBase);

/** Lista clay con le righe a filo (stesso ritaglio di `ClayList`, divisori a destra fino al bordo). */
export function DossierList({ children }: { children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <ClaySurface padded={false}>
      <View style={s.clip}>
        {rows.map((row, i) =>
          React.isValidElement<ClayRowPosition>(row)
            ? React.cloneElement(row, { divider: i > 0, first: i === 0, last: i === rows.length - 1 })
            : row,
        )}
      </View>
    </ClaySurface>
  );
}

export function DossierSectionTitle({ children }: { children: string }) {
  return <Text style={s.sec}>{children}</Text>;
}

// ── Momento finale (m13), pronto: si aggancia alla fine dei passi ────────────
const CAR_ART = require('../../../assets/road/cars/auto-34-rosso.png');

/** «pop» dell'anteprima: 300 ms, da 0.86 e trasparente, senza rimbalzo. */
const MOMENT_POP = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.86 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE },
})
  .duration(300)
  .reduceMotion(ReduceMotion.Never);

export function DossierDoneMoment({ name, line }: { name?: string | null; line: string }) {
  return (
    <View style={s.moment} testID="dossier-done">
      <Animated.View entering={MOMENT_POP}>
        <Icon3D source={CAR_ART} size={104} width={128} />
      </Animated.View>
      <Text style={s.momentTitle}>{name ? `Fatto, ${name}` : 'Fatto'}</Text>
      <Text style={s.momentLine}>{line}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headText: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 22, fontWeight: '600', letterSpacing: -0.4, color: CLAY.ink },
  cardLine: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, marginTop: 3 },
  heroArt: { marginBottom: 16 },
  heroLine: { marginBottom: 18 },
  ticks: { flexDirection: 'row', gap: 5, marginVertical: 18 },
  tick: { flex: 1, height: 6, borderRadius: 3 },
  tickOn: { backgroundColor: CLAY.ink },
  tickOff: { backgroundColor: '#EDEDED', boxShadow: 'inset 0px 1px 2px rgba(0,0,0,0.06)' },
  clip: { borderRadius: 28, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingHorizontal: 18 },
  rowPressed: { backgroundColor: 'rgba(17,17,17,0.045)' },
  highlight: { backgroundColor: 'rgba(17,17,17,0.045)' },
  divider: { position: 'absolute', top: 0, left: 18, right: 0, height: 0.5, backgroundColor: 'rgba(17,17,17,0.12)' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 17, lineHeight: 22, fontWeight: '500', color: CLAY.ink },
  rowDetail: { fontSize: 14.5, lineHeight: 19, color: CLAY.ink3, marginTop: 2 },
  rowValue: { fontSize: 16, color: CLAY.ink3, textAlign: 'right' },
  rowValueStrong: { color: CLAY.ink, fontWeight: '600' },
  rowValueAttention: { color: ATTENTION.text, fontWeight: '600' },
  rowDetailAttention: { color: CLAY.ink2 },
  attentionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ATTENTION.mark, marginRight: -6 },
  sec: { fontSize: 17, fontWeight: '600', color: CLAY.ink, marginTop: 6, marginHorizontal: 2, marginBottom: -6 },
  moment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 80 },
  momentTitle: { fontSize: 30, lineHeight: 36, fontWeight: '600', letterSpacing: -0.8, color: CLAY.ink, marginTop: 22, textAlign: 'center' },
  momentLine: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8, textAlign: 'center' },
});
