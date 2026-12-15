import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { phoneSubmitValue, phoneValueFrom } from '../../components/PhoneField';
import { useSession } from '../../context/SessionContext';
import {
  FlowPersist,
  FlowProvider,
  FlowShell,
  buildSteps,
  clearFlowDraft,
  loadFlowDraft,
  remainingLabel,
  remainingSteps,
  resumePlan,
  useFlow,
  type FlowStepModel,
} from '../../flow';
import type { StoredFlow } from '../../flow/draft';
import { enrollmentPlan } from '../../fascicolo/enrollment';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { runWelcome } from '../../flow/welcome';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { regloApi } from '../../services/regloApi';
import type { CompleteOnboardingInput, StudentAvailabilityBand, StudentRangeRules } from '../../types/regloApi';
import { ITALY } from '../../utils/phoneCountries';
import { DEFAULT_BANDS, hasAnyRange } from '../../utils/studentAvailability';
import { SignupLicenseStep, SignupNameStep, SignupTransmissionStep } from '../signup/SignupSteps';
import { OnboardingExit } from './OnboardingExit';
import { SessionFlowContext, useSessionFlowData, type SessionDraft } from './SessionContext';
import { SessionAvailabilityStep, SessionConfirmStep, SessionEmailStep, SessionPhoneStep } from './SessionSteps';

/** «sara conti» → «Sara», «Conti»: l'autoscuola a volte scrive tutto minuscolo. */
const splitName = (full: string | null | undefined) => {
  const parts = (full ?? '').trim().split(/\s+/).filter(Boolean);
  const cap = (w: string) => (w ? w[0].toLocaleUpperCase('it-IT') + w.slice(1) : w);
  if (!parts.length) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: cap(parts[0]), lastName: '' };
  return { firstName: cap(parts[0]), lastName: parts.slice(1).map(cap).join(' ') };
};

/** Nome e cognome li ha già scritti l'autoscuola: si confermano. */
function SessionName() {
  const { draft, isFirst } = useFlow<SessionDraft>();
  const { school } = useSessionFlowData();
  // Il saluto resta quello dell'apertura: non cambia mentre si corregge il nome.
  const greeting = useRef(draft.firstName.trim()).current;
  return (
    <SignupNameStep
      title={greeting ? `Ciao ${greeting}` : 'Ciao'}
      subtitle={
        school
          ? `${school} ti ha iscritto a Reglo. Controlla che nome e cognome siano giusti.`
          : 'Controlla che nome e cognome siano giusti.'
      }
      focus={false}
      below={isFirst ? <OnboardingExit /> : undefined}
      testPrefix="onboarding"
    />
  );
}

function SessionLicense() {
  const { isFirst } = useFlow<SessionDraft>();
  return <SignupLicenseStep below={isFirst ? <OnboardingExit /> : undefined} />;
}

const renderStep = (step: FlowStepModel) => {
  switch (step.key) {
    case 'name':
      return <SessionName />;
    case 'email':
      return <SessionEmailStep />;
    case 'phone':
      return <SessionPhoneStep />;
    case 'license':
      return <SessionLicense />;
    case 'transmission':
      return <SignupTransmissionStep />;
    case 'availability':
      return <SessionAvailabilityStep />;
    case 'confirm':
      return <SessionConfirmStep />;
    default:
      return null;
  }
};

/** Salvataggio e momento finale: dentro il percorso, perché usa `runMoment`. */
function SessionBody({
  storageKey,
  bands,
  rules,
  school,
  email,
  save,
  close,
}: {
  storageKey: string;
  bands: StudentAvailabilityBand[] | null;
  rules: StudentRangeRules | null;
  school: string | null;
  email: string;
  save: (draft: SessionDraft) => Promise<() => Promise<void>>;
  close: React.MutableRefObject<(() => Promise<void>) | null>;
}) {
  const { getDraft, runMoment } = useFlow<SessionDraft>();
  const { companies, activeCompanyId } = useSession();
  const [done, setDone] = useState(false);

  const submit = useCallback(
    async ({ welcome }: { welcome?: boolean } = {}) => {
      const draft = getDraft();
      const finish = await save(draft);
      setDone(true);
      await clearFlowDraft(storageKey);
      if (welcome) {
        // Piano 009: il momento vero «Eccoti, Sara!» (festa, logo accanto al nome, «Andiamo»),
        // poi la sessione si aggiorna e l'AuthGate porta alla home.
        const company = companies.find((c) => c.id === activeCompanyId);
        const name = company?.name ?? school;
        await runWelcome(runMoment, {
          name: draft.firstName.trim(),
          school: name ? { name, logoUrl: company?.logoUrl ?? null } : null,
          // Si continua coi documenti (il segno dell'iscrizione è acceso): lì c'è l'«Eccoti» con la CTA.
          continues: Boolean(enrollmentStore.get().marker),
        });
      }
      await finish();
    },
    [activeCompanyId, companies, getDraft, runMoment, save, school, storageKey],
  );
  // «Continua» sull'ultimo passo dei percorsi senza riepilogo.
  close.current = submit;

  const value = useMemo(() => ({ bands, rules, school, email, submit }), [bands, rules, school, email, submit]);
  return (
    <SessionFlowContext.Provider value={value}>
      <FlowPersist<SessionDraft, SessionDraft> storageKey={storageKey} pick={(d) => d} enabled={!done} />
      <FlowShell render={renderStep} />
    </SessionFlowContext.Provider>
  );
}

