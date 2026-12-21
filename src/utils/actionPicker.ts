import type { Router } from 'expo-router';
import { LONG_PICKER_THRESHOLD, optionsPickerStore } from '../stores/optionsPickerStore';

/**
 * Menu di azioni su Android (2.5.1): il foglio di scelta v2 (`select-options`)
 * al posto di `Alert.alert`, che su Android mostra al massimo 3 bottoni e
 * scarta i primi. Su iOS i menu restano l'ActionSheet di sistema.
 *
 * `stackBase` = la rotta dello stack da cui si apre, senza il nome del foglio
 * (es. `/road`, `/(tabs)/home`): il foglio vive in ogni stack, così da Road
 * non si esce.
 */
export type PickerAction = { key: string; label: string; run: () => void };

/** Il foglio si chiude prima che l'azione apra altro (stesso tempo del menu istruttore). */
const AFTER_SHEET_MS = 450;

export function openActionPicker(
  router: Router,
  stackBase: string,
  opts: { title: string; hint?: string | null; actions: PickerAction[]; selected?: string | null },
) {
  const { title, hint, actions, selected } = opts;
  optionsPickerStore.set({
    title,
    hint: hint ?? null,
    look: 'v2',
    multi: false,
    selected: selected ? [selected] : [],
    options: actions.map((a) => ({ value: a.key, label: a.label })),
    onConfirm: (values) => {
      const action = actions.find((a) => a.key === values[0]);
      if (action) setTimeout(action.run, AFTER_SHEET_MS);
    },
  });
  const long = actions.length > LONG_PICKER_THRESHOLD;
  router.push(`${stackBase}/select-options${long ? '-long' : ''}` as never);
}
