import React, { memo, useEffect, useState } from 'react';
import { ImageSourcePropType, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LineIcon, RowCard, type LineIconName } from '../v2';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierItemKey } from '../../types/regloApi';

/**
 * Pezzi del fascicolo in v2 (piano 009, fase 7; anteprime
 * `/tmp/hiro-anteprime/009/fascicolo/01` e `02`, `iscrizione/11`):
 * - la prossima cosa da fare (e la card della home) = UNA riga-card `RowCard`
 *   (riquadro grigio 64 con l'icona 3D 40, titolo 14/600, riga 13 grigia, chevron);
 * - «Da fare» / «Fatti» = righe tipo Profilo: icona a linea 24, voce 16/400,
 *   riga grigia 14 sotto («Si può fare dopo»; «Da rifare» in nero), valore
 *   grigio a destra troncato al bordo, chevron solo dove la riga apre
 *   qualcosa, filo `#EBEBEB` sotto ogni riga. Niente card, ombre né spunte.
 */

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
export const DOSSIER_FADE = FadeIn.duration(220).easing(EASE).reduceMotion(ReduceMotion.Never);
const VEIL_OUT = FadeOut.duration(300).easing(EASE).reduceMotion(ReduceMotion.Never);

/** Icona 3D della riga-card «la prossima cosa da fare». */
export const DOSSIER_ART: Record<StudentDossierItemKey, ImageSourcePropType> = {
  personal_data: VITA_ART.tessera,
  tax_code: VITA_ART.tessera,
  identity_document: VITA_ART.tessera,
  residence: VITA_ART.edificio,
  photo_signature: require('../../../assets/icons3d-ai/polaroid.png'),
  medical_certificate: VITA_ART.certificato,
  contract: VITA_ART.contratto,
  guardian: VITA_ART.telefono,
};

/** Icona a linea della riga di ogni voce (anteprima 01). */
export const DOSSIER_ICON: Record<StudentDossierItemKey, LineIconName> = {
  personal_data: 'person',
  tax_code: 'card',
  identity_document: 'license',
  residence: 'home',
  photo_signature: 'camera',
  medical_certificate: 'medical',
  contract: 'document',
  guardian: 'people',
};

/** Il fascicolo in home: il timbro grigio (si colora solo a fascicolo fatto, «Sistemato»). */
const HOME_ART = require('../../../assets/icons3d-ai/timbro-grigio.png');

/** «5 di 8 · mancano 3 cose» (m01). */
export const missingLine = (done: number, total: number) => {
  const left = total - done;
  if (left <= 0) return `${done} di ${total} · tutto fatto`;
  return `${done} di ${total} · ${left === 1 ? 'manca 1 cosa' : `mancano ${left} cose`}`;
};

/** Il chevron delle righe-card (anteprima 01: 8 × 14, tratto 1,6, grigio). */
export function CardChevron() {
  return <Ionicons name="chevron-forward" size={20} color={V2.ink2} />;
}

// ── Card della home (anteprima iscrizione/11): riga-card ─────────────────────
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
  /** Non più usato (v2: la riga-card ha sempre la sua icona). */
  art?: boolean;
}) {
  return (
    <RowCard
      icon={HOME_ART}
      title="Il tuo fascicolo"
      subtitle={line ?? (waiting ? `${done} di ${total} · ${waiting}` : missingLine(done, total))}
      onPress={onContinue}
      trailing={<CardChevron />}
      testID="home-dossier-card"
    />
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

/** Fascicolo completo e approvato (home in attesa): la stessa riga-card, «Completo». */
export const DossierDoneCard = memo(function DossierDoneCard({ onPress }: { onPress: () => void }) {
  return <RowCard icon={HOME_ART} title="Il tuo fascicolo" subtitle="Completo" onPress={onPress} trailing={<CardChevron />} testID="home-dossier-done" />;
});

// ── La prossima cosa da fare (anteprima 01): riga-card ───────────────────────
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
    <RowCard icon={art} title={title} subtitle={line} onPress={onStart} trailing={<CardChevron />} testID="dossier-hero" />
  );
});

// ── Righe tipo Profilo (anteprima 01) ────────────────────────────────────────
type RowPosition = { divider?: boolean; first?: boolean; last?: boolean; tone?: 'data' };

