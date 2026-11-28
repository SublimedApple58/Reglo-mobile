import React, { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { ClayButton, ClayList, ClayListRow, Icon3D } from '../../components/clay';
import { PhoneField, phoneIsComplete, phoneSubmitValue } from '../../components/PhoneField';
import { StudentAvailabilityPicker } from '../../components/studentAvailability/StudentAvailabilityPicker';
import { StudentWeekCard } from '../../components/studentAvailability/StudentWeekCard';
import { FlowStep, useFlowFocus } from '../../flow';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange } from '../../utils/studentAvailability';
import { preciseList } from '../../utils/studentGrid';
import { formatPhone } from '../firstAccess/FirstAccessContext';
import { fadeIn } from '../firstAccess/FirstAccessStepScreen';
import { errorText } from '../signup/SignupContext';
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
    <FlowStep
      hero={<Icon3D source={VITA_ART.busta} size={64} />}
      title="La tua email"
      subtitle="È quella con cui accedi. Ti serve anche per recuperare la password."
    >
      <ClayList>
        <ClayListRow
          title={email}
          subtitle="Scelta dalla tua autoscuola"
          trailing={<Ionicons name="lock-closed-outline" size={17} color={CLAY.chevron} />}
          testID="onboarding-email"
        />
      </ClayList>
      <View style={s.change}>
        <Text style={s.changeText}>Non è la tua o vuoi cambiarla?</Text>
        <ClayButton
          title="Scrivici su WhatsApp"
          variant="secondary"
          compact
          leading={<Ionicons name="logo-whatsapp" size={18} color={CLAY.ink} />}
          onPress={contactSupport}
          style={s.changeButton}
          testID="onboarding-email-change"
        />
      </View>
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
      hero={<Icon3D source={VITA_ART.telefono} size={64} />}
      title="Il tuo numero di cellulare"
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
      hero={<Icon3D source={VITA_ART.orologio} size={64} />}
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
          <ClayButton
            title="Configura in seguito"
            variant="secondary"
            onPress={later}
            disabled={finishing}
            testID="onboarding-availability-later"
          />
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
  const hasDays = hasAnyRange(days);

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
      hero={<Icon3D source={VITA_ART.cartellina} size={64} />}
      title="Tutto giusto?"
      subtitle="Controlla i tuoi dati. Potrai cambiarli anche dopo, dal profilo."
      cta="Conferma ed entra"
      loading={loading}
      onCta={confirm}
      error={error}
    >
      <ClayList>
        {has('name') ? (
          <ClayListRow
            title={`${draft.firstName.trim()} ${draft.lastName.trim()}`}
            subtitle="Nome e cognome"
            onPress={to('name')}
            testID="onboarding-confirm-name"
          />
        ) : null}
        {has('email') ? (
          <ClayListRow title={email} subtitle="Email" onPress={to('email')} testID="onboarding-confirm-email" />
        ) : null}
        {has('phone') ? (
          <ClayListRow
            title={formatPhone(phoneSubmitValue(draft.phone))}
            subtitle="Cellulare"
            onPress={to('phone')}
            testID="onboarding-confirm-phone"
          />
        ) : null}
        {has('license') && draft.licenseCategory && draft.transmission ? (
          <ClayListRow
            title={`${licenseTitle(draft.licenseCategory)} · ${TRANSMISSION_COPY[draft.transmission].title.toLowerCase()}`}
            subtitle="Patente e cambio"
            onPress={to('license')}
            testID="onboarding-confirm-license"
          />
        ) : null}
      </ClayList>
      {has('availability') ? (
        <Pressable
          onPress={to('availability')}
          style={({ pressed }) => pressed && s.pressedSoft}
          accessibilityRole="button"
          accessibilityLabel="La tua settimana, cambia"
          testID="onboarding-confirm-week"
        >
          <StudentWeekCard days={days} bands={bands ?? DEFAULT_BANDS} rules={rules ?? DEFAULT_RULES} title="Quando puoi fare guida" />
          <Text style={s.weekHint}>{hasDays ? 'Tocca la settimana per cambiarla' : 'Da configurare: tocca per scegliere'}</Text>
        </Pressable>
      ) : null}
    </FlowStep>
  );
}

const s = StyleSheet.create({
  change: { marginTop: 8, gap: 12 },
  changeText: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, paddingHorizontal: 2 },
  changeButton: { alignSelf: 'flex-start' },
  placeholder: { height: 400 },
  pressedSoft: { opacity: 0.7 },
  weekHint: { fontSize: 13.5, color: CLAY.ink4, marginTop: 10, textAlign: 'center' },
});
