import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { isDocumentScannerAvailable, scanDocumentPages } from '../../../modules/document-scanner/src';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { SkeletonBlock } from '../../components/Skeleton';
import { useSession } from '../../context/SessionContext';
import { formatItalianDate } from '../../dossier/documentReading';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { CLAY } from '../../theme/clay';
import { useDossierExit, useDossierFlow } from '../dossierFlow';
import {
  EMPTY_EXTRA,
  PERMIT_KEY,
  extraAsksDetails,
  extraChanged,
  extraComplete,
  extraCta,
  extraDraftFrom,
  extraNextSide,
  extraPatch,
  extraSides,
  type ExtraDraft,
  type ExtraSide,
} from '../extraDocument';
import { shownNumber } from '../identityDocument';
import { uploadDocumentImage } from '../uploadDocumentImage';
import { DossierStep, DossierStepShell, useStepDirection, RedoReason } from './DossierStepShell';
import { DocSlot, RowValue, StepRow } from './StepParts';

/**
 * Flusso unico (10/12/2026) — il passo di caricamento per i documenti che non
 * avevano una schermata: il permesso di soggiorno e i documenti in più chiesti
 * dall'autoscuola (`other:<chiave>`). Stesso disegno del documento d'identità
 * (REG-854, m07): le facce da fotografare con lo scanner di sistema, la faccia
 * fatta con la spunta, la CTA che dice la prossima cosa e poi «Salva». Per il
 * permesso anche numero e scadenza; per gli altri bastano le foto.
 *
 * Quando la segreteria l'ha rimandato indietro («Da sistemare») il motivo sta
 * in cima (lo mostra il guscio) e «Salva» si accende solo se è cambiato
 * qualcosa: rimandare le stesse foto non chiuderebbe la richiesta.
 */

const PROGRESS = 0.38;
const WHEEL_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);
const WHEEL_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);
const ROWS_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

const SIDE_LABEL: Record<ExtraSide, string> = { front: 'Davanti', back: 'Dietro' };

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

/** Una foto già fatta, dalla libreria del telefono. */
async function pickPhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
  return picked.canceled ? null : (picked.assets[0]?.uri ?? null);
}

/** Una foto del documento: lo scanner di sistema; senza, la fotocamera; senza nemmeno quella, la libreria. */
async function takePhoto(): Promise<string | null> {
  if (isDocumentScannerAvailable()) {
    const scanned = await scanDocumentPages(1);
    return scanned.cancelled ? null : (scanned.pages[0]?.uri ?? null);
  }
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (permission.granted) {
      const shot = await ImagePicker.launchCameraAsync({ quality: 0.85 });
      return shot.canceled ? null : (shot.assets[0]?.uri ?? null);
    }
  } catch {
    // Nessuna fotocamera (simulatore): si passa alla libreria.
  }
  return pickPhoto();
}

