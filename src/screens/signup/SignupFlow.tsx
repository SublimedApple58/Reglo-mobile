import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { FlowProvider, FlowShell, buildSteps, type FlowStepKey, type FlowStepModel } from '../../flow';
import type { SignupSchool } from '../../types/regloApi';
import { EMPTY_SIGNUP, SignupSchoolContext, useSignupSchool, type SignupDraft } from './SignupContext';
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

  // Finché il codice non è verificato si mostra il percorso più lungo: la
  // linea può solo accorciarsi (e quindi avanzare), mai tornare indietro.
  const steps = useMemo(
    () =>
      buildSteps({
        entry: 'signup',
        asksLicensePath: school?.asksLicensePath ?? true,
        availabilityRequired: school?.availability?.required ?? false,
      }),
    [school],
  );

  const mountedAt = useRef(Date.now());
  const arriving = useCallback(() => Date.now() - mountedAt.current < 500, []);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  const schoolValue = useMemo(() => ({ school, setSchool, arriving }), [school, arriving]);
  const exit = useCallback(() => router.back(), [router]);

  return (
    <SignupSchoolContext.Provider value={schoolValue}>
      <FlowProvider<SignupDraft> steps={steps} initialDraft={EMPTY_SIGNUP} onExit={exit}>
        <FlowShell render={renderStep} keepMounted={KEEP} bleed={BLEED} />
      </FlowProvider>
    </SignupSchoolContext.Provider>
  );
}
