import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { TabMenu, type TabMenuItem } from '../../modules/tab-menu/src';
import { homeAddSheetStore, type HomeAddSheetData } from '../stores/homeAddSheetStore';
import { PLUS_MENU_ICON_PNG as PNG, PLUS_MENU_ICON_SCALE as SCALE } from '../theme/plusMenuIcons';

/**
 * Tab bar istruttore su iOS (come Linear, 15/12/2026): il «+» staccato a destra
 * della barra è la tab `nuovo` (`role="search"`, così iOS la stacca da sola) e
 * al tocco apre un menu nativo (UIMenu in vetro, modulo locale `tab-menu`) con
 * le azioni di creazione dell'Agenda, ognuna verso il suo foglio di sempre.
 * Le azioni le tiene l'Agenda (`homeAddSheetStore`, aggiornato di continuo da
 * `FabMenu`): dal menu aperto su un'altra tab si torna prima all'Agenda e la
 * voce si apre solo quando l'Agenda è a schermo (`onAgendaDidAppear`, dal
 * `viewDidAppear` nativo della tab), mai a tempo.
 */
export const TAB_PLUS_ID = 'tab-nuovo';

/** Il menu nativo c'è (iOS, binario con il modulo): l'Agenda non mostra più il suo «+». */
export const nativeTabPlus = Platform.OS === 'ios' && !!TabMenu;

type Key = 'book' | 'group' | 'exam' | 'theory' | 'block' | 'sick';

const menuItems = (data: HomeAddSheetData | null): (TabMenuItem & { id: Key })[] => [
  ...(data?.canBook !== false
    ? [{ id: 'book' as const, title: 'Guida', symbol: 'car.side', image: PNG.guida, imageScale: SCALE, separatorAfter: true }]
    : []),
  ...(data?.canGroupLesson
    ? [{ id: 'group' as const, title: 'Guida di gruppo', symbol: 'person.2', image: PNG.gruppo, imageScale: SCALE }]
    : []),
  { id: 'exam', title: 'Esame', symbol: 'checkmark.seal', image: PNG.esame, imageScale: SCALE },
  { id: 'theory', title: 'Lezione teorica', symbol: 'book', image: PNG.teoria, imageScale: SCALE },
  { id: 'block', title: 'Blocca un orario', symbol: 'clock.badge.xmark', image: PNG.blocca, imageScale: SCALE },
  { id: 'sick', title: 'Malattia', symbol: 'thermometer.medium', image: PNG.malattia, imageScale: SCALE },
];

const RUN: Record<Key, (d: HomeAddSheetData) => () => void> = {
  book: (d) => d.onBook,
  group: (d) => d.onGroupLesson,
  exam: (d) => d.onExam,
  theory: (d) => d.onTheory,
  block: (d) => d.onBlock,
  sick: (d) => d.onSick,
};

const runAction = (id: string) => {
  const d = homeAddSheetStore.get();
  if (d && id in RUN) RUN[id as Key](d)();
};

/** Voce scelta dal «+» fuori dall'Agenda, in attesa che l'Agenda compaia. */
let pending: { id: string; at: number } | null = null;
/** Oltre questo tempo il cambio tab non è avvenuto: la voce si lascia cadere, mai aperta in ritardo. */
const PENDING_MAX_MS = 2000;

/**
 * Chiamata quando l'Agenda è davvero a schermo: `onDidAppear` nativo della tab
 * (cambio tab finito) o `transitionEnd` della sua pila (tornati alla radice).
 * Solo allora si apre la voce in attesa, una volta sola.
 */
export function onAgendaDidAppear() {
  const p = pending;
  pending = null;
  if (!p || Date.now() - p.at > PENDING_MAX_MS) return;
  runAction(p.id);
}

export function TabPlusMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const data = useSyncExternalStore(homeAddSheetStore.subscribe, homeAddSheetStore.get);
  const canBook = data?.canBook;
  const canGroup = data?.canGroupLesson;

  useEffect(() => {
    if (!TabMenu) return;
    void TabMenu.attach(TAB_PLUS_ID, menuItems(homeAddSheetStore.get()));
  }, [canBook, canGroup]);

  useEffect(() => {
    if (!TabMenu) return;
    return () => {
      void TabMenu?.detach();
    };
  }, []);

  useEffect(() => {
    if (!TabMenu) return;
    const sub = TabMenu.addListener('onSelect', ({ id }) => {
      if (pathname === '/home') {
        runAction(id);
        return;
      }
      // Da Road, Allievi o Tu (o da una schermata sopra l'Agenda): prima si torna
      // all'Agenda, la voce parte solo da `onAgendaDidAppear` (tab a schermo, o
      // fine della transizione della pila dell'Agenda).
      pending = { id, at: Date.now() };
      router.navigate('/(tabs)/home');
    });
    return () => sub.remove();
  }, [pathname, router]);

  return null;
}
