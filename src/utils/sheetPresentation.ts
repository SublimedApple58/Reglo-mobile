import { Platform } from 'react-native';

/**
 * Native form-sheet presentation presets (Expo Router `Stack.Screen` options).
 *
 * THE ANDROID PROBLEM: `sheetAllowedDetents: 'fitToContents'` measures the sheet's
 * content height ONCE (at mount) on Android and never re-measures when the content
 * grows later — e.g. an instructor list that loads async. The sheet stays frozen at
 * the early (too-short) height and the bottom of the form — the CTA — gets clipped
 * below the visible area, with no way to scroll to it. (On iOS UIKit re-measures and
 * scrolls automatically, so `fitToContents` is perfect there.)
 *
 * THE FIX (`TALL_SHEET`): on Android we stop asking the OS to size the sheet and give
 * it a deterministic tall detent. The screen then scrolls its own body and pins its
 * footer/CTA — so the CTA is ALWAYS reachable regardless of when data arrives, font
 * scale, or device height. iOS keeps the native content-hugging behaviour untouched.
 *
 * Screens that opt into `TALL_SHEET` MUST make their body scrollable with a sticky
 * footer on Android (see `SheetScaffold`, or the per-screen Android branch).
 */
const BASE = { presentation: 'formSheet', sheetGrabberVisible: false, headerShown: false } as const;

/** Forms / detail sheets with a footer-CTA or async-growing content. */
export const TALL_SHEET = {
  ...BASE,
  sheetAllowedDetents: (Platform.OS === 'android' ? [0.92] : 'fitToContents') as number[] | 'fitToContents',
} as const;

/** Short, static pickers (wheels, tiny menus) — safe to hug on both platforms. */
export const HUG_SHEET = {
  ...BASE,
  sheetAllowedDetents: 'fitToContents' as const,
} as const;

/**
 * Variable-length forms that can grow TALLER THAN THE SCREEN (e.g. a form whose
 * sections toggle on/off). A `fitToContents` form sheet clips the overflow on
 * iOS (it hugs content but cannot exceed the max detent and does not scroll), so
 * these use a full-height **page sheet** (`presentation: 'modal'`) and scroll
 * their own body with a pinned footer on BOTH platforms.
 */
export const PAGE_SHEET = {
  presentation: 'modal',
  headerShown: false,
} as const;

/**
 * Form sheet (card look, NOT a full-height modal) che scrolla SEMPRE il proprio
 * corpo. A differenza di `TALL_SHEET`, usa un detent FISSO anche su iOS (niente
 * `fitToContents`, che è ciò che impedisce lo scroll: la sheet abbraccia il
 * contenuto e ne taglia l'eccesso). Con un detent fisso la sheet ha un'altezza
 * definita → un `ScrollView` interno (`SheetScaffold fill`) scrolla su ENTRAMBE
 * le piattaforme. Usare per liste a lunghezza variabile che vogliono restare
 * "card" (es. "Le tue guide") invece di un page sheet a tutto schermo.
 */
export const SCROLL_SHEET = {
  presentation: 'formSheet',
  sheetGrabberVisible: false,
  headerShown: false,
  sheetAllowedDetents: [0.92] as number[],
  // Fondo bianco come FORM_SHEET: senza, sotto un contenuto corto restava il grigio del contenitore.
  contentStyle: { backgroundColor: '#FFFFFF' },
} as const;

/**
 * IL modo di presentare un form sheet (design-system §13.2): nativo, alto quanto
 * il contenuto, SENZA grabber; si chiude con la X in alto a destra, trascinando
 * in basso o toccando fuori (REG-639 fluidità, 28/10/2026: prima era bloccato
 * sulla sola X). Fondo bianco dichiarato (sotto il foglio non spunta mai il
 * colore dello stack). Il corpo è sempre `<FormSheet>` di
 * `components/SheetScaffold`: `busy` / `dirty` / `closeOnGesture` decidono
 * quando il gesto non chiude o chiede conferma. Android (non ancora
 * rilasciato): detent alto, la radice scrolla lo stesso.
 */
export const IS_PAD = Platform.OS === 'ios' && Platform.isPad;

/*
 * iPad (segnalazione Ricca, 06/11): il form sheet è una scheda centrata con
 * un'altezza massima decisa da iOS (~650pt sull'iPad 10,9") che ignora
 * `fitToContents`, e React Native non la conosce: il contenuto veniva
 * impaginato più alto della scheda e la CTA («Salva» del pagellino) restava
 * fuori, non toccabile. Su iPad si usa il page sheet, alto quanto lo schermo:
 * `FormSheet` lo riempie (centro che scorre, CTA fissa in fondo).
 */
export const FORM_SHEET = {
  presentation: (IS_PAD ? 'pageSheet' : 'formSheet') as 'formSheet',
  sheetGrabberVisible: false,
  headerShown: false,
  sheetAllowedDetents: (Platform.OS === 'android' ? [0.92] : IS_PAD ? [1] : 'fitToContents') as number[] | 'fitToContents',
  contentStyle: { backgroundColor: '#FFFFFF' },
} as const;

const IOS_MAJOR = Platform.OS === 'ios' ? parseInt(String(Platform.Version), 10) : 0;

/**
 * Respiro sotto l'ultima cosa (la CTA) di un form sheet. Da iOS 26 il form sheet
 * è «flottante» e aggiunge da sé ~33pt sotto il contenuto (misurato sul
 * simulatore iPhone 17 Pro, 27/10/2026): sommarci i nostri 18 dava ~50pt di
 * vuoto. Lì 0; prima di iOS 26 il respiro fisso di 18 (§13.2.1).
 */
export const SHEET_BOTTOM = IOS_MAJOR >= 26 ? 0 : 18;

/**
 * Spazio che il form sheet nativo aggiunge da sé sotto il contenuto e che va
 * tolto dall'altezza massima utile (iOS 26: il foglio flottante, ~33 pt).
 * Prima di iOS 26 il foglio arriva al bordo: 0.
 */
export const SHEET_SYSTEM_BOTTOM = IOS_MAJOR >= 26 ? 34 : 0;
