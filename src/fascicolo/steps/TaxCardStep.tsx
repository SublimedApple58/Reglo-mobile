import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { ClaySegmented } from '../../components/clay';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { useSession } from '../../context/SessionContext';
import { formatItalianDate } from '../../dossier/documentReading';
import { readingNextStep } from '../../dossier/documentReading';
import { useDocumentReading } from '../../dossier/useDocumentReading';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { birthPlacePickerStore } from '../../stores/birthPlacePickerStore';
import { CLAY } from '../../theme/clay';
import type { DocumentReading } from '../../types/regloApi';
import {
  EMPTY_TAX_CARD,
  birthDateLabel,
  birthPlaceLabel,
  draftComplete,
  draftFromPersonalData,
  draftFromReading,
  patchFromDraft,
  taxCardRows,
  type TaxCardDraft,
} from '../taxCard';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection, RedoReason, type StepCta } from './DossierStepShell';
import { CardThumb, DashedFrame, RowChevron, RowValue, SkeletonRows, StepRow, TablePhoto } from './StepParts';
import type { ScannedPage } from '../../../modules/document-scanner/src';

/**
 * REG-853 — tessera sanitaria e codice fiscale (anteprime m04–m06):
 * - `intro` (m04): «Fotografa la tessera sanitaria» → scanner di sistema;
 * - `reading` (m05): miniatura e skeleton mentre il telefono legge e il
 *   server interpreta (REG-850, niente AI, niente immagini sul server);
 * - `confirm` (m06): «Sono giusti?» → salva l'anagrafica confermata;
 * - `edit` («Scrivi i dati a mano» / «Correggi»): la stessa lista con le
 *   righe modificabili, data a ruota, comune dall'elenco ufficiale, sesso
 *   sul segmentato.
 * Si salva solo con la conferma (PATCH `/api/students/me/personal-data`).
 */

type Phase = 'intro' | 'reading' | 'confirm' | 'edit';

/** Linea di avanzamento del fascicolo, come nelle anteprime (m04 .14, m06 .20). */
const PROGRESS: Record<Phase, number> = { intro: 0.14, reading: 0.14, confirm: 0.2, edit: 0.2 };
const ORDER: Record<Phase, number> = { intro: 0, reading: 1, confirm: 2, edit: 3 };

const WHEEL_IN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);
const WHEEL_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);

const yearsAgo = (years: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d;
};
const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? (e instanceof Error && e.message ? e.message : 'Non siamo riusciti a salvare. Riprova.');
};