export function ExtraDocumentStep({ requirement }: { /** `residence_permit` oppure `other:<chiave>`. */ requirement: string }) {
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  // Rimandato dalla segreteria: «Salva» solo con qualcosa di nuovo.
  const redo = Boolean(useDossierFlow()?.notice);
  const details = extraAsksDetails(requirement);

  const documents = useQuery({
    queryKey: ['student-documents', activeCompanyId],
    queryFn: () => regloApi.getMyDocuments(),
    enabled: !!activeCompanyId,
    // Sempre la risposta fresca: gli indirizzi delle foto durano 5 minuti.
    refetchOnMount: 'always',
  });
  const fresh = documents.isFetchedAfterMount;
  const item = documents.data?.items.find((i) => i.requirement.key === requirement) ?? null;
  const twoSided = item?.requirement.twoSided ?? requirement === PERMIT_KEY;
  const title = item?.requirement.label ?? (requirement === PERMIT_KEY ? 'Permesso di soggiorno' : 'Il documento');
  const saved = useMemo(() => extraDraftFrom(item), [item]);

  const [draft, setDraft] = useState<ExtraDraft>(EMPTY_EXTRA);
  const [dirty, setDirty] = useState(false);
  const seeded = useRef(false);
  useEffect(() => {
    // Prima la cache, poi la risposta fresca; se l'allievo ha già cambiato qualcosa vince lui.
    if (seeded.current || !documents.data) return;
    if (dirty) {
      if (fresh) seeded.current = true;
      return;
    }
    setDraft(saved);
    if (fresh) seeded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents.data, fresh, saved]);

  const [shooting, setShooting] = useState<ExtraSide | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [numberFocused, setNumberFocused] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const numberRef = useRef<TextInput>(null);

  const change = (patch: Partial<ExtraDraft>) => {
    setDirty(true);
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const photograph = async (side: ExtraSide, from: 'camera' | 'library' = 'camera') => {
    Keyboard.dismiss();
    setDateOpen(false);
    setError(null);
    setShooting(side);
    try {
      const uri = await (from === 'library' ? pickPhoto() : takePhoto());
      if (uri) change({ [side]: { uri } } as Partial<ExtraDraft>);
    } catch {
      setError(
        from === 'library'
          ? 'Non siamo riusciti ad aprire la libreria. Riprova.'
          : 'Non siamo riusciti ad aprire la fotocamera. Riprova, oppure scegli la foto dalla libreria.',
      );
    } finally {
      setShooting(null);
    }
  };

  const save = async () => {
    Keyboard.dismiss();
    setDateOpen(false);
    setSaving(true);
    setError(null);
    try {
      const keys: Partial<Record<ExtraSide, string>> = {};
      for (const side of extraSides(twoSided)) {
        const uri = draft[side]?.uri;
        if (uri) keys[side] = await uploadDocumentImage(uri);
      }
      await regloApi.putMyDocument(requirement, extraPatch(draft, keys, details));
      setDirty(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-documents', activeCompanyId] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) }),
      ]);
      exit.done();
    } catch (e) {
      setError(errorText(e));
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

  const side = extraNextSide(draft, twoSided);
  const busy = shooting !== null || saving;
  const ready = extraComplete(draft, twoSided, details) && (!redo || extraChanged(draft, saved));
  const showRows = details && Boolean(draft.front || draft.number || draft.expiresAt);
  const expiresValue = draft.expiresAt ? new Date(`${draft.expiresAt}T12:00:00`) : yearsFromNow(2);

  const onDate = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setDateOpen(false);
    if (event.type === 'dismissed' || !date) return;
    change({ expiresAt: toIso(date) });
  };

  return (
    <DossierStepShell
      stepKey="extra-document"
      direction={direction}
      progress={PROGRESS}
      onBack={exit.leave ? () => leave(exit.leave!) : undefined}
      onClose={exit.inFlow ? exit.close : () => leave(exit.close)}
      cta={{
        title: extraCta(draft, twoSided),
        onPress: () => (side ? photograph(side) : save()),
        loading: busy,
        disabled: !side && !ready,
        testID: 'extra-document-cta',
      }}
      // Chi il documento l'ha già fotografato lo prende dalla libreria.
      secondary={
        side && !saving
          ? { title: 'Scegli dalla libreria', onPress: () => photograph(side, 'library'), disabled: busy, testID: 'extra-document-library' }
          : null
      }
    >
      <DossierStep
        title={title}
        subtitle={twoSided ? 'Davanti e dietro, senza riflessi.' : 'Una foto intera, senza riflessi.'}
        error={error}
        testID="extra-document-step"
      >
        {!documents.data ? (
          <View style={s.slots}>
            <SkeletonBlock width="48%" height={112} radius={22} />
            <SkeletonBlock width="48%" height={112} radius={22} />
          </View>
        ) : (
          <View style={s.slots}>
            {extraSides(twoSided).map((sd) => (
              <DocSlot
                key={sd}
                label={twoSided ? SIDE_LABEL[sd] : 'Documento'}
                image={draft[sd]?.uri ?? draft[sd]?.url ?? null}
                done={Boolean(draft[sd])}
                redo={redo && !draft[sd]?.uri}
                reading={shooting === sd}
                onPress={busy ? undefined : () => photograph(sd)}
                testID={`extra-document-slot-${sd}`}
              />
            ))}
            {twoSided ? null : <View style={s.slotSpacer} />}
          </View>
        )}
        <RedoReason />
        {showRows ? (
          <Animated.View entering={ROWS_IN}>
            <DossierList>
              <StepRow label="Numero" onPress={() => numberRef.current?.focus()} testID="extra-document-row-number">
                <TextInput
                  ref={numberRef}
                  style={[s.input, numberFocused && s.inputFocused]}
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
                  testID="extra-document-number"
                />
              </StepRow>
              <StepRow
                label="Scade il"
                onPress={() => {
                  Keyboard.dismiss();
                  setDateOpen((o) => !o);
                }}
                testID="extra-document-row-expires"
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
  wheel: { alignItems: 'center', paddingBottom: 8 },
});
