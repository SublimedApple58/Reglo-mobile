import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FieldGroup, TextField } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { birthPlacePickerStore } from '../../stores/birthPlacePickerStore';
import {
  EMPTY_RESIDENCE,
  ITALIAN,
  draftFromPersonal,
  municipalityLabel,
  residencePatch,
  residenceProblems,
  type ResidenceDraft,
} from '../residence';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';
import { StepSelect } from './StepParts';

/**
 * REG-855 — residenza e cittadinanza (piano 009, anteprima 06 «Dove abiti»):
 * campi v2 con l'etichetta dentro il bordo. Comune e Cittadinanza si scelgono
 * nel foglio di ricerca (`fascicolo-luogo`, lo stesso del luogo di nascita):
 * comuni di oggi dall'elenco ufficiale, «Italiana» o uno stato. Indirizzo,
 * civico e CAP nella stessa cornice. Il luogo di nascita, anche all'estero,
 * sta nel passo della tessera (REG-853). «Continua» salva l'anagrafica.
 */

const PROGRESS = 0.44;

const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? (e instanceof Error && e.message ? e.message : 'Non siamo riusciti a salvare. Riprova.');
};

export function ResidenceStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();

  const personal = useQuery({
    queryKey: ['personal-data', activeCompanyId],
    queryFn: () => regloApi.getMyPersonalData(),
    enabled: !!activeCompanyId,
  });
  // Cittadinanza salvata non italiana: il nome dello stato dal suo codice.
  const savedIso = personal.data?.fields.citizenship?.toUpperCase() ?? null;
  const savedCountry = useQuery({
    queryKey: ['country-name', savedIso],
    enabled: !!savedIso && savedIso !== 'ITA',
    staleTime: Infinity,
    queryFn: async () => (await regloApi.searchCountries(savedIso!)).stati.find((st) => st.iso3 === savedIso)?.nome ?? null,
  });

  const [draft, setDraft] = useState<ResidenceDraft>(EMPTY_RESIDENCE);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !personal.data || (savedIso && savedIso !== 'ITA' && savedCountry.isLoading)) return;
    seeded.current = true;
    const d = draftFromPersonal(personal.data, savedCountry.data);
    setDraft(d);
  }, [personal.data, savedIso, savedCountry.isLoading, savedCountry.data]);

  const change = (patch: Partial<ResidenceDraft>) => {
    setDirty(true);
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const addressRef = useRef<TextInput>(null);
  const numberRef = useRef<TextInput>(null);
  const capRef = useRef<TextInput>(null);

  // Comune e cittadinanza: il foglio di ricerca, il tocco sceglie e chiude.
  const openPicker = (kind: 'residence' | 'citizenship') => {
    Keyboard.dismiss();
    birthPlacePickerStore.set({
      kind,
      birthDate: null,
      selectedCode: kind === 'residence' ? draft.municipality?.code ?? null : draft.citizenship?.iso3 ?? null,
      onPick: (place) => {
        if (kind === 'residence') {
          change({ municipality: { code: place.code, name: place.name, province: place.kind === 'municipality' ? place.province : null } });
        } else {
          change({ citizenship: place.code === ITALIAN.iso3 ? ITALIAN : { iso3: place.code, label: place.name } });
        }
      },
    });
    router.push(exit.sheet('luogo'));
  };

  const problems = residenceProblems(draft);

  const save = async () => {
    Keyboard.dismiss();
    setSaving(true);
    setError(null);
    try {
      const view = await regloApi.updateMyPersonalData(residencePatch(draft));
      queryClient.setQueryData(['personal-data', activeCompanyId], view);
      await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
      exit.done();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const leave = (go: () => void) => {
    if (dirty && !saving) {
      Alert.alert('Vuoi uscire senza salvare?', undefined, [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Esci', style: 'destructive', onPress: go },
      ]);
      return;
    }
    go();
  };

  return (
    <DossierStepShell
      stepKey="residence"
      direction={direction}
      progress={PROGRESS}
      onBack={exit.leave ? () => leave(exit.leave!) : undefined}
      onClose={exit.inFlow ? exit.close : () => leave(exit.close)}
      cta={{ title: 'Continua', onPress: save, loading: saving, disabled: problems.length > 0, testID: 'residence-cta' }}
    >
      <DossierStep title="Dove abiti" subtitle="Come sulla carta d'identità: controlla che sia giusta." error={error} testID="residence-step">
        <StepSelect
          label="Comune"
          value={draft.municipality ? municipalityLabel(draft.municipality) : null}
          placeholder="Scegli il comune"
          onPress={() => openPicker('residence')}
          testID="residence-comune"
        />
        {/* Anteprima 06: Indirizzo sopra, Civico e CAP affiancati, nella stessa cornice. */}
        <FieldGroup>
          <TextField
            ref={addressRef}
            label="Indirizzo"
            position="top"
            value={draft.address}
            onChangeText={(v) => change({ address: v })}
            placeholder="Via, piazza…"
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={41}
            returnKeyType="next"
            onSubmitEditing={() => numberRef.current?.focus()}
            testID="residence-address"
          />
          <View style={s.two}>
            <TextField
              ref={numberRef}
              label="Civico"
              position="bottom"
              value={draft.number}
              onChangeText={(v) => change({ number: v })}
              maxLength={6}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => capRef.current?.focus()}
              containerStyle={s.half}
              testID="residence-number"
            />
            <View style={s.seam} pointerEvents="none" />
            <TextField
              ref={capRef}
              label="CAP"
              position="bottom"
              value={draft.postalCode}
              onChangeText={(v) => change({ postalCode: v.replace(/\D/g, '') })}
              keyboardType="number-pad"
              maxLength={5}
              containerStyle={s.half}
              testID="residence-cap"
            />
          </View>
        </FieldGroup>
        <StepSelect
          label="Cittadinanza"
          value={draft.citizenship?.label ?? null}
          placeholder="Italiana o lo stato"
          onPress={() => openPicker('citizenship')}
          testID="residence-citizenship"
        />
      </DossierStep>
    </DossierStepShell>
  );
}

const s = StyleSheet.create({
  // Sopra la cornice del gruppo, come i campi raggruppati: il filo nero del campo acceso non resta coperto.
  two: { flexDirection: 'row', zIndex: 2 },
  half: { flex: 1 },
  // Filo fra Civico e CAP, come quello fra i campi del gruppo.
  seam: { width: 1, backgroundColor: '#B0B0B0', zIndex: 3 },
});
