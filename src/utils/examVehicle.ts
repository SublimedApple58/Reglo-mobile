import type { Router } from 'expo-router';
import type { AutoscuolaVehicle } from '../types/regloApi';
import { optionsPickerPath, optionsPickerStore } from '../stores/optionsPickerStore';

/**
 * REG-1005 (D8) — auto facoltativa dell'esame di guida: se c'è, risulta occupata.
 * Solo sull'esame di guida e solo col backend che la conosce (`examKinds`): il
 * backend di prima scarterebbe `vehicleId` in silenzio.
 * Il controllo «l'auto ha già un impegno» lo fa il server: l'errore arriva in un avviso.
 */
export const NO_VEHICLE = '__none__';

export const examVehicleLabel = (v: Pick<AutoscuolaVehicle, 'name' | 'plate'>) =>
  v.plate ? `${v.name} · ${v.plate}` : v.name;

export function openExamVehiclePicker(
  router: Router,
  vehicles: AutoscuolaVehicle[],
  selectedId: string | null,
  onPick: (vehicleId: string | null) => void,
) {
  const active = vehicles.filter((v) => (v.status ?? 'active') === 'active');
  optionsPickerStore.set({
    title: 'Auto',
    hint: "Facoltativa. Se la scegli, risulta occupata durante l'esame.",
    multi: false,
    selected: [selectedId ?? NO_VEHICLE],
    options: [
      { value: NO_VEHICLE, label: 'Nessuna' },
      ...active.map((v) => ({ value: v.id, label: examVehicleLabel(v) })),
    ],
    look: 'v2',
    onConfirm: (values) => {
      const v = values[0];
      onPick(!v || v === NO_VEHICLE ? null : v);
    },
  });
  router.push(optionsPickerPath());
}
