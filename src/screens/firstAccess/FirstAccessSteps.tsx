import React, { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FieldNote } from '../../components/v2';
import { PhoneField, phoneIsComplete, phoneSubmitValue } from '../../components/PhoneField';
import { useSession } from '../../context/SessionContext';
import {
  FlowStep,
  buildSteps,
  clearFlowDraft,
  remainingLabel,
  remainingSteps,
  resumePlan,
  useFlowFocus,
} from '../../flow';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { regloApi } from '../../services/regloApi';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange } from '../../utils/studentAvailability';
import { errorText } from '../signup/SignupContext';
import { SummaryList, SummaryRow, WeekSummaryRow } from '../signup/StepParts';
import { payloadSchool, runWelcome } from '../../flow/welcome';
import {
  FIRST_ACCESS_DRAFT_KEY,
  formatBirthDate,
  formatPhone,
  useFirstAccess,
  useFirstAccessFlow,
} from './FirstAccessContext';

/** Il push dal login deve finire prima che salga la tastiera del primo passo. */
const AFTER_PUSH_MS = 620;

/** 1 · Il numero lasciato all'autoscuola: se c'è un allievo da attivare, si parte. */
export function FirstAccessPhoneStep() {
  const { draft, update, next, resumeTo, runMoment } = useFirstAccessFlow();
  const { start, setStart, notice, setNotice, arriving, takeResume } = useFirstAccess();
  const ref = useRef<TextInput>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useFlowFocus(ref, arriving() ? AFTER_PUSH_MS : undefined);
  const complete = phoneIsComplete(draft.phone);
  // Il passo dopo ha i campi già scritti: la tastiera scende.
  const forward = () => next(undefined, { keyboard: 'dismiss' });

  const submit = async () => {
    if (loading || !complete) return;
    const phone = phoneSubmitValue(draft.phone);
    // Tornato indietro senza cambiare numero: il permesso c'è già.
    if (start && start.phone === phone) return forward();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const result = await regloApi.firstAccessStart(phone);
      // I passi dopo dipendono dall'allievo (fase guide, disponibilità già date): si fissano qui.
      setStart(result);
      setLoading(false);
      // Rientro: i dati li aveva già scritti. Si salta al passo dov'era (rifacendo
      // prima la password, che non si salva), dopo un momento di bentornato.
      const at = takeResume();
      const steps = buildSteps({
        entry: 'first-access',
        availabilityRequired: result.availability?.required ?? false,
        availabilityDue: result.availability?.due,
      });
      const plan = resumePlan(steps, at, ['password']);
      if (plan.index > 1) {
        const name = draft.firstName.trim() || result.firstName;
        await runMoment({
          title: name ? `Rieccoti, ${name}` : 'Rieccoti',
          subtitle: remainingLabel(remainingSteps(steps, plan.then ?? plan.index) + (plan.then !== null ? 1 : 0)),
          advance: false,
          resume: true,
        });
        resumeTo(plan.index, plan.then);
        return;
      }
      // Bozza ritrovata ma ferma ai primi passi: i nomi già corretti restano.
      if (!at) update({ firstName: result.firstName, lastName: result.lastName });
      forward();
    } catch (err) {
      // Sotto il campo ci sta una riga: la frase lunga del server si accorcia.
      const message = errorText(err, 'Non riusciamo a verificare il numero. Riprova.');
      setError(
        message.startsWith('Non troviamo un account') ? 'Nessun account da attivare con questo numero.' : message,
      );
      setLoading(false);
    }
  };

  return (
    <FlowStep title="Primo accesso" ctaDisabled={!complete} loading={loading} onCta={submit}>
      <View>
        <PhoneField
          ref={ref}
          label="Numero di cellulare"
          value={draft.phone}
          onChange={(phone) => {
            update({ phone });
            if (error) setError(null);
            if (notice) setNotice(null);
          }}
          error={error ?? notice}
          testID="first-access-phone"
        />
        {error || notice ? null : (
          <FieldNote>Il numero che hai lasciato alla tua autoscuola quando ti ha iscritto.</FieldNote>
        )}
      </View>
    </FlowStep>
  );
}

/**
 * 7 · «Tutto giusto?»: il riepilogo, una volta sola, alla fine. Qui l'account
 * si attiva; ogni riga porta a correggere il suo passo e da lì si torna dritti
 * qui. Poi «Eccoti» e la sessione si apre: dopo non riparte nessun percorso,
 * perché «Configura in seguito» ha già scritto il rinvio sul server.
 */
