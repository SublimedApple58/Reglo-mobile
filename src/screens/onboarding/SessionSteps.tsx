import React, { useRef, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button, FieldNote, SelectField } from '../../components/v2';
import { PhoneField, phoneIsComplete, phoneSubmitValue } from '../../components/PhoneField';
import { StudentAvailabilityPicker } from '../../components/studentAvailability/StudentAvailabilityPicker';
import { FlowStep, useFlowFocus } from '../../flow';
import { V2, ab } from '../../theme/v2';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange } from '../../utils/studentAvailability';
import { preciseList } from '../../utils/studentGrid';
import { formatPhone } from '../firstAccess/FirstAccessContext';
import { fadeIn } from '../firstAccess/FirstAccessStepScreen';
import { errorText } from '../signup/SignupContext';
import { BelowLink, SummaryList, SummaryRow, WeekSummaryRow } from '../signup/StepParts';
import { TRANSMISSION_COPY, licenseTitle } from '../signup/SignupSteps';
import { OnboardingExit } from './OnboardingExit';
import { useSessionFlow, useSessionFlowData } from './SessionContext';

/** Supporto Reglo per cambiare l'email (decisione di Tiziano, REG-802 §10). */
const SUPPORT_WHATSAPP = '393477756855';
const SUPPORT_EMAIL = 'support@reglo.it';

/**
 * «La tua email»: quella dell'account, scelta dall'autoscuola. Non si cambia
 * da qui: «Scrivici su WhatsApp» apre una chat col supporto Reglo con il
 * messaggio già scritto (mail come ripiego se WhatsApp non c'è).
 */
export function SessionEmailStep() {
  const { draft } = useSessionFlow();
  const { school, email } = useSessionFlowData();

  const contactSupport = async () => {
    const who = [`${draft.firstName} ${draft.lastName}`.trim(), school ? `(${school})` : null].filter(Boolean).join(' ');
    const text = `Ciao, sono ${who}. Vorrei cambiare l'email del mio account Reglo: ${email} → `;
    const wa = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`;
    const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Cambio email account Reglo')}&body=${encodeURIComponent(text)}`;
    const hasWhatsApp = await Linking.canOpenURL('whatsapp://send').catch(() => false);
    Linking.openURL(hasWhatsApp ? wa : mail).catch(() => Linking.openURL(mail).catch(() => undefined));
  };

  return (
    <FlowStep title="La tua email" subtitle="È quella con cui accedi. Ti serve anche per recuperare la password.">
      <View>
        {/* Sola lettura: l'ha scelta l'autoscuola. */}
        <SelectField label="Scelta dalla tua autoscuola" value={email} placeholder="" testID="onboarding-email" />
        <FieldNote>Non è la tua o vuoi cambiarla? Scrivici: la cambiamo noi.</FieldNote>
      </View>
      <Button
        label="Scrivici su WhatsApp"
        variant="secondary"
        size="small"
        leading={<Ionicons name="logo-whatsapp" size={18} color={V2.ink} />}
        onPress={contactSupport}
        testID="onboarding-email-change"
      />
    </FlowStep>
  );
}

/**
 * «Il tuo numero di cellulare». Da solo (allievo già attivo senza cellulare) è
 * una schermata singola: niente linea, «Continua» salva; dentro il primo login
 * passa al passo dopo.
 */
export function SessionPhoneStep() {
  const { draft, update, next, isFirst, isLast, finishError, clearFinishError } = useSessionFlow();
  const ref = useRef<TextInput>(null);
  useFlowFocus(ref);
  const ok = phoneIsComplete(draft.phone);

  return (
    <FlowStep
      title="Il tuo cellulare"
      subtitle="Serve alla tua autoscuola per avvisarti delle guide e dei posti che si liberano."
      ctaDisabled={!ok}
      // Il passo dopo (patente o disponibilità) non ha campi: la tastiera scende.
      onCta={() => ok && next(undefined, { keyboard: 'dismiss' })}
      below={isFirst ? <OnboardingExit /> : undefined}
      belowKey={isFirst ? 'exit' : ''}
    >
      <PhoneField
        ref={ref}
        label="Numero di cellulare"
        value={draft.phone}
        onChange={(phone) => {
          update({ phone });
          if (finishError) clearFinishError();
        }}
        // L'errore del salvataggio sta attaccato al campo quando è questo passo a salvare.
        error={isLast ? finishError : null}
        reserveErrorSpace
        pickerHref="/onboarding/country-picker"
        testID="onboarding-phone"
      />
    </FlowStep>
  );
}

