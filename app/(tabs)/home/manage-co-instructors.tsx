import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { LoadingDots } from '../../../src/components/v2/LoadingDots';
import { StyleSheet, Text, View } from 'react-native';

import { Checkbox, Face, FormSheet, PickRow, PickRowsSkeleton } from '../../../src/components/v2';
import { coInstructorPickerStore } from '../../../src/stores/coInstructorPickerStore';
import { regloApi } from '../../../src/services/regloApi';
import type { AutoscuolaInstructor } from '../../../src/types/regloApi';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';

/**
 * REG-585 — "Altri istruttori": chi porta la guida INSIEME al principale.
 * Form sheet unico (FORM_SHEET + FormSheet, REG-639 clay): righe di una lista
 * clay senza icone, la scelta è una spunta nera.
 *
 * Multi-selezione che salva a ogni tocco (niente CTA da tagliare su Android,
 * e nessun optimistic update: spinner sulla riga → risposta del BE → lista
 * aggiornata). Il principale non compare: è già lui che tiene la guida.
 */
export default function ManageCoInstructorsScreen() {
  const data = useSyncExternalStore(coInstructorPickerStore.subscribe, coInstructorPickerStore.get);

  const [list, setList] = useState<AutoscuolaInstructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string[]>(data?.selectedIds ?? []);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Chi sta guardando: serve solo per il "(tu)". Se la chiamata fallisce,
  // semplicemente non si vede l'etichetta — niente di rotto.
  const [myInstructorId, setMyInstructorId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    regloApi
      .getInstructors()
      .then((items) => { if (!cancelled) setList(items ?? []); })
      .catch(() => { if (!cancelled) { setList([]); setFailed(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    regloApi
      .getInstructorSettings()
      .then((st) => { if (!cancelled) setMyInstructorId(st?.instructorId ?? null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const active = list.filter((it) => it.status !== 'inactive');
  // Il principale si VEDE (se no non si capisce chi tiene l'esame) ma non si
  // tocca: è già lui che lo porta, non può essere anche collega di se stesso.
  const main = active.find((it) => it.id === data?.mainInstructorId) ?? null;
  const selectable = active.filter((it) => it.id !== data?.mainInstructorId);

  const toggle = async (it: AutoscuolaInstructor) => {
    if (!data || savingId) return;
    const next = selected.includes(it.id)
      ? selected.filter((id) => id !== it.id)
      : [...selected, it.id];
    const previous = selected;
    setSavingId(it.id);
    setError(null);
    // Niente optimistic update: la riga si muove solo quando il BE conferma.
    try {
      await data.onToggle(next);
      setSelected(next);
    } catch (e) {
      setSelected(previous);
      setError(e instanceof Error ? e.message : 'Non è stato possibile salvare.');
    } finally {
      setSavingId(null);
    }
  };

  const subtitle = data?.subtitle ?? 'Chi la porta insieme a te.';

  // v2 (fase H): titolo centrato accanto alla X, una riga che spiega, righe
  // col volto e la casella (scelta multipla che salva a ogni tocco: i puntini
  // finché il server non risponde). Il principale in cima, fermo.
  return (
    <FormSheet title="Altri istruttori" contentKey={loading ? 'loading' : 'ready'} testID="manage-co-instructors-sheet">
      <Text style={s.lead}>{subtitle}</Text>
      {loading && list.length === 0 ? (
        <PickRowsSkeleton leading />
      ) : failed ? (
        <Text style={s.empty}>Non sono riuscito a caricare gli istruttori.</Text>
      ) : selectable.length === 0 && !main ? (
        <Text style={s.empty}>Non ci sono altri istruttori da aggiungere.</Text>
      ) : (
        <View>
          {error ? <Text style={s.errorText}>{error}</Text> : null}
          {main ? (
            <View style={s.mainRow} testID="co-instructor-main">
              <Face userId={main.userId ?? null} name={main.name} size={ab(48)} />
              <View style={s.texts}>
                <Text style={s.label}>{`${main.name}${main.id === myInstructorId ? ' (tu)' : ''}`}</Text>
                <Text style={s.sub}>Principale</Text>
              </View>
            </View>
          ) : null}
          {selectable.map((it) => {
            const isOn = selected.includes(it.id);
            const isSaving = savingId === it.id;
            return (
              <PickRow
                key={it.id}
                leading={<Face userId={it.userId ?? null} name={it.name} size={ab(48)} />}
                label={`${it.name}${it.id === myInstructorId ? ' (tu)' : ''}`}
                trailing={isSaving ? <LoadingDots color={V2.ink} /> : <Checkbox on={isOn} />}
                onPress={() => void toggle(it)}
                testID={`co-instructor-${it.id}`}
              />
            );
          })}
          <Text style={s.footnote}>Lo vedono in agenda anche loro, e le ore contano per tutti.</Text>
        </View>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  lead: { ...V2_TYPE.callout, marginBottom: ab(8) },
  empty: { ...V2_TYPE.callout, paddingVertical: ab(16) },
  errorText: { ...V2_TYPE.meta, color: V2.danger, marginBottom: ab(8) },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64), paddingVertical: ab(12) },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  footnote: { ...V2_TYPE.meta, marginTop: ab(12) },
});