export function DossierRow({
  title,
  icon,
  detail,
  value,
  strong,
  onPress,
  noChevron,
  highlighted,
  onLayout,
  closed,
  testID,
}: {
  title: string;
  /** Icona a linea 24 a sinistra (anteprima 01); senza, la riga parte dal margine. */
  icon?: LineIconName;
  detail?: string | null;
  /**
   * Valore grigio a destra («Sara Bianchi», «In verifica»). «Da rifare» con
   * `strong` va sotto la voce, in nero: in nero solo ciò che c'è da fare.
   */
  value?: string | null;
  strong?: boolean;
  /** Non più mostrato (v2: i «Fatti» non hanno la spunta, lo dice la sezione). */
  done?: boolean;
  /**
   * Voce chiusa («Fatti»: fatta o in verifica). Anteprime 009 (fascicolo 01, iscrizione 03): UNA riga, il
   * valore breve grigio a destra troncato coi puntini («Sara Bianchi», «In verifica»), niente riga sotto.
   * Il server dà la riga grigia in `detail` («Giulia Prova · 15 dicembre 2006»): a destra ne va la prima
   * parte; `value` («In verifica») vince.
   */
  closed?: boolean;
  /** Senza: la riga non si tocca e non ha freccia (voce senza schermata). */
  onPress?: () => void;
  /** «Fatti» (anteprima 01): si tocca ancora (si rilegge), ma senza chevron: la sezione dice già che è fatto. */
  noChevron?: boolean;
  /** Aperta da un link diretto (REG-877): un velo che si dissolve. */
  highlighted?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
  testID?: string;
} & RowPosition) {
  // Il velo del link diretto resta il tempo di trovarlo, poi si dissolve.
  const [veil, setVeil] = useState(!!highlighted);
  useEffect(() => {
    if (!highlighted) return;
    setVeil(true);
    const t = setTimeout(() => setVeil(false), 1800);
    return () => clearTimeout(t);
  }, [highlighted]);
  // «Da rifare» (e ogni cosa da fare) sta sotto la voce, in nero; il valore grigio resta a destra.
  const short = closed && !strong ? (value ?? detail?.split(' · ')[0] ?? null) : null;
  const sub = closed && !strong ? null : strong && value ? value : detail;
  const right = strong ? null : closed ? short : value;
  const body = (
    <>
      {veil ? (
        <Animated.View entering={DOSSIER_FADE} exiting={VEIL_OUT} style={[StyleSheet.absoluteFill, s.veil]} pointerEvents="none" />
      ) : null}
      {icon ? (
        <View style={s.icon}>
          <LineIcon name={icon} color={V2.ink} />
        </View>
      ) : null}
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={[s.sub, strong && value ? s.subTodo : null]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right ? (
        <Text style={s.value} numberOfLines={1}>
          {right}
        </Text>
      ) : null}
      {onPress && !noChevron ? <Ionicons name="chevron-forward" size={20} color={V2.ink2} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={s.row} testID={testID} onLayout={onLayout}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[title, sub, right].filter(Boolean).join(', ')}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

/**
 * Elenco di righe: un filo `#EBEBEB` FRA le righe, mai sotto l'ultima (come
 * `ListSection` e le anteprime 009: l'ultima riga di una lista non ha divisore). Le righe
 * dei passi (`StepRow`) ricevono ancora la posizione (`divider`, `first`,
 * `last`, `tone="data"` con `data`) e si disegnano da sole.
 */
export function DossierList({ children, data }: { children: React.ReactNode; data?: boolean }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View>
      {rows.map((row, i) =>
        React.isValidElement<RowPosition>(row)
          ? row.type === DossierRow
            ? (
                <View key={row.key ?? i} style={i > 0 ? s.lined : null}>
                  {row}
                </View>
              )
            : React.cloneElement(row, { divider: i > 0, first: i === 0, last: i === rows.length - 1, ...(data ? { tone: 'data' } : null) } as RowPosition)
          : row,
      )}
    </View>
  );
}

/** Titolo di sezione (anteprima 01: 18/600, 36 sopra). */
export function DossierSectionTitle({ children }: { children: string }) {
  return (
    <Text style={s.sec} accessibilityRole="header">
      {children}
    </Text>
  );
}

const s = StyleSheet.create({
  lined: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: V2.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(72), paddingVertical: ab(14) },
  pressed: { opacity: 0.6 },
  veil: { backgroundColor: 'rgba(34,34,34,0.05)', marginHorizontal: -ab(24) },
  icon: { width: 24 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, lineHeight: 20, marginTop: 2 },
  subTodo: { color: V2.ink },
  // Il valore si misura intero fino al 55% (anteprima 01); oltre, i puntini. La voce prende il resto.
  value: { ...V2_TYPE.body, color: V2.ink2, flexShrink: 0, maxWidth: '55%', textAlign: 'right' },
  sec: { ...V2_TYPE.sectionTitle, marginTop: ab(36), marginBottom: 2 },
});
