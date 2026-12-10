import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { ClaySegmented, Icon3D } from '../../components/clay';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { useSession } from '../../context/SessionContext';
import { formatItalianDate } from '../../dossier/documentReading';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { isDocumentScannerAvailable, scanDocumentPages } from '../../../modules/document-scanner/src';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { MedicalDoctorType } from '../../types/regloApi';
import {
  medicalChanged,
  DOCTOR_TYPES,
  EMPTY_MEDICAL,
  draftFromServer,
  medicalComplete,
  medicalHistoryMissing,
  medicalPatch,
  targetCaseId,
  type MedicalDraft,
} from '../medicalCertificate';
import { uploadDocumentImage } from '../uploadDocumentImage';
import { useDossierExit, useDossierFlow } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection, RedoReason } from './DossierStepShell';
import { CaptureFrame, RowValue, StepField, StepRow } from './StepParts';

/**
 * REG-857 — certificato medico (anteprima m10), si può rimandare. Niente AI:
 * «Fotografa la ricevuta» (scanner di sistema, una pagina), poi il protocollo
 * si scrive a mano con la foto accanto, con la data della visita e chi l'ha
 * fatta (medico o commissione: la scadenza la calcola il server, REG-851).
 * «Salva» carica la foto (documento `medical_receipt`) e scrive il certificato
 * sulla pratica. L'anamnestico lo verifica a mano la segreteria (REG-962):
 * qui si vede solo se manca. «Più tardi» chiude.
 */

const PROGRESS = 0.68;
const RECEIPT = 'medical_receipt';
const WHEEL_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);
const WHEEL_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);

const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const monthsAgo = (months: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d;
};
const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? (e instanceof Error && e.message ? e.message : 'Non siamo riusciti a salvare. Riprova.');
};

