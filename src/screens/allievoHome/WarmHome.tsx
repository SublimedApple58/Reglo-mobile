import React, { memo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ClayPressable, ClaySurface } from '../../components/clay';
import { SchoolLogo } from '../../components/SchoolMark';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { AutoscuolaStudentPhase } from '../../types/regloApi';

/**
 * Piano 008, tavola 10 (approvata da Tiziano l'11/12/2026) — la home «calda»
 * dell'allievo, SOLO con il modulo Gestionale acceso (fascicolo abilitato):
 * in alto la strada calda, «Ciao, Giulia» col logo dell'autoscuola sotto, la
 * card del percorso con il velo caldo e una tappa per riga col suo oggetto 3D
 * (a colori le fatte e quella di adesso, spente le prossime), poi la riga
 * «Il tuo fascicolo · Completo».
 *
 * Valori della tavola (`vivo.py`, P['t10'] Home): nome 34 / −0,5, logo 24 a 8;
 * card 26 di raggio, 22 20 4, velo 160° #FFF6EA → bianco al 55%; «Il tuo
 * percorso» 600/15 ink3, titolo 600/26 −0,4 a 6, oggetto 86 a destra a −6;
 * riga 16 ink3 a 8; tappe alte 56 con linea, oggetto 38, nome 17.
 */

export const WARM_HOME_COVER = require('../../../assets/vita/strada-calda.jpg');
const LICENZA = require('../../../assets/web/plan/icon-licenza.png');
const CHIAVE = require('../../../assets/web/3d/chiave-3d.png');
// Le tappe che vengono dopo sono in grigio (la tavola usa `grayscale(1)`, che iOS non ha): PNG già grigi.
const GRAY: Record<string, number> = {
  iscrizione: require('../../../assets/icons3d-ai/timbro-grigio.png'),
  teoria: require('../../../assets/web/plan/icon-licenza-grigio.png'),
  'foglio-rosa': require('../../../assets/vita/volante-grigio.png'),
  patente: require('../../../assets/web/3d/chiave-3d-grigio.png'),
};

type StepState = 'done' | 'now' | 'next';
type PathStep = { key: string; title: string; art: number; state: StepState; value: string };

const ORDER = ['iscrizione', 'teoria', 'foglio-rosa', 'patente'] as const;
const NAMES: Record<(typeof ORDER)[number], string> = {
  iscrizione: 'Iscrizione',
  teoria: 'Teoria',
  'foglio-rosa': 'Foglio rosa',
  patente: 'Patente',
};
const ARTS: Record<(typeof ORDER)[number], number> = {
  iscrizione: VITA_ART.iscrizione as number,
  teoria: LICENZA,
  'foglio-rosa': VITA_ART.volante as number,
  patente: CHIAVE,
};

/** A che tappa è l'allievo: l'iscrizione è fatta (fascicolo approvato), poi la fase. */
export function pathNow(phase: AutoscuolaStudentPhase | null): (typeof ORDER)[number] {
  if (phase === 'PRATICA') return 'foglio-rosa';
  if (phase === 'PATENTATO') return 'patente';
  return 'teoria';
}

const HEAD: Record<(typeof ORDER)[number], { title: string; line: string }> = {
  iscrizione: { title: 'Ora tocca\nall\'iscrizione', line: 'Completa il fascicolo.' },
  teoria: { title: 'Ora tocca\nalla teoria', line: "L'autoscuola ti dice quando cominci." },
  'foglio-rosa': { title: 'Ora tocca\nalle guide', line: 'Con il foglio rosa si va su strada.' },
  patente: { title: 'Ce l\'hai\nfatta', line: 'La patente è tua.' },
};

function steps(now: (typeof ORDER)[number]): PathStep[] {
  const at = ORDER.indexOf(now);
  return ORDER.map((key, i) => {
    const state: StepState = i < at || (now === 'patente' && i === at) ? 'done' : i === at ? 'now' : 'next';
    return { key, title: NAMES[key], art: state === 'next' ? GRAY[key] : ARTS[key], state, value: state === 'done' ? 'Fatta' : state === 'now' ? 'Adesso' : '' };
  });
}

