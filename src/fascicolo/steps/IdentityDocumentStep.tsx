import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { ClaySegmented } from '../../components/clay';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { useSession } from '../../context/SessionContext';
import { formatItalianDate } from '../../dossier/documentReading';
import { useDocumentReading } from '../../dossier/useDocumentReading';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { CLAY } from '../../theme/clay';
import type { DocumentReading, IdentityDocumentType } from '../../types/regloApi';
import {
  identityChanged,
  EMPTY_IDENTITY,
  IDENTITY_TYPES,
  READING_KIND,
  SIDE_LABEL,
  applyReading,
  draftFromDocument,
  identityComplete,
  identityCta,
  identityPatch,
  nextSide,
  shownNumber,
  sidesFor,
  type IdentityDraft,
  type Side,
} from '../identityDocument';
import { uploadDocumentImage } from '../uploadDocumentImage';
import { useDossierExit, useDossierFlow } from '../dossierFlow';
import { clearIdentityDraft, loadIdentityDraft, saveIdentityDraft } from '../identityDraftStore';
import { DossierStep, DossierStepShell, RedoReason, useStepDirection } from './DossierStepShell';
import { DocSlot, RowValue, StepRow, TablePhoto } from './StepParts';

/**
 * REG-854 — documento d'identità (anteprima m07): tipo sul segmentato, davanti
 * e dietro (scanner di sistema, una faccia per volta), numero e scadenza letti
 * dal telefono (REG-850) e correggibili sulla riga. La CTA dice la prossima
 * cosa da fare («Fotografa il retro»), poi «Salva»: carica le foto su R2 con
 * l'URL firmato e scrive la voce `identity` confermata (REG-849).
 */

const PROGRESS = 0.32;
const REQUIREMENT = 'identity';
const WHEEL_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);
const WHEEL_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);
const ROWS_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

const yearsFromNow = (years: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return d;
};
const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? (e instanceof Error && e.message ? e.message : 'Non siamo riusciti a salvare. Riprova.');
};

