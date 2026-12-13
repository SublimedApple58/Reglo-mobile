import { TurboModuleRegistry } from 'react-native';

/**
 * MapLibre (mappe di Road dal 13/12/2026) è un modulo NATIVO: il pacchetto
 * chiede il suo modulo appena viene importato e senza lancia un errore. Un
 * binario vecchio (OTA, dev client senza la build nuova) deve restare in piedi:
 * le mappe chiedono `hasMapLibre()` e, se manca, ripiegano su react-native-maps.
 * Il pacchetto si carica SOLO con `loadMapLibre()`, mai con un import in cima.
 */
let cached: boolean | null = null;

export function hasMapLibre(): boolean {
  if (cached === null) {
    try {
      cached = TurboModuleRegistry.get('MLRNMapViewModule') != null;
    } catch {
      cached = false;
    }
  }
  return cached;
}

type MapLibre = typeof import('@maplibre/maplibre-react-native');
let mod: MapLibre | null = null;

export function loadMapLibre(): MapLibre | null {
  if (!hasMapLibre()) return null;
  if (!mod) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@maplibre/maplibre-react-native') as MapLibre;
  }
  return mod;
}