/** «Ciao, Giulia» col logo dell'autoscuola sotto (tavola 10). */
export const WarmGreeting = memo(function WarmGreeting({
  name,
  school,
  logoUrl,
}: {
  name: string;
  school: string | null;
  logoUrl: string | null;
}) {
  return (
    <View style={s.greet}>
      <Text style={s.hello} accessibilityRole="header" numberOfLines={1}>
        {name ? `Ciao, ${name}` : 'Ciao'}
      </Text>
      {school ? (
        <View style={s.school}>
          <View style={s.logo}>
            <SchoolLogo logoUrl={logoUrl} name={school} size={24} />
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.ring]} />
          </View>
          <Text style={s.schoolName} numberOfLines={1}>
            {school}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

function Tick() {
  return (
    <View style={s.tick}>
      <Svg width={11} height={11} viewBox="0 0 24 24">
        <Path d="M5 12.5l4.5 4.5L19 7" stroke="#FFFFFF" strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** La card del percorso: dove sei ora e le quattro tappe. */
export const WarmPathCard = memo(function WarmPathCard({ phase }: { phase: AutoscuolaStudentPhase | null }) {
  const now = pathNow(phase);
  const head = HEAD[now];
  return (
    <ClaySurface padded={false} radius={26} style={s.card} testID="home-warm-path">
      <View style={s.veil} pointerEvents="none" />
      <View style={s.cardBody}>
        <View style={s.headRow}>
          <View style={s.headText}>
            <Text style={s.kicker}>Il tuo percorso</Text>
            <Text style={s.title}>{head.title}</Text>
          </View>
          <Image source={ARTS[now === 'patente' ? 'patente' : now]} style={s.headArt} resizeMode="contain" />
        </View>
        <Text style={s.line}>{head.line}</Text>
        <View style={s.steps}>
          {steps(now).map((st, i) => (
            <View key={st.key} style={[s.step, i > 0 && s.stepLine]}>
              <View style={[s.stepArt, st.state === 'next' && s.off]}>
                <Image source={st.art} style={s.stepImg} resizeMode="contain" />
                {st.state === 'done' ? <Tick /> : null}
              </View>
              <Text style={[s.stepName, st.state === 'now' && s.strong, st.state === 'next' && s.nextName]}>{st.title}</Text>
              {st.value ? <Text style={[s.stepValue, st.state === 'now' && s.nowValue]}>{st.value}</Text> : null}
            </View>
          ))}
        </View>
      </View>
    </ClaySurface>
  );
});

/** «Il tuo fascicolo · Completo ›». */
export const DossierDoneRow = memo(function DossierDoneRow({ onPress }: { onPress: () => void }) {
  return (
    <ClaySurface padded={false} radius={26} style={s.rowCard}>
      <ClayPressable kind="card" onPress={onPress} accessibilityRole="button" accessibilityLabel="Il tuo fascicolo, completo" testID="home-dossier-done">
        <View style={s.row}>
          <Text style={s.rowLabel}>Il tuo fascicolo</Text>
          <Text style={s.rowValue}>Completo</Text>
          <Ionicons name="chevron-forward" size={17} color={CLAY.ink3} />
        </View>
      </ClayPressable>
    </ClaySurface>
  );
});

const INK3 = '#6A6A6A';
const INK4 = '#8E8E8E';
const HAIR = 'rgba(17,17,17,0.08)';

const s = StyleSheet.create({
  greet: { marginHorizontal: 4 },
  hello: { fontSize: 34, lineHeight: 40, fontWeight: '600', letterSpacing: -0.5, color: CLAY.ink },
  school: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  logo: { width: 24, height: 24 },
  ring: { borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  schoolName: { fontSize: 16, lineHeight: 20, fontWeight: '500', color: INK3, flexShrink: 1 },

  card: { marginTop: 20, marginHorizontal: -8, overflow: 'hidden' },
  veil: { ...StyleSheet.absoluteFillObject, experimental_backgroundImage: 'linear-gradient(160deg, #FFF6EA 0%, #FFFFFF 55%)' },
  cardBody: { paddingTop: 22, paddingHorizontal: 20, paddingBottom: 4 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  headText: { flex: 1 },
  kicker: { fontSize: 15, lineHeight: 19, fontWeight: '600', color: INK3 },
  title: { fontSize: 26, lineHeight: 31, fontWeight: '600', letterSpacing: -0.4, color: CLAY.ink, marginTop: 6 },
  headArt: { width: 86, height: 86, marginTop: -6 },
  line: { fontSize: 16, lineHeight: 21, color: INK3, marginTop: 8 },
  steps: { marginTop: 14, borderTopWidth: 1, borderTopColor: HAIR },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 56 },
  stepLine: { borderTopWidth: 1, borderTopColor: HAIR },
  stepArt: { width: 38, height: 38 },
  stepImg: { width: 38, height: 38 },
  off: { opacity: 0.45 },
  tick: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 2, color: '#FFFFFF' }],
  },
  stepName: { flex: 1, fontSize: 17, lineHeight: 22, color: CLAY.ink },
  strong: { fontWeight: '600' },
  nextName: { color: INK4 },
  stepValue: { fontSize: 15, lineHeight: 20, color: INK3 },
  nowValue: { fontWeight: '600', color: CLAY.ink },

  rowCard: { marginTop: 14, marginHorizontal: -8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 58, paddingVertical: 12, paddingHorizontal: 20 },
  rowLabel: { flex: 1, fontSize: 17, lineHeight: 22, color: CLAY.ink },
  rowValue: { fontSize: 17, lineHeight: 22, color: INK3, marginRight: 6 },
});
