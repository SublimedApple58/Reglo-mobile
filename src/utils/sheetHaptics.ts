import * as Haptics from './haptics';

type StackNav = { getState: () => { routes: ReadonlyArray<{ key: string }> } | undefined };

// Light tactile tick whenever a screen finishes closing (X, CTA back, or
// swipe-down dismiss of a formSheet / page sheet). Wire into a Stack via
// `screenListeners={sheetScreenListeners}`.
//
// Piano 020 fase 5 (Tiziano 18/12/2026): native-stack manda `transitionEnd`
// con `closing: true` anche alla schermata che resta SOTTO quando un'altra le
// si apre sopra a pagina intera (push o zoom: `onDisappear`). Il tick partiva
// così ~mezzo secondo dopo ogni apertura, come una conferma della latenza.
// Ora vibra solo chi se ne va davvero: se sopra c'è un'altra rotta, la
// schermata è solo coperta e si tace. L'haptic resta sui gesti dell'utente.
export const sheetScreenListeners = ({ navigation, route }: { navigation: StackNav; route: { key: string } }) => ({
  transitionEnd: (e: any) => {
    if (!e?.data?.closing) return;
    const routes = navigation.getState()?.routes ?? [];
    const at = routes.findIndex((r) => r.key === route.key);
    if (at >= 0 && at < routes.length - 1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
});
