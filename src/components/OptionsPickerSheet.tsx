import React, { useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { optionsPickerStore, shouldShowPickerSearch } from '../stores/optionsPickerStore';
import { OptionsPickerSheetV2 } from './OptionsPickerSheetV2';

/**
 * Picker di opzioni (`select-options`, `select-options-long`): sempre il foglio
 * v2 (piano 006, 14/12/2026: via il ramo clay). `scrollable` (rotta
 * `select-options-long`) accende la ricerca oltre `PICKER_SEARCH_THRESHOLD`
 * voci anche quando non si scelgono persone (REG-617).
 */
export function OptionsPickerSheet({ scrollable }: { scrollable: boolean }) {
  const data = useSyncExternalStore(optionsPickerStore.subscribe, optionsPickerStore.get);
  if (!data) return <View style={{ backgroundColor: '#FFFFFF', height: 1 }} />;
  return <OptionsPickerSheetV2 data={data} forceSearch={shouldShowPickerSearch(data.options.length, scrollable)} />;
}
