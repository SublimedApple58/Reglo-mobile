import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import {
  EMPTY_RESIDENCE,
  ITALIAN,
  draftFromPersonal,
  matchPrefix,
  municipalityLabel,
  residencePatch,
  residenceProblems,
  wordStartsWith,
  type Citizenship,
  type ResidenceDraft,
  type ResidenceMunicipality,
} from '../residence';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';
import { StepField, SuggestionRow } from './StepParts';

/**
 * REG-855 — residenza e cittadinanza (anteprima m08 «Dove abiti»): comune
 * dall'elenco ufficiale (solo comuni di oggi) con i suggerimenti sotto il
 * campo, indirizzo, civico e CAP; sotto, la cittadinanza (Italiana o uno
 * stato dall'elenco). Il luogo di nascita, anche all'estero, sta nel passo
 * della tessera (REG-853). «Continua» salva l'anagrafica confermata.
 */

const PROGRESS = 0.44;
const SUGG_IN = FadeIn.duration(180).reduceMotion(ReduceMotion.Never);
const SUGG_OUT = FadeOut.duration(120).reduceMotion(ReduceMotion.Never);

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
  const [comuneText, setComuneText] = useState('');
  const [citizenshipText, setCitizenshipText] = useState('');
  const [focus, setFocus] = useState<'comune' | 'citizenship' | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !personal.data || (savedIso && savedIso !== 'ITA' && savedCountry.isLoading)) return;
    seeded.current = true;
    const d = draftFromPersonal(personal.data, savedCountry.data);
    setDraft(d);
    setComuneText(d.municipality ? municipalityLabel(d.municipality) : '');
    setCitizenshipText(d.citizenship?.label ?? '');
  }, [personal.data, savedIso, savedCountry.isLoading, savedCountry.data]);

  const change = (patch: Partial<ResidenceDraft>) => {
    setDirty(true);
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const addressRef = useRef<TextInput>(null);
  const numberRef = useRef<TextInput>(null);
  const capRef = useRef<TextInput>(null);

  // Suggerimenti del comune (comuni di oggi).
  const comuneQuery = useDeferredValue(comuneText.trim());
  const searchingComune = focus === 'comune' && comuneQuery.length >= 2 && !draft.municipality;
  const comuni = useQuery({
    queryKey: ['residence-comuni', comuneQuery],
    enabled: searchingComune,
    staleTime: 60 * 60 * 1000,
    placeholderData: (prev) => prev,
    queryFn: async () =>
      (await regloApi.searchResidenceMunicipalities(comuneQuery)).comuni.map(
        (c): ResidenceMunicipality => ({ code: c.catastale, name: c.nome, province: c.provincia.sigla }),
      ),
  });

  // Suggerimenti della cittadinanza: «Italiana» e gli stati.
  const citizenshipQuery = useDeferredValue(citizenshipText.trim());
  const searchingCitizenship = focus === 'citizenship' && !draft.citizenship;
  const countries = useQuery({
    queryKey: ['citizenship-stati', citizenshipQuery],
    enabled: searchingCitizenship && citizenshipQuery.length >= 2,
    staleTime: 60 * 60 * 1000,
    placeholderData: (prev) => prev,
    queryFn: async () =>
      (await regloApi.searchCountries(citizenshipQuery)).stati
        .filter((st) => st.iso3)
        .map((st): Citizenship => ({ iso3: st.iso3!, label: st.nome })),
  });
  const citizenshipOptions = useMemo(() => {
    if (!searchingCitizenship) return [];
    const q = citizenshipQuery.toLowerCase();
    const italian = !q || 'italiana'.startsWith(q) || 'italia'.startsWith(q) ? [ITALIAN] : [];
    const states = q.length >= 2 ? (countries.data ?? []).filter((c) => wordStartsWith(c.label, q)) : [];
    return [...italian, ...states].slice(0, 5);
  }, [searchingCitizenship, citizenshipQuery, countries.data]);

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

  const comuneSuggestions = searchingComune ? comuni.data ?? [] : [];

  return (
    <DossierStepShell
      stepKey="residence"
      direction={direction}
      progress={PROGRESS}
      onBack={exit.leave ? () => leave(exit.leave!) : undefined}
      onClose={exit.inFlow ? exit.close : () => leave(exit.close)}
      cta={{ title: 'Continua', onPress: save, loading: saving, disabled: problems.length > 0, testID: 'residence-cta' }}
    >
      <DossierStep
        title="Dove abiti"
        subtitle="Come sulla carta d'identità: controlla che sia giusta."
        error={error}
        revealKey={focus === 'citizenship' ? `cittadinanza-${citizenshipOptions.length}` : null}
        testID="residence-step"
      >
        <StepField
          label="Comune"
          value={comuneText}
          onChangeText={(v) => {
            setComuneText(v);
            if (draft.municipality) change({ municipality: null });
            else setDirty(true);
          }}
          onFocus={() => setFocus('comune')}
          onBlur={() => setFocus((f) => (f === 'comune' ? null : f))}
          placeholder="Scrivi il comune"
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitEditing={() => addressRef.current?.focus()}
          testID="residence-comune"
          below={
            comuneSuggestions.length ? (
              <Animated.View entering={SUGG_IN} exiting={SUGG_OUT} style={s.sugg}>
                <DossierList>
                  {comuneSuggestions.map((c) => (
                    <SuggestionRow
                      key={c.code}
                      name={c.name}
                      bold={matchPrefix(c.name, comuneQuery)}
                      trailing={c.province}
                      onPress={() => {
                        change({ municipality: c });
                        setComuneText(municipalityLabel(c));
                        addressRef.current?.focus();
                      }}
                      testID={`residence-comune-${c.code}`}
                    />
                  ))}
                </DossierList>
              </Animated.View>
            ) : null
          }
        />
        <StepField
          ref={addressRef}
          label="Indirizzo"
          value={draft.address}
          onChangeText={(v) => change({ address: v })}
          placeholder="Via, piazza…"
          autoCapitalize="words"
          maxLength={41}
          returnKeyType="next"
          onSubmitEditing={() => numberRef.current?.focus()}
          testID="residence-address"
        />
        <View style={s.two}>
          <StepField
            ref={numberRef}
            label="Civico"
            value={draft.number}
            onChangeText={(v) => change({ number: v })}
            maxLength={6}
            autoCapitalize="characters"
            returnKeyType="next"
            onSubmitEditing={() => capRef.current?.focus()}
            style={s.half}
            testID="residence-number"
          />
          <StepField
            ref={capRef}
            label="CAP"
            value={draft.postalCode}
            onChangeText={(v) => change({ postalCode: v.replace(/\D/g, '') })}
            keyboardType="number-pad"
            maxLength={5}
            style={s.half}
            testID="residence-cap"
          />
        </View>
        <StepField
          label="Cittadinanza"
          value={citizenshipText}
          onChangeText={(v) => {
            setCitizenshipText(v);
            if (draft.citizenship) change({ citizenship: null });
            else setDirty(true);
          }}
          onFocus={() => setFocus('citizenship')}
          onBlur={() => setFocus((f) => (f === 'citizenship' ? null : f))}
          placeholder="Italiana o lo stato"
          autoCapitalize="words"
          testID="residence-citizenship"
          below={
            citizenshipOptions.length ? (
              <Animated.View entering={SUGG_IN} exiting={SUGG_OUT} style={s.sugg}>
                <DossierList>
                  {citizenshipOptions.map((c) => (
                    <SuggestionRow
                      key={c.iso3}
                      name={c.label}
                      bold={matchPrefix(c.label, citizenshipQuery)}
                      onPress={() => {
                        change({ citizenship: c });
                        setCitizenshipText(c.label);
                        Keyboard.dismiss();
                      }}
                      testID={`residence-citizenship-${c.iso3}`}
                    />
                  ))}
                </DossierList>
              </Animated.View>
            ) : null
          }
        />
      </DossierStep>
    </DossierStepShell>
  );
}

const s = StyleSheet.create({
  sugg: { marginTop: 0 },
  two: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});
