import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import {
  FlowPersist,
  FlowProvider,
  FlowWarm,
  FlowShell,
  buildSteps,
  loadFlowDraft,
  remainingLabel,
  remainingSteps,
  resumePlan,
  signupAvailabilityDue,
  useFlow,
  type FlowStepKey,
  type FlowStepModel,
} from '../../flow';
import { clearFlowDraft, type StoredFlow } from '../../flow/draft';
import { ResumeMoment } from '../../components/fascicolo/Celebration';
import { dossierStepCount, isMinor } from '../../fascicolo/enrollment';
import type { LicenseCategory, SignupSchool } from '../../types/regloApi';
import {
  EMPTY_SIGNUP,
  SIGNUP_DRAFT_KEY,
  SignupSchoolContext,
  useSignupSchool,
  type SignupDraft,
  type StoredSignup,
} from './SignupContext';
import {
  SignupAvailabilityStep,
  SignupBirthStep,
  SignupCodeStep,
  SignupConfirmStep,
  SignupEmailStep,
  SignupLicenseStep,
  SignupNameStep,
  SignupPasswordStep,
  SignupPhoneStep,
  SignupSchoolStep,
  SignupTransmissionStep,
} from './SignupSteps';

/** La password resta montata fino alla fine (vedi `SignupPasswordStep`). */
const KEEP: readonly FlowStepKey[] = ['password'];
/** «È la tua autoscuola?» ha la fascia fino in cima. */
const BLEED: readonly FlowStepKey[] = ['school'];

/** Fasce e regole arrivano con il codice di invito. */
function SignupAvailability() {
  const { school } = useSignupSchool();
  return <SignupAvailabilityStep availability={school?.availability} />;
}

/**
 * REG-837 — la patente scelta decide se le disponibilità si chiedono: la bozza
 * vive dentro il percorso, i passi fuori. Questo la riporta su.
 */
function SignupLicenseWatch({
  onChange,
  onBirth,
}: {
  onChange: (license: LicenseCategory | null) => void;
  /** Flusso unico: l'età decide se fra i documenti c'è il passo del genitore (linea comune). */
  onBirth: (birthDate: string | null) => void;
}) {
  const { draft, step } = useFlow<SignupDraft>();
  const license = draft.licenseCategory;
  const birthDate = draft.birthDate;
  const pickingBirth = step?.key === 'birth';
  useEffect(() => {
    if (!pickingBirth) onBirth(birthDate);
  }, [pickingBirth, birthDate, onBirth]);
  // Sul passo «patente» la scelta può ancora cambiare: i passi si rifanno
  // quando lo si lascia, così la linea non balla a ogni tocco.
  const choosing = step?.key === 'license';
  useEffect(() => {
    if (!choosing) onChange(license);
  }, [choosing, license, onChange]);
  return null;
}

const renderStep = (step: FlowStepModel) => {
  switch (step.key) {
    case 'code':
      return <SignupCodeStep />;
    case 'school':
      return <SignupSchoolStep />;
    case 'name':
      return <SignupNameStep />;
    case 'email':
      return <SignupEmailStep />;
    case 'phone':
      return <SignupPhoneStep />;
    case 'password':
      return <SignupPasswordStep />;
    case 'birth':
      return <SignupBirthStep />;
    case 'license':
      return <SignupLicenseStep />;
    case 'transmission':
      return <SignupTransmissionStep />;
    case 'availability':
      return <SignupAvailability />;
    case 'confirm':
      return <SignupConfirmStep />;
    default:
      return null;
  }
};

/**
 * REG-819 — «Registrati come allievo» sul percorso unico: UNA rotta, un guscio
 * fermo, i passi scelti da `buildSteps` in base all'autoscuola del codice.
 * Vedi docs/features/percorso-unico.md e docs/features/registrazione.md.
 */
