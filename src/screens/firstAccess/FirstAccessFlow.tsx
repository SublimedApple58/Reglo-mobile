import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { phoneValueFrom } from '../../components/PhoneField';
import { View } from 'react-native';
import { phoneSubmitValue } from '../../components/PhoneField';
import { FlowPersist, FlowProvider, FlowShell, buildSteps, loadFlowDraft, type FlowStepKey, type FlowStepModel } from '../../flow';
import type { StoredFlow } from '../../flow/draft';
import { dossierStepCount } from '../../fascicolo/enrollment';
import type { FirstAccessStartResult } from '../../types/regloApi';
import {
  SignupAvailabilityStep,
  SignupBirthStep,
  SignupEmailStep,
  SignupNameStep,
  SignupPasswordStep,
} from '../signup/SignupSteps';
import {
  FIRST_ACCESS_DRAFT_KEY,
  FirstAccessContext,
  useFirstAccess,
  type FirstAccessDraft,
  type StoredFirstAccess,
} from './FirstAccessContext';
import { FirstAccessConfirmStep, FirstAccessPhoneStep } from './FirstAccessSteps';

const PREFIX = 'first-access';
/** La password resta montata fino alla fine (vedi `SignupPasswordStep`). */
const KEEP: readonly FlowStepKey[] = ['password'];

/** Nome e cognome li ha già scritti l'autoscuola: si confermano. */
function FirstAccessName() {
  const { start } = useFirstAccess();
  return (
    <SignupNameStep
      title={start?.firstName ? `Ciao ${start.firstName}` : 'Ciao'}
      subtitle={
        start?.companyName
          ? `${start.companyName} ti ha iscritto a Reglo. Controlla che nome e cognome siano giusti.`
          : 'Controlla che nome e cognome siano giusti.'
      }
      focus={false}
      testPrefix={PREFIX}
    />
  );
}

/** Fasce e regole arrivano con `first-access/start`. */
function FirstAccessAvailability() {
  const { start } = useFirstAccess();
  return <SignupAvailabilityStep availability={start?.availability} testPrefix={PREFIX} />;
}

const renderStep = (step: FlowStepModel) => {
  switch (step.key) {
    case 'login-phone':
      return <FirstAccessPhoneStep />;
    case 'name':
      return <FirstAccessName />;
    case 'email':
      return <SignupEmailStep testPrefix={PREFIX} />;
    case 'password':
      return (
        <SignupPasswordStep
          subtitle="Con il tuo numero e questa password entrerai nell'app le prossime volte."
          testPrefix={PREFIX}
        />
      );
    case 'birth':
      return <SignupBirthStep testPrefix={PREFIX} />;
    case 'availability':
      return <FirstAccessAvailability />;
    case 'confirm':
      return <FirstAccessConfirmStep />;
    default:
      return null;
  }
};

/**
 * REG-819 — «Primo accesso» sul percorso unico: UNA rotta, un guscio fermo, i
 * passi scelti da `buildSteps` in base a cosa dice `first-access/start`
 * dell'allievo. Vedi docs/features/percorso-unico.md e first-access.md.
 */
export function FirstAccessFlow() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string }>();
  const [start, setStart] = useState<FirstAccessStartResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Finché il numero non è verificato si mostra il percorso più lungo: la
  // linea può solo accorciarsi (e quindi avanzare), mai tornare indietro.
  const steps = useMemo(
    () =>
      buildSteps({
        entry: 'first-access',
        availabilityRequired: start?.availability?.required ?? false,
        availabilityDue: start?.availability?.due,
      }),
    [start],
  );

  const mountedAt = useRef(Date.now());
  const arriving = useCallback(() => Date.now() - mountedAt.current < 500, []);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  // Bozza salvata sul telefono (uscita a metà): si legge prima di montare il percorso.
  const [stored, setStored] = useState<StoredFlow<StoredFirstAccess> | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadFlowDraft<StoredFirstAccess>(FIRST_ACCESS_DRAFT_KEY).then((value) => alive && setStored(value));
    return () => {
      alive = false;
    };
  }, []);

  const resumeAt = useRef<FlowStepKey | null>(null);
  const takeResume = useCallback(() => {
    const at = resumeAt.current;
    resumeAt.current = null;
    return at;
  }, []);

  const opening = useRef<FirstAccessDraft | null>(null);
  const value = useMemo(
    () => ({ start, setStart, notice, setNotice, arriving, takeResume }),
    [start, notice, arriving, takeResume],
  );
  const exit = useCallback(() => router.back(), [router]);

  if (stored === undefined) return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  if (!opening.current) {
    const empty: FirstAccessDraft = {
      phone: phoneValueFrom(params.phone),
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      birthDate: null,
      days: null,
    };
    // Il numero può arrivare dal login (`ACTIVATION_REQUIRED`): se è un altro, la bozza non vale.
    const same = stored && (!params.phone || phoneSubmitValue(stored.data.phone) === phoneSubmitValue(empty.phone));
    // Si riparte comunque dal numero (il permesso va richiesto di nuovo); il salto avviene dopo.
    if (same) resumeAt.current = stored.at;
    opening.current = same ? { ...empty, ...stored.data, password: '' } : empty;
  }
  const initialDraft = opening.current;

  return (
    <FirstAccessContext.Provider value={value}>
      <FlowProvider<FirstAccessDraft>
        steps={steps}
        initialDraft={initialDraft}
        onExit={exit}
        // Flusso unico (10/12): col modulo Gestionale dopo si continua con i documenti.
        tailSteps={start?.gestionale ? dossierStepCount(null) : 0}
      >
        <FlowPersist<FirstAccessDraft, StoredFirstAccess>
          storageKey={FIRST_ACCESS_DRAFT_KEY}
          pick={({ password: _password, ...draft }) => draft}
        />
        <FlowShell render={renderStep} keepMounted={KEEP} />
      </FlowProvider>
    </FirstAccessContext.Provider>
  );
}