export function TaxCardStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  const scanner = useDocumentReading();

  const personal = useQuery({
    queryKey: ['personal-data', activeCompanyId],
    queryFn: () => regloApi.getMyPersonalData(),
    enabled: !!activeCompanyId,
  });
  const base = useMemo(() => draftFromPersonalData(personal.data), [personal.data]);

  const [phase, setPhase] = useState<Phase>('intro');
  const [draft, setDraft] = useState<TaxCardDraft>(EMPTY_TAX_CARD);
  const [editFrom, setEditFrom] = useState<Phase>('intro');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Tavola 6: la foto vera della tessera nella conferma. */
  const [photo, setPhoto] = useState<ScannedPage | null>(null);

  // Il passo a schermo anche dentro le attese (`photograph` dura quanto lo scanner).
  const phaseRef = useRef<Phase>('intro');
  /** «Indietro» durante la lettura: il risultato che arriva dopo si butta. */
  const readingDropped = useRef(false);
  const go = useCallback(
    (to: Phase) => {
      direction.value = ORDER[to] >= ORDER[phaseRef.current] ? 1 : -1;
      phaseRef.current = to;
      setError(null);
      setPhase(to);
    },
    [direction],
  );

  // Lo scanner di sistema si chiude e il telefono comincia a leggere: m05.
  useEffect(() => {
    if (scanner.phase === 'reading' && phase === 'intro') go('reading');
  }, [scanner.phase, phase, go]);

  const openEdit = (from: Phase, start: TaxCardDraft) => {
    setDraft(start);
    setEditFrom(from);
    setDirty(false);
    go('edit');
  };

  const readCard = useCallback(
    (): Promise<DocumentReading | null> =>
      scanner.scan('health_card', {
        maxPages: 2,
        known: { taxCode: base.taxCode || null, firstName: base.firstName || null, lastName: base.lastName || null },
      }),
    [scanner, base],
  );

  const photograph = async () => {
    // Binario senza scanner (o simulatore): si scrive a mano.
    if (scanner.phase === 'unavailable') {
      openEdit('intro', base);
      return;
    }
    readingDropped.current = false;
    const reading = await readCard();
    if (readingDropped.current) return;
    if (!reading) {
      // Annullato nello scanner: si resta qui. Lettura fallita: a mano, con quello che c'è.
      if (phaseRef.current === 'reading') openEdit('intro', base);
      return;
    }
    setPhoto(scanner.lastPages.current[0] ?? null);
    const read = draftFromReading(reading, base);
    if (readingNextStep(reading) === 'manual') openEdit('intro', read);
    else {
      setDraft(read);
      go('confirm');
    }
  };

  const save = async () => {
    if (!draftComplete(draft)) {
      openEdit('confirm', draft);
      return;
    }
    Keyboard.dismiss();
    setSaving(true);
    setError(null);
    try {
      const view = await regloApi.updateMyPersonalData(patchFromDraft(draft));
      queryClient.setQueryData(['personal-data', activeCompanyId], view);
      await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
      exit.done();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    // Nel percorso unico la X chiede già «Continua dopo».
    if (!exit.inFlow && phase === 'edit' && dirty) {
      Alert.alert('Vuoi uscire senza salvare?', undefined, [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Esci', style: 'destructive', onPress: exit.close },
      ]);
      return;
    }
    exit.close();
  };

  // Durante la lettura «indietro» resta (m05): annulla e torna a m04.
  const back =
    phase === 'reading'
      ? () => {
          readingDropped.current = true;
          go('intro');
        }
      : phase === 'intro'
        ? exit.leave
        : phase === 'edit'
          ? () => go(editFrom === 'confirm' ? 'confirm' : 'intro')
          : () => go('intro');

  let cta: StepCta;
  let secondary: StepCta | null = null;
  let content: React.ReactNode;

  if (phase === 'intro') {
    cta = { title: 'Fotografa la tessera', onPress: photograph, testID: 'tax-card-photograph' };
    secondary = { title: 'Scrivi i dati a mano', onPress: () => openEdit('intro', base), testID: 'tax-card-manual' };
    content = (
      <DossierStep
        art="fotocamera"
        title="Ora la tessera sanitaria"
        testID="tax-card-intro"
      >
        <DashedFrame variant="card" label="Il fronte, qui dentro" />
        <RedoReason />
      </DossierStep>
    );
  } else if (phase === 'reading') {
    cta = { title: 'Fotografa la tessera', onPress: () => undefined, loading: true };
    content = (
      <DossierStep hero={<CardThumb />} title="Sto leggendo la tessera" titleStyle={s.readingTitle} testID="tax-card-reading">
        <SkeletonRows />
      </DossierStep>
    );
  } else if (phase === 'confirm') {
    // Tavola 6: nome e cognome li sappiamo già dall'account (restano se la tessera dice altro).
    const rows = taxCardRows(draft).filter(
      (r) => !(r.key === 'firstName' && draft.firstName === base.firstName) && !(r.key === 'lastName' && draft.lastName === base.lastName),
    );
    const complete = draftComplete(draft);
    cta = { title: complete ? 'Sì, è giusto' : 'Completa', onPress: save, loading: saving, testID: 'tax-card-confirm' };
    // Si corregge toccando la riga (tavola 6: una sola CTA sotto).
    content = (
      <DossierStep title={complete ? 'Letta! È tutto giusto?' : 'Sono giusti?'} subtitle={complete ? null : 'Li abbiamo letti dalla tessera.'} error={error} testID="tax-card-rows">
        {photo ? (
          <View style={s.photo}>
            <TablePhoto
              uri={photo.uri}
              aspect={photo.width && photo.height ? photo.width / photo.height : 1.586}
              onRedo={saving ? undefined : photograph}
              testID="tax-card-photo"
            />
          </View>
        ) : null}
        <DossierList data>
          {rows.map((r) => (
            <StepRow key={r.key} label={r.label} onPress={() => openEdit('confirm', draft)} accessibilityLabel={`Correggi ${r.label}`} testID={`tax-card-row-${r.key}`}>
              <RowValue>{r.value}</RowValue>
            </StepRow>
          ))}
        </DossierList>
      </DossierStep>
    );
  } else {
    cta = { title: 'Salva', onPress: save, loading: saving, disabled: !draftComplete(draft), testID: 'tax-card-save' };
    content = (
      <TaxCardForm
        draft={draft}
        onChange={(patch) => {
          setDirty(true);
          setError(null);
          setDraft((d) => ({ ...d, ...patch }));
        }}
        error={error}
        onOpenPlace={() => {
          Keyboard.dismiss();
          birthPlacePickerStore.set({
            birthDate: draft.birthDate,
            selectedCode: draft.birthPlace?.code ?? null,
            onPick: (place) => {
              setDirty(true);
              setDraft((d) => ({ ...d, birthPlace: place }));
            },
          });
          router.push(exit.sheet('luogo'));
        }}
      />
    );
  }

  return (
    <DossierStepShell
      stepKey={phase}
      direction={direction}
      progress={PROGRESS[phase]}
      onBack={back}
      onClose={close}
      cta={cta}
      secondary={secondary}
    >
      {content}
    </DossierStepShell>
  );
}

