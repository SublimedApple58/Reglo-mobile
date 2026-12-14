import { regionFor } from './RoadMiniMap';

/**
 * REG-638 Road — la regola unica di «questa guida ha un percorso». Le parti
 * clay di prima (righe del briefing, miniatura con la mappa vera, volto,
 * numeri della sessione) non le usava più nessuno: tolte nel piano 006 fase 3
 * (le righe v2 stanno in `RoadRowsV2`, le miniature in `RouteTile` di `studentLesson/RouteThumb`).
 */

/** Sotto ~50 m di estensione il percorso è «un punto» (es. guide di prova). */
const MIN_SPAN_DEG = 0.0005;

/**
 * La zona quadrata che inquadra il tracciato, o null se non c'è un percorso da
 * disegnare (meno di due punti o sotto `MIN_SPAN_DEG`). È la regola unica di
 * «questa guida ha un percorso»: la usano la miniatura qui sotto e la riga
 * dello storico guide (REG-826), così dicono la stessa cosa.
 */
export function trackRegion(thumb: Array<[number, number]>) {
  if (thumb.length < 2) return null;
  const coords = thumb.map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
  const lats = coords.map((c) => c.latitude);
  const lngs = coords.map((c) => c.longitude);
  const spanLat = Math.max(...lats) - Math.min(...lats);
  const spanLng = Math.max(...lngs) - Math.min(...lngs);
  if (Math.max(spanLat, spanLng) < MIN_SPAN_DEG) return null;
  const r = regionFor(coords);
  // Quadrato: lo stesso margine su entrambi gli assi.
  const d = Math.max(r.latitudeDelta, r.longitudeDelta) * 1.1;
  return { ...r, latitudeDelta: d, longitudeDelta: d };
}