export function SignupFlow() {
  const router = useRouter();
  const [school, setSchool] = useState<SignupSchool | null>(null);
  const [license, setLicense] = useState<LicenseCategory | null>(null);
  const [birthDate, setBirthDate] = useState<string | null>(null);

  // Bozza salvata sul telefono (uscita a metà): si legge prima di montare il
  // percorso. L'autoscuola del codice torna con lei, perché decide i passi.
  const [stored, setStored] = useState<StoredFlow<StoredSignup> | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadFlowDraft<StoredSignup>(SIGNUP_DRAFT_KEY).then((value) => {
      if (!alive) return;
      if (value?.data.school) setSchool(value.data.school);
      if (value?.data.draft?.licenseCategory) setLicense(value.data.draft.licenseCategory);
      if (value?.data.draft?.birthDate) setBirthDate(value.data.draft.birthDate);
      setStored(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Finché il codice non è verificato si mostra il percorso più lungo: la
  // linea può solo accorciarsi (e quindi avanzare), mai tornare indietro.
  const steps = useMemo(
    () =>
      buildSteps({
        entry: 'signup',
        asksLicensePath: school?.asksLicensePath ?? true,
        availabilityRequired: school?.availability?.required ?? false,
        // REG-837: chi non prenoterà dall'app non le deve indicare.
        availabilityDue: signupAvailabilityDue(
          school?.availability,
          school?.asksLicensePath === false ? null : license,
        ),
      }),
    [school, license],
  );

  const mountedAt = useRef(Date.now());
  const arriving = useCallback(() => Date.now() - mountedAt.current < 500, []);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  const schoolValue = useMemo(() => ({ school, setSchool, arriving }), [school, arriving]);
  const exit = useCallback(() => router.back(), [router]);

  // Flusso unico (10/12): col modulo Gestionale acceso dopo «Tutto giusto?» si
  // continua con i documenti (`app/iscrizione`). La linea li conta già da qui,
  // e c'è la X per fermarsi. A modulo spento niente di tutto questo (REG-961).
  const gestionale = school?.gestionale === true;
  const tail = gestionale ? dossierStepCount(isMinor(birthDate)) : 0;
  const pause = useCallback(() => {
    Alert.alert('Vuoi fermarti qui?', 'Quello che hai scritto resta su questo telefono: riparti da qui quando vuoi.', [
      { text: 'Resta', style: 'cancel' },
      { text: 'Continua dopo', onPress: () => router.back() },
      {
        text: 'Annulla la registrazione',
        style: 'destructive',
        onPress: () => {
          void clearFlowDraft(SIGNUP_DRAFT_KEY).then(() => router.back());
        },
      },
    ]);
  }, [router]);

  // Il rientro si decide una volta, all'apertura (i passi sono già quelli dell'autoscuola ritrovata).
  const opening = useRef<{ draft: SignupDraft; index: number; then: number | null; intro?: { title: string; subtitle: string } } | null>(null);
  if (stored === undefined) return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  if (!opening.current) {
    // Senza autoscuola non si sa che passi ci sono: si riparte dal codice, già scritto.
    const at = stored?.data.school ? stored.at : null;
    // La password non si salva mai: se era già stata scelta si rifà, poi si salta dov'era.
    const plan = resumePlan(steps, at, ['password']);
    const draft: SignupDraft = { ...EMPTY_SIGNUP, ...(stored?.data.draft ?? {}), password: '' };
    const name = draft.firstName.trim();
    opening.current = {
      draft,
      ...plan,
      intro:
        plan.index > steps.findIndex((st) => st.key === 'name') && name
          ? {
              title: `Rieccoti, ${name}`,
              subtitle: remainingLabel(remainingSteps(steps, plan.then ?? plan.index) + (plan.then !== null ? 1 : 0) + tail),
            }
          : undefined,
    };
  }
  const open = opening.current;

  return (
    <SignupSchoolContext.Provider value={schoolValue}>
      <FlowProvider<SignupDraft>
        steps={steps}
        initialDraft={open.draft}
        initialIndex={open.index}
        initialThen={open.then}
        intro={open.intro}
        onExit={exit}
        tailSteps={tail}
      >
        <FlowPersist<SignupDraft, StoredSignup>
          storageKey={SIGNUP_DRAFT_KEY}
          pick={({ password: _password, ...draft }) => ({ draft, school })}
          extra={school}
        />
        <SignupLicenseWatch onChange={setLicense} onBirth={setBirthDate} />
        {/* Piano 008: il percorso «caldo» (icone grandi con alone, titoli grandi) solo col modulo Gestionale. */}
        <FlowWarm.Provider value={gestionale}>
        <FlowShell
          render={renderStep}
          keepMounted={KEEP}
          bleed={BLEED}
          onClose={gestionale ? pause : undefined}
          // «Rieccoti» ed «Eccoti» con la scena viva (auto e compagni di viaggio), solo col modulo acceso.
          momentStage={gestionale ? (m) => <ResumeMoment title={m.title} line={m.subtitle} /> : undefined}
        />
        </FlowWarm.Provider>
      </FlowProvider>
    </SignupSchoolContext.Provider>
  );
}
