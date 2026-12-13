import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { manageLessonStore } from '../../../src/stores/manageLessonStore';
import { optionsPickerPath, optionsPickerStore } from '../../../src/stores/optionsPickerStore';
import { FormSheet, IconButton, ListRow, ListSection } from '../../../src/components/v2';
import { isMotoLicenseCategory, vehicleServesStudent, licenseCategoryLabel, transmissionLabel } from '../../../src/utils/license';
import { instructorCanUseVehicle } from '../../../src/utils/vehicles';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

/** «Togli» di una riga: la X nel cerchio grigio 28 (comando, non decorazione). */
function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  return <IconButton icon="close" size="sm" label={label} onPress={onPress} />;
}

/**
 * "Veicoli" management sheet for a moto guide — opened from the manage-lesson
 * summary row to keep that screen uncluttered. Edits the primary moto, extra
 * motos and the follow car (auto al seguito). Every change auto-saves through
 * the manageLessonStore callbacks (no local Salva); the store refetches and this
 * sheet re-renders. Read-only for the titolare (it just shows the set).
 * v2 (13/12/2026): dalla metà «Veicolo» del riquadro del foglio «Guida»
 * (foglio sopra foglio). Titolo a sinistra, due gruppi «Moto» e «Auto al
 * seguito» in righe di dettaglio v2 (niente fili); «principale» e «consigliata»
 * sono testo; la X grigia toglie. Ogni modifica scrive subito, come prima.
 */
