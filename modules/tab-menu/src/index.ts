import { requireOptionalNativeModule } from 'expo';
import type { EventSubscription } from 'expo-modules-core';

/**
 * Tab bar istruttore iOS: il «+» staccato apre un menu nativo (UIMenu).
 * Il modulo c'è solo nei binari costruiti dopo questo lavoro: sui binari di
 * prima `TabMenu` è null e il «+» resta una tab (il layout ripiega).
 */
export type TabMenuItem = { id: string; title: string; symbol?: string; separatorAfter?: boolean };

type NativeTabMenu = {
  isAvailable(): boolean;
  attach(identifier: string, items: TabMenuItem[]): Promise<void>;
  detach(): Promise<void>;
  addListener(event: 'onSelect', cb: (e: { id: string }) => void): EventSubscription;
};

export const TabMenu = requireOptionalNativeModule<NativeTabMenu>('TabMenu');