export function FirstAccessConfirmStep() {
  const router = useRouter();
  const { applyAuthPayload } = useSession();
  const { draft, edit, goTo, has, runMoment, clearMoment, steps } = useFirstAccessFlow();
  const { start, setStart, setNotice } = useFirstAccess();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = draft.days ?? {};
  const hasDays = hasAnyRange(days);
  const asksDays = has('availability');

  const submit = async () => {
    if (loading || !start || !draft.birthDate) return;
    setError(null);
    setLoading(true);
    let payload;
    try {
      payload = await regloApi.firstAccessComplete({
        activationToken: start.activationToken,
        firstName: draft.firstName.trim(),
        lastName: draft.lastName.trim(),
        email: draft.email.trim(),
        password: draft.password,
        birthDate: draft.birthDate,
        ...(asksDays ? (hasDays ? { availability: { ranges: days } } : { availabilityLater: true }) : {}),
      });
    } catch (err) {
      const message = errorText(err, 'Non siamo riusciti a salvare i tuoi dati. Riprova.');
      setLoading(false);
      // Il permesso dura 30 minuti: scaduto, si riparte dal numero (i dati scritti restano).
      if (message.startsWith('Sessione scaduta')) {
        setStart(null);
        setNotice('È passato troppo tempo: conferma di nuovo il numero.');
        goTo('login-phone');
        return;
      }
      setError(message);
      return;
    }
    // L'account è attivo: la bozza sul telefono non serve più.
    await clearFlowDraft(FIRST_ACCESS_DRAFT_KEY);
    // Il momento caldo, poi la sessione si apre e
    // l'AuthGate porta alla home (il momento resta a schermo fino ad allora).
    // Flusso unico (10/12): col modulo Gestionale acceso si continua con i
    // documenti (`app/iscrizione`), come dopo la registrazione.
    const continues = start.gestionale === true;
    if (continues)
      await enrollmentStore.start({
        userId: payload.user.id,
        offset: steps.length,
        fresh: true,
      });
    // Piano 009: il momento vero «Eccoti, Sara!» (festa, logo accanto al nome, «Andiamo»).
    await runWelcome(runMoment, {
      name: draft.firstName.trim(),
      school: payloadSchool(payload, start.companyName),
      continues,
    });
    try {
      await applyAuthPayload(payload);
    } catch {
      void enrollmentStore.stop();
      // L'account è attivo ma la sessione non si è aperta: si entra da «Accedi».
      clearMoment();
      router.replace('/(auth)/login');
    }
  };

  const to = (fn: () => void) => (loading ? undefined : fn);

  return (
    <FlowStep
      title="Tutto giusto?"
      subtitle="Potrai cambiare i tuoi dati anche dopo, dal profilo."
      cta="Conferma ed entra"
      // L'account si attiva qui: è l'azione chiave del percorso (§1.1.1).
      ctaBrand
      loading={loading}
      onCta={submit}
      error={error}
    >
      <SummaryList>
        {start?.companyName ? (
          <SummaryRow label="Autoscuola" value={start.companyName} testID="first-access-confirm-school" />
        ) : null}
        <SummaryRow
          label="Nome e cognome"
          value={`${draft.firstName.trim()} ${draft.lastName.trim()}`}
          onPress={to(() => edit('name'))}
          testID="first-access-confirm-name"
        />
        <SummaryRow
          label="Email"
          value={draft.email.trim()}
          onPress={to(() => edit('email'))}
          testID="first-access-confirm-email"
        />
        <SummaryRow
          label="Cellulare per accedere"
          value={start ? formatPhone(start.phone) : ''}
          testID="first-access-confirm-phone"
        />
        <SummaryRow
          label="Data di nascita"
          value={draft.birthDate ? formatBirthDate(draft.birthDate) : ''}
          onPress={to(() => edit('birth'))}
          testID="first-access-confirm-birth"
        />
        {asksDays ? (
          <WeekSummaryRow
            days={days}
            bands={start?.availability?.bands ?? DEFAULT_BANDS}
            rules={start?.availability?.rules ?? DEFAULT_RULES}
            onPress={to(() => edit('availability'))}
            testID="first-access-confirm-week"
          />
        ) : null}
      </SummaryList>
    </FlowStep>
  );
}
