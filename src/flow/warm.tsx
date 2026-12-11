import React, { createContext, useContext } from 'react';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon3D } from '../components/clay';

/**
 * Piano 008, tavole 1–9 (approvate da Tiziano l'11/12/2026) — il percorso
 * «caldo»: un oggetto 3D grande per passo, a sinistra (il bordo dell'OGGETTO
 * a 24 pt, come il titolo), con un alone ambra dietro, e il titolo più grande.
 *
 * Vale SOLO per le autoscuole col modulo Gestionale: `SignupFlow` (e il
 * fascicolo) accendono `FlowWarm`. Senza, i passi restano quelli di prima
 * (Primo accesso e autoscuole senza modulo non cambiano).
 *
 * Le icone stanno in `assets/icons3d-ai/`, ritagliate al contorno
 * dell'oggetto. `w`/`h` = la parte ritagliata rispetto al quadrato originale:
 * `size` è il lato del quadrato come nelle anteprime (`vivo.py`), così le
 * misure si copiano 1:1.
 */
export const WARM_ART = {
  biglietto: { source: require('../../assets/icons3d-ai/biglietto.png'), w: 0.854, h: 0.586 },
  cartellino: { source: require('../../assets/icons3d-ai/cartellino.png'), w: 0.745, h: 0.629 },
  torta: { source: require('../../assets/icons3d-ai/torta.png'), w: 0.661, h: 0.782 },
  volante: { source: require('../../assets/icons3d-ai/volante.png'), w: 0.91, h: 0.966 },
  leva: { source: require('../../assets/icons3d-ai/leva.png'), w: 0.609, h: 0.856 },
  timbro: { source: require('../../assets/icons3d-ai/timbro.png'), w: 0.688, h: 0.852 },
  fotocamera: { source: require('../../assets/icons3d-ai/fotocamera.png'), w: 0.666, h: 0.567 },
  polaroid: { source: require('../../assets/icons3d-ai/polaroid.png'), w: 0.756, h: 0.792 },
  penna: { source: require('../../assets/icons3d-ai/penna.png'), w: 0.839, h: 0.775 },
  clessidra: { source: require('../../assets/icons3d-ai/clessidra.png'), w: 0.527, h: 0.843 },
  festa: { source: require('../../assets/icons3d-ai/festa.png'), w: 0.782, h: 0.788 },
  agenda: { source: require('../../assets/icons3d-ai/agenda.png'), w: 0.769, h: 0.974 },
  certificato: { source: require('../../assets/icons3d-ai/certificato.png'), w: 0.688, h: 0.755 },
  contratto: { source: require('../../assets/icons3d-ai/contratto.png'), w: 0.969, h: 0.891 },
  telefono: { source: require('../../assets/icons3d-ai/telefono.png'), w: 0.505, h: 0.979 },
  busta: { source: require('../../assets/icons3d-ai/busta.png'), w: 0.958, h: 0.979 },
  lucchetto: { source: require('../../assets/icons3d-ai/lucchetto.png'), w: 0.74, h: 0.979 },
  chiavi: { source: require('../../assets/icons3d-ai/chiavi.png'), w: 0.568, h: 0.686 },
} satisfies Record<string, { source: ImageSourcePropType; w: number; h: number }>;

export type WarmArtName = keyof typeof WARM_ART;

/** Lato del quadrato di ogni passo, come nelle anteprime approvate. */
export const WARM_SIZE: Partial<Record<WarmArtName, number>> = {
  biglietto: 120,
  cartellino: 132,
  torta: 132,
  volante: 136,
  leva: 136,
  agenda: 120,
  timbro: 104,
  fotocamera: 120,
  polaroid: 112,
  penna: 112,
  certificato: 112,
  telefono: 112,
  contratto: 112,
  busta: 120,
  lucchetto: 120,
};

/** Acceso dal percorso quando l'autoscuola ha il modulo Gestionale. */
export const FlowWarm = createContext(false);
export const useFlowWarm = () => useContext(FlowWarm);

let glowId = 0;

/** Alone ambra: rgba(245,165,36) .20 → .07 al 42% → 0 al 68% (anteprima `GLOW`). */
export function WarmGlow({ size }: { size: number }) {
  const id = React.useMemo(() => `warm-glow-${glowId++}`, []);
  const d = size * 2;
  // CSS `radial-gradient(circle at centro, …)` = raggio fino all'angolo più lontano.
  const r = size * Math.SQRT2;
  return (
    <Svg width={d} height={d} pointerEvents="none">
      <Defs>
        <RadialGradient id={id} cx={size} cy={size} r={r} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#F5A524" stopOpacity={0.2} />
          <Stop offset="0.42" stopColor="#F5A524" stopOpacity={0.07} />
          <Stop offset="0.68" stopColor="#F5A524" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={d} height={d} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * L'oggetto del passo, ritagliato: occupa in pagina solo la sua altezza,
 * l'alone gli sta dietro centrato senza spostare niente.
 */
export function WarmArt({ name, size, glow = true, rotate = 0 }: { name: WarmArtName; size?: number; glow?: boolean; rotate?: number }) {
  const art = WARM_ART[name];
  const side = size ?? WARM_SIZE[name] ?? 120;
  const w = Math.round(side * art.w);
  const h = Math.round(side * art.h);
  return (
    <View style={{ width: w, height: h }}>
      {glow ? (
        <View style={[st.glow, { left: w / 2 - side, top: h / 2 - side }]} pointerEvents="none">
          <WarmGlow size={side} />
        </View>
      ) : null}
      <Icon3D source={art.source} size={h} width={w} style={rotate ? { transform: [{ rotate: `${rotate}deg` }] } : undefined} />
    </View>
  );
}

const st = StyleSheet.create({
  glow: { position: 'absolute' },
});