/** «Scrivi i dati a mano» / «Correggi»: la lista di m06 con le righe modificabili. */
function TaxCardForm({
  draft,
  onChange,
  onOpenPlace,
  error,
}: {
  draft: TaxCardDraft;
  onChange: (patch: Partial<TaxCardDraft>) => void;
  onOpenPlace: () => void;
  error: string | null;
}) {
  const first = useRef<TextInput>(null);
  const last = useRef<TextInput>(null);
  const tax = useRef<TextInput>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const dateValue = draft.birthDate ? new Date(`${draft.birthDate}T12:00:00`) : yearsAgo(18);

  const onDate = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setDateOpen(false);
    if (event.type === 'dismissed' || !date) return;
    onChange({ birthDate: toIso(date) });
  };

  const input = (ref: React.RefObject<TextInput | null>, props: React.ComponentProps<typeof TextInput>) => (
    <TextInput
      ref={ref}
      style={s.input}
      placeholder="Scrivi"
      placeholderTextColor={CLAY.ink4}
      autoCorrect={false}
      returnKeyType="next"
      onFocus={() => setDateOpen(false)}
      {...props}
    />
  );

  return (
    <DossierStep title="I tuoi dati" subtitle="Come sono scritti sulla tessera sanitaria." error={error} testID="tax-card-form">
      <DossierList>
        <StepRow label="Nome" onPress={() => first.current?.focus()} testID="tax-card-edit-firstName">
          {input(first, {
            value: draft.firstName,
            onChangeText: (v) => onChange({ firstName: v }),
            autoCapitalize: 'words',
            textContentType: 'givenName',
            onSubmitEditing: () => last.current?.focus(),
            testID: 'tax-card-input-firstName',
          })}
        </StepRow>
        <StepRow label="Cognome" onPress={() => last.current?.focus()} testID="tax-card-edit-lastName">
          {input(last, {
            value: draft.lastName,
            onChangeText: (v) => onChange({ lastName: v }),
            autoCapitalize: 'words',
            textContentType: 'familyName',
            onSubmitEditing: () => tax.current?.focus(),
            testID: 'tax-card-input-lastName',
          })}
        </StepRow>
        <StepRow label="Codice fiscale" onPress={() => tax.current?.focus()} testID="tax-card-edit-taxCode">
          {input(tax, {
            value: draft.taxCode,
            onChangeText: (v) => onChange({ taxCode: v.toUpperCase() }),
            autoCapitalize: 'characters',
            maxLength: 16,
            returnKeyType: 'done',
            onSubmitEditing: () => Keyboard.dismiss(),
            testID: 'tax-card-input-taxCode',
          })}
        </StepRow>
        <StepRow
          label={birthDateLabel(draft.sex)}
          onPress={() => {
            Keyboard.dismiss();
            setDateOpen((o) => !o);
          }}
          testID="tax-card-edit-birthDate"
          below={
            dateOpen && Platform.OS === 'ios' ? (
              <Animated.View entering={WHEEL_IN} exiting={WHEEL_OUT} style={s.wheel}>
                <DateTimePicker
                  value={dateValue}
                  mode="date"
                  display="spinner"
                  locale="it-IT"
                  maximumDate={yearsAgo(14)}
                  minimumDate={yearsAgo(100)}
                  onChange={onDate}
                  themeVariant="light"
                  testID="tax-card-birth-wheel"
                />
              </Animated.View>
            ) : null
          }
        >
          <RowValue placeholder="Scegli">{draft.birthDate ? formatItalianDate(draft.birthDate) : null}</RowValue>
        </StepRow>
        <StepRow label="A" onPress={onOpenPlace} testID="tax-card-edit-birthPlace" accessibilityLabel="Luogo di nascita">
          <RowValue placeholder="Comune o stato">{draft.birthPlace ? birthPlaceLabel(draft.birthPlace) : null}</RowValue>
          <RowChevron />
        </StepRow>
        <StepRow label="Sesso" testID="tax-card-edit-sex">
          <ClaySegmented
            options={[
              { value: 'F', label: 'Femmina' },
              { value: 'M', label: 'Maschio' },
            ]}
            value={draft.sex}
            onChange={(v) => {
              Keyboard.dismiss();
              onChange({ sex: v as 'M' | 'F' });
            }}
            itemWidth={92}
            height={40}
            fontSize={14}
            testID="tax-card-sex"
          />
        </StepRow>
      </DossierList>
      {dateOpen && Platform.OS === 'android' ? (
        <DateTimePicker value={dateValue} mode="date" maximumDate={yearsAgo(14)} minimumDate={yearsAgo(100)} onChange={onDate} />
      ) : null}
    </DossierStep>
  );
}

const s = StyleSheet.create({
  readingTitle: { marginTop: 4 },
  // Tavola 6: 24 sopra e sotto la foto (il corpo dà 28 e 18 di gap).
  photo: { marginTop: -4, marginBottom: 6 },
  input: { flex: 1, fontSize: 16, color: CLAY.ink, textAlign: 'right', paddingVertical: 0 },
  wheel: { alignItems: 'center', paddingBottom: 8 },
});