export default function ManageLessonVehiclesScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(manageLessonStore.subscribe, manageLessonStore.get);
  const lesson = data?.lesson ?? null;

  if (!data || !lesson) {
    return <View style={s.empty} />;
  }

  const {
    vehicles, readOnly, studentLicense, followCarRules,
    onChangeVehicle, onChangeExtraMotos, onChangeFollowVehicle,
  } = data;

  const primaryVehicle = lesson.vehicle ?? null;
  const followVehicle = lesson.followVehicle ?? null;
  const extraMotos = lesson.extraMotoVehicles ?? [];
  const extraMotoIds = extraMotos.map((v) => v.id);
  const followRequired =
    isMotoLicenseCategory(primaryVehicle?.licenseCategory) &&
    followCarRules?.[primaryVehicle?.licenseCategory ?? '']?.enabled === true;

  // Pickers only offer vehicles this instructor can use (exclusivity / pool).
  const lessonInstructorId = lesson.instructorId ?? null;
  const usableByInstructor = (v: { assignedInstructorId?: string | null; poolInstructorIds?: string[] | null }) =>
    !lessonInstructorId || instructorCanUseVehicle(v, lessonInstructorId);
  const isStudentEligible = (v: { licenseCategory?: string | null; transmission?: string | null }) =>
    vehicleServesStudent(v, studentLicense ?? {});
  const primaryMotoCandidates = vehicles.filter(
    (v) => isMotoLicenseCategory(v.licenseCategory) && usableByInstructor(v) && isStudentEligible(v),
  );
  // Extra motos must ALSO serve the student's license (moto hierarchy AM<A1<A2<A:
  // equal-or-lower category only) — same rule as the primary, not "any moto".
  const extraMotoCandidates = vehicles.filter(
    (v) => isMotoLicenseCategory(v.licenseCategory) && usableByInstructor(v) && isStudentEligible(v),
  );
  const followCandidates = vehicles.filter((v) => v.licenseCategory === 'B' && usableByInstructor(v));
  const availableExtraCount = extraMotoCandidates.filter(
    (v) => v.id !== primaryVehicle?.id && !extraMotoIds.includes(v.id),
  ).length;

  const openPrimaryMotoPicker = () => {
    optionsPickerStore.set({
      title: 'Moto principale',
      look: 'v2',
      multi: false,
      selected: lesson.vehicleId ? [lesson.vehicleId] : [],
      options: primaryMotoCandidates
        .filter((v) => !extraMotoIds.includes(v.id))
        .map((v) => ({ value: v.id, label: v.name, subtitle: licenseCategoryLabel(v.licenseCategory) || v.subtitle || null })),
      onConfirm: (v) => onChangeVehicle(v[0] ?? null),
    });
    router.push(optionsPickerPath());
  };

  const openExtraMotosPicker = () => {
    optionsPickerStore.set({
      title: 'Moto aggiuntive',
      look: 'v2',
      multi: true,
      selected: extraMotoIds,
      options: extraMotoCandidates
        .filter((v) => v.id !== lesson.vehicleId)
        .map((v) => ({ value: v.id, label: v.name, subtitle: licenseCategoryLabel(v.licenseCategory) || v.subtitle || null })),
      onConfirm: (vs) => onChangeExtraMotos(vs),
    });
    router.push(optionsPickerPath());
  };

  const openFollowCarPicker = () => {
    optionsPickerStore.set({
      title: 'Auto al seguito',
      look: 'v2',
      multi: false,
      selected: followVehicle?.id ? [followVehicle.id] : ['__none__'],
      options: [
        // The global rule suggests the follow car, it doesn't force it.
        { value: '__none__', label: 'Nessuna auto al seguito', subtitle: null },
        ...followCandidates.map((v) => ({ value: v.id, label: v.name, subtitle: transmissionLabel(v.transmission) || v.subtitle || null })),
      ],
      onConfirm: (v) => onChangeFollowVehicle(v[0] && v[0] !== '__none__' ? v[0] : null),
    });
    router.push(optionsPickerPath());
  };

  const canPickPrimary = !readOnly && primaryMotoCandidates.length > 0;
  const canAddExtra = !readOnly && availableExtraCount > 0;

  return (
    <FormSheet testID="manage-lesson-vehicles-sheet">
      <Text style={s.title} accessibilityRole="header">Veicoli</Text>

      <Text style={s.group}>Moto</Text>
      <ListSection flush first detail>
        {primaryVehicle ? (
          <ListRow
            key="primary"
            label={primaryVehicle.name}
            subtitle="Moto principale"
            chevron={canPickPrimary}
            onPress={canPickPrimary ? openPrimaryMotoPicker : undefined}
            testID="vehicles-primary"
          />
        ) : null}
        {extraMotos.map((v) => (
          <ListRow
            key={v.id}
            label={v.name}
            subtitle="Moto aggiuntiva"
            trailing={
              !readOnly ? (
                <RemoveButton label={`Togli ${v.name}`} onPress={() => onChangeExtraMotos(extraMotoIds.filter((x) => x !== v.id))} />
              ) : undefined
            }
            testID={`vehicles-extra-${v.id}`}
          />
        ))}
        {canAddExtra ? (
          <ListRow key="add" label="Aggiungi moto" chevron onPress={openExtraMotosPicker} testID="vehicles-add-moto" />
        ) : null}
        {!primaryVehicle && !extraMotos.length && !canAddExtra ? (
          <ListRow key="none" label="Nessuna" />
        ) : null}
      </ListSection>

      <Text style={s.group}>Auto al seguito</Text>
      <ListSection flush first detail>
        {followVehicle ? (
          <ListRow
            key="follow"
            label={followVehicle.name}
            subtitle={followRequired ? 'Consigliata per questa moto' : undefined}
            onPress={readOnly || !followCandidates.length ? undefined : openFollowCarPicker}
            trailing={!readOnly ? <RemoveButton label="Togli l'auto al seguito" onPress={() => onChangeFollowVehicle(null)} /> : undefined}
            testID="vehicles-follow"
          />
        ) : !readOnly && followCandidates.length ? (
          <ListRow
            key="add-follow"
            label="Aggiungi auto al seguito"
            subtitle={followRequired ? 'Consigliata per questa moto' : undefined}
            chevron
            onPress={openFollowCarPicker}
            testID="vehicles-add-follow"
          />
        ) : (
          <ListRow key="none" label="Nessuna" />
        )}
      </ListSection>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  group: { ...V2_TYPE.rowTitle, color: V2.ink2, marginTop: ab(24) },
});