export function MedicalCertificateStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  const redo = Boolean(useDossierFlow()?.notice);

  const certificate = useQuery({
    queryKey: ['medical-certificate', activeCompanyId],
    queryFn: () => regloApi.getMyMedicalCertificate(),
    enabled: !!activeCompanyId,
    refetchOnMount: 'always',
  });
  const documents = useQuery({
    queryKey: ['student-documents', activeCompanyId],
    queryFn: () => regloApi.getMyDocuments(),
    enabled: !!activeCompanyId,
    // Gli indirizzi delle foto durano 5 minuti: si rilegge sempre.
    refetchOnMount: 'always',
  });
  const history = useQuery({
    queryKey: ['medical-history', activeCompanyId],
    queryFn: () => regloApi.getMyMedicalHistory(),
    enabled: !!activeCompanyId,
  });

  const caseId = targetCaseId(certificate.data?.certificates);
  const saved = useMemo(
    () =>
      draftFromServer(
        certificate.data?.certificates[0],
        documents.data?.items.find((i) => i.requirement.key === RECEIPT),
      ),
    [certificate.data, documents.data],
  );

  const [draft, setDraft] = useState<MedicalDraft>(EMPTY_MEDICAL);
  const [dirty, setDirty] = useState(false);
  const seeded = useRef(false);
  useEffect(() => {
    // Prima la cache, poi la risposta fresca; se l'allievo ha già cambiato qualcosa vince lui.
    if (seeded.current || !certificate.data || !documents.data) return;
    const fresh = certificate.isFetchedAfterMount && documents.isFetchedAfterMount;
    if (dirty) {
      if (fresh) seeded.current = true;
      return;
    }
    setDraft(saved);
    if (fresh) seeded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificate.data, certificate.isFetchedAfterMount, documents.data, documents.isFetchedAfterMount, saved]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const protocolRef = useRef<TextInput>(null);

  const change = (patch: Partial<MedicalDraft>) => {
    setDirty(true);
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const photograph = async () => {
    Keyboard.dismiss();
    setDateOpen(false);
    setError(null);
    let uri: string | null = null;
    try {
      if (isDocumentScannerAvailable()) {
        const scanned = await scanDocumentPages(1);
        uri = scanned.cancelled ? null : (scanned.pages[0]?.uri ?? null);
      } else {
        // Binario senza scanner: la fotocamera di sempre.
        const shot = await ImagePicker.launchCameraAsync({ quality: 0.85 });
        uri = shot.canceled ? null : (shot.assets[0]?.uri ?? null);
      }
    } catch {
      setError('Non siamo riusciti ad aprire la fotocamera. Riprova.');
      return;
    }
    if (!uri) return; // annullato
    direction.value = 1;
    change({ receipt: { uri } });
    setTimeout(() => protocolRef.current?.focus(), 320);
  };

  const today = toIso(new Date());
  const save = async () => {
    Keyboard.dismiss();
    setDateOpen(false);
    setSaving(true);
    setError(null);
    try {
      if (draft.receipt?.uri) {
        const frontKey = await uploadDocumentImage(draft.receipt.uri);
        await regloApi.putMyDocument(RECEIPT, { frontKey, confirm: true });
      }
      await regloApi.putMyMedicalCertificate(medicalPatch(draft, caseId));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['medical-certificate', activeCompanyId] }),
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
        { text: 'Esci', style: 'destructive', onPress: go },
      ]);
      return;
    }
    go();
  };

  const onDate = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setDateOpen(false);
    if (event.type === 'dismissed' || !date) return;
    change({ visitAt: toIso(date) });
  };
  const visitValue = draft.visitAt ? new Date(`${draft.visitAt}T12:00:00`) : new Date();
  const receiptImage = draft.receipt?.uri ?? draft.receipt?.url ?? null;

  // m10: ancora niente ricevuta.
  if (!draft.receipt) {
    return (
      <DossierStepShell
        stepKey="medical-photo"
        direction={direction}
        progress={PROGRESS}
        onBack={exit.leave}
        onClose={exit.close}
        cta={{ title: 'Fotografa la ricevuta', onPress: photograph, testID: 'medical-cta' }}
        secondary={{ title: 'Più tardi', onPress: exit.later, testID: 'medical-later' }}
      >
        <DossierStep
          hero={<Icon3D source={VITA_ART.certificato} size={64} />}
          title="Il certificato medico"
          subtitle="Fotografa la ricevuta che ti dà il medico. Se non ce l'hai ancora, ti ricordiamo noi."
          error={error}
          testID="medical-step"
        >
          <CaptureFrame style={s.frame} />
        </DossierStep>
      </DossierStepShell>
    );
  }

  // Protocollo a mano, con la foto accanto.
  return (
    <DossierStepShell
      stepKey="medical-details"
      direction={direction}
      progress={PROGRESS}
      onBack={exit.leave ? () => leave(exit.leave!) : undefined}
      onClose={exit.inFlow ? exit.close : () => leave(exit.close)}
      cta={{
        title: 'Salva',
        onPress: save,
        loading: saving,
        // Rimandato dalla segreteria: rimandare gli stessi dati non chiuderebbe la richiesta.
        disabled: !medicalComplete(draft, today) || (redo && !medicalChanged(draft, saved)),
        testID: 'medical-cta',
      }}
    >
      <DossierStep
        title="Il certificato medico"
        subtitle="Scrivi il protocollo che leggi sulla ricevuta."
        error={error}
        testID="medical-details"
      >
        <View style={s.protocolRow}>
          <Pressable
            onPress={saving ? undefined : photograph}
            style={({ pressed }) => [s.thumb, CLAY_SHADOW.raise, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Ricevuta. Rifai la foto"
            testID="medical-receipt"
          >
            {receiptImage ? <Image source={{ uri: receiptImage }} style={s.thumbImage} resizeMode="cover" /> : null}
          </Pressable>
          <StepField
            ref={protocolRef}
            label="Protocollo"
            value={draft.protocol}
            onChangeText={(v) => change({ protocol: v.toUpperCase() })}
            onFocus={() => setDateOpen(false)}
            placeholder="Scrivi"
            autoCapitalize="characters"
            maxLength={40}
            returnKeyType="done"
            style={s.protocolField}
            testID="medical-protocol"
          />
        </View>
        <RedoReason />
        <ClaySegmented
          options={DOCTOR_TYPES.map((t) => ({ value: t.value, label: t.label }))}
          value={draft.doctorType}
          onChange={(v) => change({ doctorType: v as MedicalDoctorType })}
          height={46}
          fontSize={14}
          disabled={saving}
          testID="medical-doctor"
        />
        <DossierList>
          <StepRow
            label="Visita del"
            onPress={() => {
              Keyboard.dismiss();
              setDateOpen((o) => !o);
            }}
            testID="medical-row-visit"
            below={
              dateOpen && Platform.OS === 'ios' ? (
                <Animated.View entering={WHEEL_IN} exiting={WHEEL_OUT} style={s.wheel}>
                  <DateTimePicker
                    value={visitValue}
                    mode="date"
                    display="spinner"
                    locale="it-IT"
                    minimumDate={monthsAgo(12)}
                    maximumDate={new Date()}
                    onChange={onDate}
                    themeVariant="light"
                  />
                </Animated.View>
              ) : null
            }
          >
            <RowValue placeholder="Scegli">{draft.visitAt ? formatItalianDate(draft.visitAt) : null}</RowValue>
          </StepRow>
          {medicalHistoryMissing(history.data?.cases, caseId) ? (
            <StepRow label="Certificato anamnestico" testID="medical-row-history">
              <RowValue>Manca</RowValue>
            </StepRow>
          ) : null}
        </DossierList>
        {dateOpen && Platform.OS === 'android' ? (
          <DateTimePicker value={visitValue} mode="date" minimumDate={monthsAgo(12)} maximumDate={new Date()} onChange={onDate} />
        ) : null}
      </DossierStep>
    </DossierStepShell>
  );
}

const THUMB_W = 96;
const s = StyleSheet.create({
  frame: { aspectRatio: 0.86, width: '62%', alignSelf: 'center' },
  protocolRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  thumb: { width: THUMB_W, height: THUMB_W / 0.86, borderRadius: 16, backgroundColor: '#EEEBE5' },
  thumbImage: { ...StyleSheet.absoluteFillObject, borderRadius: 16 },
  pressed: { transform: [{ scale: 0.98 }] },
  protocolField: { flex: 1 },
  wheel: { alignItems: 'center', paddingBottom: 8 },
});
