import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { roadStore } from './roadStore';
import { roadNightMode, useRoadNightMode } from './nightMode';
import { V2 } from '../theme/v2';

/**
 * REG-697 Reglo Road — mappa notte automatica.
 *
 * Alba e tramonto dal punto in cui si è (formula NOAA semplificata, errore di
 * un paio di minuti: basta). È «notte» da 15 minuti prima del tramonto a 15
 * minuti dopo l'alba, così d'inverno la guida delle 17 parte già scura. Si
 * ricontrolla ogni minuto. Senza posizione: Torino.
 */

const RAD = Math.PI / 180;
const EDGE_MS = 15 * 60_000;
const FALLBACK = { lat: 45.07, lng: 7.68 };

/** Alba e tramonto (ms epoch) del giorno di `at` nel punto dato; null = sole sempre su/giù. */
export function sunTimes(at: number, lat: number, lng: number): { rise: number; set: number } | null {
  const day = Math.floor(at / 86_400_000);
  const n = day - 10_957; // giorni dal 1/1/2000 (00:00 UTC)
  const jStar = n - lng / 360;
  const m = (357.5291 + 0.98560028 * jStar) % 360;
  const c = 1.9148 * Math.sin(m * RAD) + 0.02 * Math.sin(2 * m * RAD) + 0.0003 * Math.sin(3 * m * RAD);
  const lambda = (m + c + 180 + 102.9372) % 360;
  const jTransit = jStar + 0.0053 * Math.sin(m * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const decl = Math.asin(Math.sin(lambda * RAD) * Math.sin(23.44 * RAD));
  const cosH =
    (Math.sin(-0.83 * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl));
  if (cosH < -1 || cosH > 1) return null;
  const h = Math.acos(cosH) / RAD / 360;
  const base = 946_728_000_000; // 1/1/2000 12:00 UTC
  return { rise: base + (jTransit - h) * 86_400_000, set: base + (jTransit + h) * 86_400_000 };
}

export function isNight(at: number, lat: number, lng: number): boolean {
  const t = sunTimes(at, lat, lng);
  if (!t) return false;
  return at < t.rise + EDGE_MS || at > t.set - EDGE_MS;
}

/** Notte del sole (modalità «Auto»). */
function sunNight(): boolean {
  const fix = roadStore.get().fix;
  const p = fix ?? FALLBACK;
  return isNight(Date.now(), p.lat, p.lng);
}

/** Ricca 7: la scelta Auto / Giorno / Notte dell'istruttore vince sul sole. */
function currentNight(): boolean {
  const mode = roadNightMode.get();
  return mode === 'auto' ? sunNight() : mode === 'night';
}

/** Notte adesso (per chi non è un componente: il velo del passaggio in Road). */
export const roadNightNow = currentNight;

/** Ricca 7: avvisi e menu nativi dentro Road, scuri di notte (`Alert.alert(…, …, …, roadAlertStyle())`). */
export const roadAlertStyle = () => ({ userInterfaceStyle: currentNight() ? ('dark' as const) : ('light' as const) });

/** Notte sì/no per la schermata live, aggiornata ogni minuto. */
export function useRoadNight(): boolean {
  const mode = useRoadNightMode();
  const [sun, setSun] = useState(sunNight);
  useEffect(() => {
    if (mode !== 'auto') return;
    setSun(sunNight());
    const t = setInterval(() => setSun(sunNight()), 60_000);
    return () => clearInterval(t);
  }, [mode]);
  return mode === 'auto' ? sun : mode === 'night';
}

/**
 * Colori della guida live di notte: solo grigi e nero (mai blu). Le superfici
 * restano «sollevate» ma scure, il testo chiaro senza bianco pieno abbagliante.
 */
export type RoadPalette = {
  surface: string;
  surface2: string;
  ink: string;
  ink2: string;
  ink3: string;
  /** Testo/icona sopra un fondo `ink` (glifo della svolta, numero della tappa). */
  onInk: string;
  soft: string;
  hair: string;
};

export const DAY: RoadPalette = {
  // v2 (piano 006 fase 3): nero morbido #222, grigio Airbnb, fili e riempimenti v2.
  surface: V2.bg,
  surface2: V2.bg,
  ink: V2.ink,
  ink2: V2.ink2,
  ink3: V2.ink2,
  onInk: '#FFFFFF',
  soft: V2.fill,
  hair: V2.line,
};

export const NIGHT: RoadPalette = {
  surface: '#1C1C1E',
  surface2: '#2C2C2E',
  ink: '#F2F2F2',
  ink2: 'rgba(242,242,242,0.78)',
  ink3: 'rgba(242,242,242,0.56)',
  onInk: '#111111',
  soft: 'rgba(255,255,255,0.10)',
  hair: 'rgba(255,255,255,0.14)',
};

export const roadPalette = (night: boolean): RoadPalette => (night ? NIGHT : DAY);

/**
 * Android: Google Maps in scala di grigi scura (iOS usa la mappa scura di
 * MapKit con `userInterfaceStyle="dark"`). Niente POI, acqua grigio scuro.
 */
export const ANDROID_NIGHT_STYLE =
  Platform.OS === 'android'
    ? [
        { elementType: 'geometry', stylers: [{ color: '#1d1d1f' }] },
        { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
        { elementType: 'labels.text.fill', stylers: [{ color: '#8e8e93' }] },
        { elementType: 'labels.text.stroke', stylers: [{ color: '#1d1d1f' }] },
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] },
        { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#3a3a3c' }] },
        { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#48484a' }] },
        { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f0f10' }] },
        { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#252527' }] },
      ]
    : undefined;

/**
 * Android: Google Maps di giorno senza luoghi (ristoranti, locali, negozi),
 * come su iOS dove li toglie la patch di AIRMap. `showsPointsOfInterest` su
 * Android non basta: serve lo stile.
 */
export const ANDROID_DAY_STYLE =
  Platform.OS === 'android'
    ? [
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
      ]
    : undefined;

/**
 * v2 (13/12/2026) — mappa della home di Road come quella dei Viaggi di Airbnb,
 * su Android (su iOS basta `mutedStandard` senza punti di interesse): niente
 * punti di interesse né fermate, colori della città spenti (grigio caldo, il
 * verde dei parchi e l'azzurro dell'acqua tenui), strade bianche, etichette
 * grigie. Niente edifici 3D (`showsBuildings={false}`).
 */
export const ANDROID_MUTED_STYLE =
  Platform.OS === 'android'
    ? [
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        { featureType: 'poi.park', stylers: [{ visibility: 'on' }] },
        { featureType: 'poi.park', elementType: 'labels', stylers: [{ visibility: 'off' }] },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] },
        { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#F4F2EE' }] },
        { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#EEECE7' }] },
        { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#DDEBD3' }] },
        { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#C9E2F2' }] },
        { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
        { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#E2DFD8' }] },
        { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
        { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
        { elementType: 'labels.text.fill', stylers: [{ color: '#8C8A85' }] },
        { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }] },
      ]
    : undefined;

/** Lo stile Google della mappa Road (solo Android; su iOS è undefined). */
export const roadMapStyle = (night: boolean) => (night ? ANDROID_NIGHT_STYLE : ANDROID_DAY_STYLE);