/**
 * «Quando puoi fare guida?»: la settimana a riquadri, con fasce e regole lette
 * dal server all'apertura del percorso.
 *
 * - In fase guide (`required`) non si rimanda: si esce solo salvando, o con
 *   «Esci» se è il primo passo.
 * - Prima della fase guide: «Configura in seguito» (e la X, se è l'unico
 *   passo); il rinvio lo scrive il salvataggio di fine percorso.
 */
export function SessionAvailabilityStep() {
  const { draft, update, next, step, steps, isFirst, finishing } = useSessionFlow();
  const { bands, rules } = useSessionFlowData();
  const required = step.required;
  const only = steps.length === 1;
  const days = draft.days ?? {};
  const loaded = bands !== null;
  const shownBands = bands ?? DEFAULT_BANDS;
  const later = () => next({ days: null });

  return (
    <FlowStep
      title="Quando puoi fare guida?"
      subtitle={
        required
          ? 'Ti serve per prenotare le prime guide: scegli almeno un momento.'
          : 'Tocca i momenti in cui di solito sei libero.'
      }
      ctaDisabled={!loaded || !hasAnyRange(days)}
      onCta={() => next()}
      onClose={!required && only ? later : undefined}
      revealKey={preciseList(days, shownBands).length || undefined}
      below={
        !required ? (
          <BelowLink action="Configura in seguito" onPress={later} disabled={finishing} testID="onboarding-availability-later" />
        ) : isFirst ? (
          <OnboardingExit />
        ) : undefined
      }
      belowKey={!required ? `later-${finishing ? 1 : 0}` : isFirst ? 'exit' : ''}
    >
      {loaded ? (
        <Animated.View entering={fadeIn}>
          <StudentAvailabilityPicker
            days={days}
            bands={shownBands}
            rules={rules ?? DEFAULT_RULES}
            onChange={(nextDays) => update({ days: nextDays })}
            sheetHref="/onboarding/student-day"
            testPrefix="onboarding-availability"
          />
        </Animated.View>
      ) : (
        // Più o meno l'altezza dell'editor, così il caricamento non fa saltare la pagina.
        <View style={s.placeholder} />
      )}
    </FlowStep>
  );
}

/** «Tutto giusto?»: solo nei percorsi con più domande. Poi «Eccoti» e la home. */
export function SessionConfirmStep() {
  const { draft, edit, has } = useSessionFlow();
  const { bands, rules, email, submit } = useSessionFlowData();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = draft.days ?? {};

  const confirm = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await submit({ welcome: true });
    } catch (err) {
      setError(errorText(err, 'Non siamo riusciti a salvare. Riprova.'));
      setLoading(false);
    }
  };
  const to = (key: Parameters<typeof edit>[0]) => (loading ? undefined : () => edit(key));

  return (
    <FlowStep
      title="Tutto giusto?"
      subtitle="Potrai cambiare i tuoi dati anche dopo, dal profilo."
      cta="Conferma ed entra"
      // Qui il profilo si completa e si entra: l'azione chiave del percorso (§1.1.1).
      ctaBrand
      loading={loading}
      onCta={confirm}
      error={error}
    >
      <SummaryList>
        {has('name') ? (
          <SummaryRow
            label="Nome e cognome"
            value={`${draft.firstName.trim()} ${draft.lastName.trim()}`}
            onPress={to('name')}
            testID="onboarding-confirm-name"
          />
        ) : null}
        {has('email') ? <SummaryRow label="Email" value={email} onPress={to('email')} testID="onboarding-confirm-email" /> : null}
        {has('phone') ? (
          <SummaryRow
            label="Cellulare"
            value={formatPhone(phoneSubmitValue(draft.phone))}
            onPress={to('phone')}
            testID="onboarding-confirm-phone"
          />
        ) : null}
        {has('license') && draft.licenseCategory && draft.transmission ? (
          <SummaryRow
            label="Patente e cambio"
            value={`${licenseTitle(draft.licenseCategory)} · ${TRANSMISSION_COPY[draft.transmission].title.toLowerCase()}`}
            onPress={to('license')}
            testID="onboarding-confirm-license"
          />
        ) : null}
        {has('availability') ? (
          <WeekSummaryRow
            days={days}
            bands={bands ?? DEFAULT_BANDS}
            rules={rules ?? DEFAULT_RULES}
            onPress={to('availability')}
            testID="onboarding-confirm-week"
          />
        ) : null}
      </SummaryList>
    </FlowStep>
  );
}

const s = StyleSheet.create({
  placeholder: { height: ab(400) },
});
