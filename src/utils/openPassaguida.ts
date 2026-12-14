import type { Router } from 'expo-router';

/**
 * Piano 008 — ingressi della Passaguida (tab «Passaguida», 5 tab).
 * - Un compagno lascia una guida (`swap_offer`, riga «… lascia una guida»): tab
 *   Passaguida su «Prendi» e, se l'offerta c'è ancora, il foglio «Prendi la guida».
 * - Un compagno ha preso la tua (`swap_accepted`): tab Guide su «In programma».
 * `at` rende diverso ogni ingresso, così lo stesso link riapre anche a tab già aperta.
 */
export function openPassaguida(router: Router, opts: { view?: 'prendi' | 'cedi'; offerId?: string | null } = {}) {
  router.navigate({
    pathname: '/(tabs)/swaps',
    params: { view: opts.view ?? 'prendi', offer: opts.offerId ?? '', at: String(Date.now()) },
  });
}

export function openUpcomingLessons(router: Router) {
  router.navigate({ pathname: '/(tabs)/guide', params: { view: 'upcoming', at: String(Date.now()) } });
}