/**
 * REG-819 — onboarding a sessione aperta sul percorso unico: UNA rotta
 * (`app/onboarding`), un guscio fermo. Con un passo solo è una schermata
 * singola, senza linea né riepilogo. Se l'allievo chiude l'app a metà, alla
 * riapertura riparte dal passo dov'era con i dati già scritti (bozza locale).
 * Vedi docs/features/onboarding-allievo.md e percorso-unico.md.
 */
export function SessionFlow() {
  const { onboarding, user, companies, activeCompanyId, setOnboarding, refreshMe } = useSession();
  const queryClient = useQueryClient();
  // I passi si fissano all'apertura: mentre l'allievo li percorre la sessione
  // può aggiornarsi, il percorso no.
  const [steps] = useState(() => buildSteps({ entry: 'session', serverSteps: onboarding?.steps ?? [] }));
  const storageKey = `session.${user?.id ?? 'anon'}`;
  const school = companies.find((c) => c.id === activeCompanyId)?.name ?? null;

  // Bozza salvata sul telefono: si legge prima di montare il percorso.
  const [stored, setStored] = useState<StoredFlow<SessionDraft> | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadFlowDraft<SessionDraft>(storageKey).then((value) => alive && setStored(value));
    return () => {
      alive = false;
    };
  }, [storageKey]);

  // Fasce e regole dell'autoscuola: lette all'apertura, così al passo la settimana c'è già.
  const asksDays = steps.some((st) => st.key === 'availability');
  const [bands, setBands] = useState<StudentAvailabilityBand[] | null>(null);
  const [rules, setRules] = useState<StudentRangeRules | null>(null);
  useEffect(() => {
    if (!asksDays) return;
    let alive = true;
    regloApi
      .getMyAvailability()
      .then((data) => {
        if (!alive) return;
        setRules(data.rules ?? null);
        setBands(data.bands);
      })
      .catch(() => alive && setBands(DEFAULT_BANDS));
    return () => {
      alive = false;
    };
  }, [asksDays]);

  const save = useCallback(
    async (draft: SessionDraft) => {
      const due = new Map(steps.map((st) => [st.key, st]));
      const input: CompleteOnboardingInput = {};
      if (due.has('name')) {
        input.firstName = draft.firstName.trim();
        input.lastName = draft.lastName.trim();
      }
      if (due.has('phone') && draft.phone.text.trim()) input.phone = phoneSubmitValue(draft.phone);
      const hasDays = Boolean(draft.days && hasAnyRange(draft.days));
      if (due.has('availability') && hasDays) input.availability = { ranges: draft.days! };

      // Patente e cambio hanno la loro rotta; ripeterla è innocuo, il server non sovrascrive.
      if (due.has('license') && draft.licenseCategory && draft.transmission) {
        await regloApi.setLicensePath({ licenseCategory: draft.licenseCategory, transmission: draft.transmission });
        await queryClient.invalidateQueries({ queryKey: queryKeys.studentPhase(activeCompanyId) });
      }
      // «Configura in seguito»: il rinvio si scrive qui, insieme al resto.
      if (due.has('availability') && !hasDays && !due.get('availability')!.required) {
        await regloApi.snoozeMyAvailability();
      }
      const result = Object.keys(input).length ? await regloApi.completeOnboarding(input) : null;
      // Flusso unico (10/12): al primo ingresso (c'era il passo del nome), se
      // l'autoscuola ha il modulo Gestionale e il fascicolo ha passi da fare,
      // si continua con i documenti invece di andare alla home.
      if (due.has('name') && user?.id) {
        const dossier = await regloApi.getMyDossier().catch(() => null);
        if (dossier?.enabled && enrollmentPlan(dossier.items).steps.length > 0) {
          await enrollmentStore.start({ userId: user.id, offset: steps.length, fresh: true });
        }
      }
      if (input.availability) queryClient.invalidateQueries({ queryKey: queryKeys.studentAvailability(activeCompanyId) });
      // Si rilegge `/me`: nome e cellulare nuovi in sessione e gli step rimasti;
      // se non risponde bastano quelli del salvataggio.
      return () => refreshMe().catch(() => setOnboarding(result?.onboarding ?? null));
    },
    [activeCompanyId, queryClient, refreshMe, setOnboarding, steps, user?.id],
  );

  const close = useRef<(() => Promise<void>) | null>(null);
  const onFinish = useCallback(async () => {
    await close.current?.();
  }, []);

  if (stored === undefined || !steps.length) return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;

  const initialDraft: SessionDraft = {
    ...splitName(user?.name),
    phone: user?.phone ? phoneValueFrom(user.phone) : { country: ITALY, text: '' },
    licenseCategory: null,
    transmission: null,
    days: null,
    ...(stored?.data ?? {}),
  };
  const plan = resumePlan(steps, stored?.at);
  const name = initialDraft.firstName.trim();
  const intro =
    plan.index > 0
      ? { title: name ? `Rieccoti, ${name}` : 'Rieccoti', subtitle: remainingLabel(remainingSteps(steps, plan.index)) }
      : undefined;

  return (
    <FlowProvider<SessionDraft>
      steps={steps}
      initialDraft={initialDraft}
      initialIndex={plan.index}
      intro={intro}
      onFinish={onFinish}
    >
      <SessionBody
        storageKey={storageKey}
        bands={asksDays ? bands : DEFAULT_BANDS}
        rules={rules}
        school={school}
        email={user?.email ?? ''}
        save={save}
        close={close}
      />
    </FlowProvider>
  );
}
