import { requireOptionalNativeModule } from 'expo';
import type { EventSubscription } from 'expo-modules-core';

/**
 * Tab bar istruttore iOS: il «+» staccato apre un menu nativo (UIMenu).
 * Il modulo c'è solo nei binari costruiti dopo questo lavoro: sui binari di
 * prima `TabMenu` è null e il «+» resta una tab (il layout ripiega).
 */
export type TabMenuItem = {
  id: string;
  title: string;
  /** Simbolo di sistema (SF Symbol), se non c'è `image`. */
  symbol?: string;
  /** PNG in base64 (piano 010); `imageScale` di default 3. */
  image?: string;
  imageScale?: number;
  /** true (default): colorato come il testo di sistema; false: colori del PNG. */
  imageTemplate?: boolean;
  separatorAfter?: boolean;
};

type NativeTabMenu = {
  isAvailable(): boolean;
  attach(identifier: string, items: TabMenuItem[]): Promise<void>;
  /** Binari dal 16/12/2026 (assente prima): tab dell'Agenda per il cambio tab nativo. */
  setHomeTab?(identifier: string): void;
  detach(): Promise<void>;
  /** `switched`: la tab è già passata all'Agenda in nativo (binari dal 16/12/2026). */
  addListener(event: 'onSelect', cb: (e: { id: string; switched?: boolean }) => void): EventSubscription;
};

export const TabMenu = requireOptionalNativeModule<NativeTabMenu>('TabMenu');