export function IdentityDocumentStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId, user } = useSession();
  const userId = user?.id ?? null;
  const direction = useStepDirection();
  const exit = useDossierExit();
  // Rimandato dalla segreteria («Da sistemare»): «Salva» si accende solo se è cambiato qualcosa.
  const redo = Boolean(useDossierFlow()?.notice);
  const scanner = useDocumentReading();

  const documents = useQuery({
    queryKey: ['student-documents', activeCompanyId],
    queryFn: () => regloApi.getMyDocuments(),
    enabled: !!activeCompanyId,
    // Si parte sempre dalla risposta fresca: gli indirizzi delle foto durano 5 minuti
    // e i dati in cache possono essere quelli di prima di un rimando della segreteria.
    refetchOnMount: 'always',
  });
  const fresh = documents.isFetchedAfterMount;
  const saved = useMemo(
    () => draftFromDocument(documents.data?.items.find((i) => i.requirement.key === REQUIREMENT)),
    [documents.data],
  );

  const [draft, setDraft] = useState<IdentityDraft>(EMPTY_IDENTITY);
  const [dirty, setDirty] = useState(false);
  const seeded = useRef(false);
  useEffect(() => {
    // Prima quello che c'è in cache (niente attesa), poi la risposta fresca: se
    // l'allievo nel frattempo ha già cambiato qualcosa, vince quello che ha fatto.
    if (seeded.current || !documents.data) return;
    if (dirty) {
      if (fresh) seeded.current = true;
      return;
    }
    setDraft(saved);
    if (!fresh) return;
    seeded.current = true;
    // Flusso unico: foto già scattate e non ancora salvate (app chiusa a metà) tornano com'erano.
    if (!userId) return;
    void loadIdentityDraft(userId).then((local) => {
      if (!local) return;
      setDirty(true);
      setDraft((d) => ({
        ...d,
        type: local.type,
        number: local.number || d.number,
        expiresAt: local.expiresAt ?? d.expiresAt,
        // Una faccia rifatta in locale vince su quella del server; l'altra resta quella salvata, se il tipo è lo stesso.
        front: local.front ? { uri: local.front } : local.type === d.type ? d.front : null,
        back: local.back ? { uri: local.back } : local.type === d.type ? d.back : null,
      }));
    });
    // `dirty` si legge al momento: non deve far ripartire la semina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents.data, fresh, saved, userId]);

  // Ogni modifica si tiene sul telefono (con un filo di ritardo) finché non si salva.
  useEffect(() => {
    if (!dirty || !userId) return;
    const t = setTimeout(() => void saveIdentityDraft(userId, draft), 300);
    return () => clearTimeout(t);
  }, [dirty, draft, userId]);

  const [readingSide, setReadingSide] = useState<Side | null>(null);
  const readings = useRef<Partial<Record<Side, DocumentReading>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [numberFocused, setNumberFocused] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const numberRef = useRef<TextInput>(null);

  const change = (patch: Partial<IdentityDraft>) => {
    setDirty(true);
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const setType = (type: IdentityDocumentType) => {
    if (type === draft.type) return;
    readings.current = {};
    change({ type, front: null, back: null, number: '', expiresAt: null });
  };

  const photograph = async (side: Side) => {
    Keyboard.dismiss();
    setDateOpen(false);
    setError(null);
    // Binario senza scanner: la fotocamera di sempre, numero e scadenza a mano.
    if (scanner.phase === 'unavailable') {
      const shot = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      if (shot.canceled || !shot.assets[0]) return;
      change({ [side]: { uri: shot.assets[0].uri } } as Partial<IdentityDraft>);
      return;
    }
    scanner.lastPages.current = [];
    setReadingSide(side);
    const reading = await scanner.scan(READING_KIND[draft.type], { maxPages: 1 });
    setReadingSide(null);
    const page = scanner.lastPages.current[0];
    if (!page) return; // annullato
    if (reading) readings.current[side] = reading;
    setDirty(true);
    setDraft((d) => applyReading({ ...d, [side]: { uri: page.uri } }, reading));
  };

  const pick = async (target: Side) => {
    Keyboard.dismiss();
    setDateOpen(false);
    setError(null);
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 }).catch(() => null);
    const uri = picked && !picked.canceled ? picked.assets[0]?.uri : null;
    if (uri) change({ [target]: { uri } } as Partial<IdentityDraft>);
  };

  const save = async () => {
    Keyboard.dismiss();
    setDateOpen(false);
    setSaving(true);
    setError(null);
    try {
      const keys: Partial<Record<Side, string>> = {};
      for (const side of sidesFor(draft.type)) {
        const uri = draft[side]?.uri;
        if (uri) keys[side] = await uploadDocumentImage(uri);
      }
      const readData = Object.keys(readings.current).length
        ? Object.fromEntries(Object.entries(readings.current).map(([k, r]) => [k, r?.fields ?? null]))
        : undefined;
      await regloApi.putMyDocument(REQUIREMENT, identityPatch(draft, keys, readData));
      // Salvato sul server: le foto sul telefono non servono più.
      setDirty(false);
      if (userId) await clearIdentityDraft(userId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-documents', activeCompanyId] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) }),
      ]);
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
        {
          text: 'Esci',
          style: 'destructive',
          onPress: () => {
            // Uscita senza salvare, scelta dall'allievo: le foto tenute sul telefono si buttano.
            if (userId) void clearIdentityDraft(userId);
            go();
          },
        },
      ]);
      return;
    }
    go();
  };

  const side = nextSide(draft);
  const busy = readingSide !== null || saving;
  const reading = (s: Side) => readingSide === s && scanner.phase === 'reading';
  const showRows = Boolean(draft.front || draft.number || draft.expiresAt);
  // Tavola 6 «Documento»: fatte le foto, le foto vere appoggiate sul tavolo al posto delle caselle.
  const photos = !side && !redo && sidesFor(draft.type).every((sd) => draft[sd]?.uri || draft[sd]?.url);
  const expiresValue = draft.expiresAt ? new Date(`${draft.expiresAt}T12:00:00`) : yearsFromNow(5);

  const onDate = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setDateOpen(false);
    if (event.type === 'dismissed' || !date) return;
    change({ expiresAt: toIso(date) });
  };

  return (
    <DossierStepShell
      stepKey="identity"
      direction={direction}
      progress={PROGRESS}
      onBack={exit.leave ? () => leave(exit.leave!) : undefined}
      onClose={exit.inFlow ? exit.close : () => leave(exit.close)}
      cta={{
        title: identityCta(draft),
        onPress: () => (side ? photograph(side) : save()),
        loading: busy,
        disabled: !side && (!identityComplete(draft) || (redo && !identityChanged(draft, saved))),
        testID: 'identity-cta',
      }}
      // Chi il documento l'ha già fotografato lo prende dalla libreria (numero e scadenza a mano).
      secondary={side && !busy ? { title: 'Scegli dalla libreria', onPress: () => void pick(side), testID: 'identity-library' } : null}
    >
      <DossierStep title="Il tuo documento" subtitle={photos ? null : 'Davanti e dietro, senza riflessi.'} error={error} testID="identity-step">
        <ClaySegmented
          options={IDENTITY_TYPES.map((t) => ({ value: t.value, label: t.label }))}
          value={draft.type === 'paper_identity_card' ? 'identity_card' : draft.type}
          onChange={(v) => setType(v as IdentityDocumentType)}
          height={photos ? 40 : 46}
          fontSize={photos ? 15 : 14}
          // Tavola 6: 20 sotto il titolo e 4 di margine ai lati (il corpo ne dà 28 e 0).
          style={photos ? s.typeTight : undefined}
          disabled={busy}
          testID="identity-type"
        />
        {photos ? (
          <Animated.View entering={ROWS_IN} style={s.photos}>
            {sidesFor(draft.type).map((sd) => (
              <TablePhoto
                key={sd}
                uri={(draft[sd]?.uri ?? draft[sd]?.url)!}
                aspect={draft.type === 'passport' ? 1.42 : 1.586}
                width={sd === 'front' ? 250 : 92}
                radius={sd === 'front' ? 12 : 7}
                rotate={sd === 'front' ? -2 : 3}
                small={sd === 'back'}
                onPress={busy ? undefined : () => photograph(sd)}
                testID={`identity-photo-${sd}`}
              />
            ))}
          </Animated.View>
        ) : (
        <View style={s.slots}>
          {sidesFor(draft.type).map((sd) => (
            <DocSlot
              key={sd}
              label={SIDE_LABEL[draft.type][sd]}
              image={draft[sd]?.uri ?? draft[sd]?.url ?? null}
              done={Boolean(draft[sd])}
              // Rimandato: la foto di prima non è a posto finché non la rifai.
              redo={redo && !draft[sd]?.uri}
              reading={reading(sd)}
              onPress={busy ? undefined : () => photograph(sd)}
              testID={`identity-slot-${sd}`}
            />
          ))}
          {draft.type === 'passport' ? <View style={s.slotSpacer} /> : null}
        </View>
        )}
        <RedoReason />
        {showRows ? (
          <Animated.View entering={ROWS_IN}>
            <DossierList data={photos}>
              <StepRow label="Numero" onPress={() => numberRef.current?.focus()} testID="identity-row-number">
                <TextInput
                  ref={numberRef}
                  style={[s.input, (numberFocused || photos) && s.inputFocused, photos && s.inputData]}
                  value={numberFocused ? draft.number : shownNumber(draft.number)}
                  onChangeText={(v) => change({ number: v.toUpperCase() })}
                  onFocus={() => {
                    setDateOpen(false);
                    setNumberFocused(true);
                  }}
                  onBlur={() => setNumberFocused(false)}
                  placeholder="Scrivi"
                  placeholderTextColor={CLAY.ink4}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={20}
                  returnKeyType="done"
                  testID="identity-number"
                />
              </StepRow>
              <StepRow
                label="Scade il"
                onPress={() => {
                  Keyboard.dismiss();
                  setDateOpen((o) => !o);
                }}
                testID="identity-row-expires"
                below={
                  dateOpen && Platform.OS === 'ios' ? (
                    <Animated.View entering={WHEEL_IN} exiting={WHEEL_OUT} style={s.wheel}>
                      <DateTimePicker
                        value={expiresValue}
                        mode="date"
                        display="spinner"
                        locale="it-IT"
                        minimumDate={new Date()}
                        maximumDate={yearsFromNow(20)}
                        onChange={onDate}
                        themeVariant="light"
                      />
                    </Animated.View>
                  ) : null
                }
              >
                <RowValue placeholder="Scegli">{draft.expiresAt ? formatItalianDate(draft.expiresAt) : null}</RowValue>
              </StepRow>
            </DossierList>
          </Animated.View>
        ) : null}
        {dateOpen && Platform.OS === 'android' ? (
          <DateTimePicker value={expiresValue} mode="date" minimumDate={new Date()} maximumDate={yearsFromNow(20)} onChange={onDate} />
        ) : null}
      </DossierStep>
    </DossierStepShell>
  );
}

const s = StyleSheet.create({
  slots: { flexDirection: 'row', gap: 12 },
  slotSpacer: { flex: 1 },
  input: { flex: 1, fontSize: 16, color: CLAY.ink3, textAlign: 'right', paddingVertical: 0 },
  inputFocused: { color: CLAY.ink },
  inputData: { fontSize: 17 },
  typeTight: { marginTop: -8, marginHorizontal: -4 },
  // Tavola 6: 22 sotto il selettore (il corpo dà 18), fronte e retro in basso allineati.
  photos: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 4, marginBottom: 6 },
  wheel: { alignItems: 'center', paddingBottom: 8 },
});
