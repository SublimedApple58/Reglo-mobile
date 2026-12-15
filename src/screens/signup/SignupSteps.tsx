import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Animated from 'react-native-reanimated';
import { ConfettiBurst, FieldGroup, FieldNote, PasswordReveal, SelectField, TextField } from '../../components/v2';
import { CodeBoxes } from '../../components/CodeBoxes';
import { PhoneField, phoneIsComplete, phoneSubmitValue } from '../../components/PhoneField';
import { StudentAvailabilityPicker } from '../../components/studentAvailability/StudentAvailabilityPicker';
import { useSession } from '../../context/SessionContext';
import { FlowStep, clearFlowDraft, useFlow, useFlowFocus } from '../../flow';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { regloApi } from '../../services/regloApi';
import type { LicenseCategory, PreLoginAvailability, StudentRegisterInput, Transmission } from '../../types/regloApi';
import { STUDENT_LICENSE_CATEGORIES, TRANSMISSIONS, isMotoLicenseCategory } from '../../utils/license';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange } from '../../utils/studentAvailability';
import { preciseList } from '../../utils/studentGrid';
import { formatBirthDate, formatPhone, isValidEmail } from '../firstAccess/FirstAccessContext';
import { fadeIn } from '../firstAccess/FirstAccessStepScreen';
import {
  CODE_LENGTH,
  SIGNUP_DRAFT_KEY,
  errorText,
  type LicenseDraft,
  useLicenseFlow,
  usePersonFlow,
  useSignup,
  useSignupSchool,
} from './SignupContext';
import { BelowLink, ChoiceSection, RadioRow, SummaryList, SummaryRow, WeekSummaryRow } from './StepParts';
import { payloadSchool, runWelcome } from '../../flow/welcome';

export { BelowLink } from './StepParts';

/**
 * I passi della registrazione in design system v2 (piano 004 fase 7,
 * 14/12/2026), sul modello di «Completa la registrazione» di Airbnb: titolo
 * 25/600 a sinistra, campi a riquadro con l'etichetta dentro (Nome sopra
 * Cognome in una cornice sola), righe d'aiuto 12 grigie, «Mostra» dentro il
 * campo password, scelte con il cerchio, riepilogo come «Informazioni
 * personali». Niente icone 3D nei passi (§1.6): restano nei momenti.
 * Prima c'erano due aspetti (clay e il percorso «caldo» del piano 008 per le
 * autoscuole col modulo Gestionale): ora uno solo per tutti.
 */

/** Rotta del foglio «Un orario preciso» delle disponibilità (stack `(auth)`). */
const DAY_HREF = '/(auth)/student-day';
/** Il push dal login deve finire prima che salga la tastiera del primo passo. */
const AFTER_PUSH_MS = 620;

/** 1 · Il codice di invito: si controlla subito, così si vede a chi ci si iscrive. */
export function SignupCodeStep() {
  const router = useRouter();
  const { draft, update, next } = useSignup();
  const { setSchool, arriving } = useSignupSchool();
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useFlowFocus(ref, arriving() ? AFTER_PUSH_MS : undefined);
  const complete = draft.code.length === CODE_LENGTH;

  const submit = async () => {
    if (loading || !complete) return;
    setError(null);
    setLoading(true);
    try {
      const school = await regloApi.checkSignupCode(draft.code);
      // I passi dopo dipendono dall'autoscuola: si fissano qui.
      setSchool(school);
      next(undefined, { keyboard: 'dismiss' });
    } catch (err) {
      setError(errorText(err, 'Non riusciamo a controllare il codice. Riprova.'));
      setLoading(false);
    }
  };

  return (
    <FlowStep
      title="Il codice della tua autoscuola"
      subtitle="Sei caratteri: te lo danno in segreteria."
      // Chi è già stato iscritto dall'autoscuola non ha un codice: fa il Primo accesso.
      below={
        <BelowLink
          text="Ti ha già iscritto l'autoscuola?"
          action="Primo accesso"
          onPress={() => router.push('/(auth)/first-access')}
          testID="signup-first-access"
        />
      }
      belowKey="first-access"
      ctaDisabled={!complete}
      loading={loading}
      onCta={submit}
      error={error}
    >
      <CodeBoxes
        ref={ref}
        value={draft.code}
        onChange={(code) => {
          update({ code });
          if (error) setError(null);
        }}
        length={CODE_LENGTH}
        focused={focused}
        onFocusChange={setFocused}
        onSubmit={submit}
        editable={!loading}
        testID="signup-code"
      />
    </FlowStep>
  );
}

/** 2 · «È la tua autoscuola?» / «È il tuo istruttore?»: schermata a sé (REG-818). */
export { SignupSchoolStep } from './SignupSchoolScreen';

/**
 * I passi da qui alla disponibilità sono del CATALOGO: li montano uguali la
 * registrazione, il Primo accesso (`FirstAccessFlow`) e l'onboarding
 * (`SessionFlow`), che cambiano solo i testi dove serve. Leggono la parte
 * comune della bozza (`PersonDraft`).
 */
type Shared = {
  /** Prefisso dei testID (`signup`, `first-access`). */
  testPrefix?: string;
};

/** 3 · Come ti chiami: nome sopra cognome, una cornice sola (Airbnb «Nome legale»). */
export function SignupNameStep({
  title = 'Come ti chiami?',
  subtitle,
  focus = true,
  below,
  testPrefix = 'signup',
}: Shared & {
  title?: string;
  subtitle?: string;
  /** Sotto la CTA («Esci» quando è il primo passo di un percorso bloccante). */
  below?: React.ReactNode;
  /** false = i campi arrivano già scritti (Primo accesso): la tastiera non sale da sola. */
  focus?: boolean;
}) {
  const { draft, update, next } = usePersonFlow();
  const firstRef = useRef<TextInput>(null);
  const lastRef = useRef<TextInput>(null);
  const none = useRef<TextInput>(null);
  useFlowFocus(focus ? firstRef : none);
  const ok = draft.firstName.trim().length > 0 && draft.lastName.trim().length > 1;
  const go = () => ok && next();

  return (
    <FlowStep
      title={title}
      subtitle={subtitle}
      ctaDisabled={!ok}
      onCta={go}
      below={below}
      belowKey={below ? 'below' : ''}
    >
      <View>
        <FieldGroup>
          <TextField
            ref={firstRef}
            position="top"
            label="Nome"
            value={draft.firstName}
            onChangeText={(firstName) => update({ firstName })}
            autoCapitalize="words"
            autoCorrect={false}
            textContentType="givenName"
            autoComplete="given-name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => lastRef.current?.focus()}
            testID={`${testPrefix}-first-name`}
          />
          <TextField
            ref={lastRef}
            position="bottom"
            label="Cognome"
            value={draft.lastName}
            onChangeText={(lastName) => update({ lastName })}
            autoCapitalize="words"
            autoCorrect={false}
            textContentType="familyName"
            autoComplete="family-name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={go}
            testID={`${testPrefix}-last-name`}
          />
        </FieldGroup>
        <FieldNote>
          Scrivili come sul documento d&apos;identità: servono all&apos;autoscuola per la tua pratica.
        </FieldNote>
      </View>
    </FlowStep>
  );
}

/** 4 · Email: si controlla subito che sia libera, non alla fine. */
export function SignupEmailStep({ testPrefix = 'signup' }: Shared) {
  const router = useRouter();
  const { draft, update, next } = usePersonFlow();
  const ref = useRef<TextInput>(null);
  useFlowFocus(ref);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taken, setTaken] = useState(false);
  const valid = isValidEmail(draft.email);

  const submit = async () => {
    if (loading || !valid) return;
    setError(null);
    setTaken(false);
    setLoading(true);
    try {
      const { emailAvailable } = await regloApi.checkSignupEmail(draft.email.trim());
      if (!emailAvailable) {
        setTaken(true);
        setError('Esiste già un account con questa email.');
        setLoading(false);
        return;
      }
      next();
    } catch (err) {
      setError(errorText(err, "Non riusciamo a controllare l'email. Riprova."));
      setLoading(false);
    }
  };

  const toLogin = () => {
    router.navigate('/(auth)/login');
    setTimeout(() => router.push('/(auth)/login-sheet'), 450);
  };

  const emailError =
    error ?? (touched && draft.email.trim() && !valid ? "Controlla l'email: non sembra valida." : null);

  return (
    <FlowStep
      title="La tua email"
      ctaDisabled={!valid}
      loading={loading}
      onCta={submit}
      below={
        taken ? (
          <BelowLink text="È il tuo account?" action="Accedi" onPress={toLogin} testID={`${testPrefix}-to-login`} />
        ) : undefined
      }
      belowKey={taken ? 'login' : ''}
    >
      <View>
        <TextField
          ref={ref}
          label="Email"
          value={draft.email}
          onChangeText={(email) => {
            update({ email });
            if (error) setError(null);
            if (taken) setTaken(false);
          }}
          onBlur={() => setTouched(true)}
          placeholder="nome@email.it"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          // Solo «email»: l'utente dell'account è il campo nascosto accanto alla password.
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={submit}
          error={!!emailError}
          testID={`${testPrefix}-email`}
        />
        {emailError ? (
          <Animated.View entering={fadeIn}>
            <FieldNote tone="error" testID={`${testPrefix}-email-error`}>
              {emailError}
            </FieldNote>
          </Animated.View>
        ) : (
          <FieldNote>Ti serve per recuperare la password e per le comunicazioni dell&apos;autoscuola.</FieldNote>
        )}
      </View>
    </FlowStep>
  );
}

/** 5 · Cellulare, con il prefisso e il consenso WhatsApp di REG-500. */
export function SignupPhoneStep() {
  const { draft, update, next } = useSignup();
  const ref = useRef<TextInput>(null);
  useFlowFocus(ref);
  const ok = phoneIsComplete(draft.phone);

  return (
    <FlowStep title="Il tuo cellulare" ctaDisabled={!ok} onCta={() => ok && next()}>
      <View>
        <PhoneField
          ref={ref}
          label="Numero di cellulare"
          value={draft.phone}
          onChange={(phone) => update({ phone })}
          testID="signup-phone"
        />
        <FieldNote>
          Lo userai per entrare nell&apos;app e per gli avvisi sulle guide. Continuando accetti di riceverli su
          WhatsApp: puoi smettere quando vuoi dal profilo o rispondendo STOP.
        </FieldNote>
      </View>
    </FlowStep>
  );
}

/**
 * 6 · Password.
 *
 * Questo passo resta MONTATO fino alla fine del percorso (`keepMounted` del
 * guscio). iOS propone «Vuoi salvare la password?» quando un campo sicuro con
 * del testo esce dalla schermata: se il passo si smontasse andando avanti, la
 * proposta uscirebbe a metà strada, prima che l'account esista. Così esce una
 * volta sola, quando tutta la registrazione lascia il posto alla home.
 *
 * Il campo nascosto prima della password dice a iOS qual è l'utente da
 * salvare insieme (l'email scritta due passi prima).
 */
export function SignupPasswordStep({
  subtitle = "Con la tua email o il tuo numero e questa password entrerai nell'app le prossime volte.",
  testPrefix = 'signup',
}: Shared & { subtitle?: string }) {
  const { draft, update, next } = usePersonFlow();
  const ref = useRef<TextInput>(null);
  useFlowFocus(ref);
  const [visible, setVisible] = useState(false);
  const ok = draft.password.length >= 6;
  // Il passo dopo (data di nascita) non ha campi: la tastiera scende.
  const go = () => ok && next(undefined, { keyboard: 'dismiss' });

  return (
    <FlowStep title="Scegli una password" subtitle={subtitle} ctaDisabled={!ok} onCta={go}>
      <View>
        <TextInput
          value={draft.email.trim()}
          textContentType="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect={false}
          style={s.username}
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no"
          importantForAutofill="yes"
          tabIndex={-1}
        />
        <TextField
          ref={ref}
          label="Password"
          value={draft.password}
          onChangeText={(password) => update({ password })}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          autoComplete="new-password"
          passwordRules="minlength: 6;"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={go}
          testID={`${testPrefix}-password`}
          trailing={<PasswordReveal visible={visible} onToggle={() => setVisible((v) => !v)} />}
        />
        <FieldNote>
          {ok ? 'Perfetto.' : `Almeno 6 caratteri: ancora ${Math.max(0, 6 - draft.password.length)}.`}
        </FieldNote>
      </View>
    </FlowStep>
  );
}

const yearsAgo = (years: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d;
};

const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** 7 · Data di nascita: il campo, e sotto la ruota nativa su iOS; su Android il campo apre il calendario. */
export function SignupBirthStep({ testPrefix = 'signup' }: Shared) {
  const { draft, update, next } = usePersonFlow();
  const [androidOpen, setAndroidOpen] = useState(false);
  const value = draft.birthDate ? new Date(`${draft.birthDate}T12:00:00`) : yearsAgo(18);
  const today = new Date();
  // Se il compleanno è oggi, gli auguri e un po' di coriandoli (piano 008).
  const birthday = !!draft.birthDate && value.getDate() === today.getDate() && value.getMonth() === today.getMonth();
  const name = (draft.firstName ?? '').trim();

  const onChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setAndroidOpen(false);
    if (event.type === 'dismissed' || !date) return;
    update({ birthDate: toIso(date) });
  };

  return (
    <FlowStep
      title="La tua data di nascita"
      subtitle="Serve all'autoscuola per la tua pratica."
      ctaDisabled={!draft.birthDate}
      onCta={() => draft.birthDate && next()}
    >
      <View>
        <SelectField
          label="Data di nascita"
          value={draft.birthDate ? formatBirthDate(draft.birthDate) : null}
          placeholder={Platform.OS === 'ios' ? 'Gira la ruota qui sotto' : 'Scegli la data'}
          onPress={Platform.OS === 'android' ? () => setAndroidOpen(true) : undefined}
          active={Platform.OS === 'ios' || androidOpen}
          testID={Platform.OS === 'ios' ? `${testPrefix}-birth-value` : `${testPrefix}-birth`}
        />
        {birthday ? (
          <Animated.View entering={fadeIn}>
            <FieldNote>{name ? `Oggi! Tanti auguri, ${name}.` : 'Oggi! Tanti auguri.'}</FieldNote>
          </Animated.View>
        ) : null}
      </View>
      {birthday ? (
        <View style={s.confetti} pointerEvents="none">
          {/* Coriandoli B (piano 009): una manciata per 1 s. */}
          <ConfettiBurst />
        </View>
      ) : null}
      {Platform.OS === 'ios' ? (
        <View style={s.wheel}>
          <DateTimePicker
            value={value}
            mode="date"
            display="spinner"
            locale="it-IT"
            maximumDate={yearsAgo(14)}
            minimumDate={yearsAgo(100)}
            onChange={onChange}
            themeVariant="light"
            testID={`${testPrefix}-birth`}
          />
        </View>
      ) : androidOpen ? (
        <DateTimePicker
          value={value}
          mode="date"
          maximumDate={yearsAgo(14)}
          minimumDate={yearsAgo(100)}
          onChange={onChange}
        />
      ) : null}
    </FlowStep>
  );
}

/**
 * Come si presenta ogni patente all'allievo: la sigla che conosce («Patente
 * B») e il mezzo. `AMQ` è una sigla nostra: per lui è la AM della microcar.
 */
const LICENSE_COPY: Record<string, { title: string; subtitle: string }> = {
  B: { title: 'Patente B', subtitle: 'Auto' },
  AMQ: { title: 'Patente AM', subtitle: 'Microcar' },
  B1: { title: 'Patente B1', subtitle: 'Quadriciclo pesante' },
  AM: { title: 'Patente AM', subtitle: 'Ciclomotore' },
  A1: { title: 'Patente A1', subtitle: 'Moto fino a 125 cc' },
  A2: { title: 'Patente A2', subtitle: 'Moto di media potenza' },
  A: { title: 'Patente A', subtitle: 'Tutte le moto' },
};

export const TRANSMISSION_COPY: Record<Transmission, { title: string; subtitle: string }> = {
  manual: { title: 'Manuale', subtitle: 'Con la frizione' },
  automatic: { title: 'Automatico', subtitle: 'Senza frizione' },
};

export const licenseTitle = (category: LicenseCategory) => LICENSE_COPY[category]?.title ?? `Patente ${category}`;

/** Ordine delle auto: B, B1, AM (microcar). */
const CAR_ORDER = ['B', 'B1', 'AMQ'];

/** 8 · Che patente fai? Solo se l'autoscuola lascia scegliere (REG-424). Auto e moto in due gruppi. */
export function SignupLicenseStep({ below }: { below?: React.ReactNode }) {
  const { draft, update, next } = useLicenseFlow();
  const rank = (c: string) => (CAR_ORDER.includes(c) ? CAR_ORDER.indexOf(c) : CAR_ORDER.length);
  const cars = STUDENT_LICENSE_CATEGORIES.filter((c) => !isMotoLicenseCategory(c)).sort((a, b) => rank(a) - rank(b));
  const motos = STUDENT_LICENSE_CATEGORIES.filter((c) => isMotoLicenseCategory(c));
  const group = (title: string, cats: LicenseCategory[], first: boolean) => (
    <View key={title}>
      <ChoiceSection title={title} first={first} />
      {cats.map((category, i) => (
        <RadioRow
          key={category}
          title={licenseTitle(category)}
          subtitle={LICENSE_COPY[category]?.subtitle}
          selected={draft.licenseCategory === category}
          onPress={() => update({ licenseCategory: category })}
          divider={i > 0}
          testID={`license-${category}`}
        />
      ))}
    </View>
  );

  return (
    <FlowStep
      title="Che patente fai?"
      subtitle="Serve alla tua autoscuola per organizzare le guide."
      ctaDisabled={!draft.licenseCategory}
      onCta={() => draft.licenseCategory && next()}
      below={below}
      belowKey={below ? 'below' : ''}
    >
      <View>
        {cars.length ? group('Auto', cars, true) : null}
        {motos.length ? group('Moto', motos, !cars.length) : null}
      </View>
    </FlowStep>
  );
}

/**
 * 9 · Cambio manuale o automatico? Con `allowUnsure` (registrazione) c'è anche
 * «Non lo so ancora»: resta in bozza come scelta a sé, al server non si manda
 * il cambio e la registrazione mette «manuale» (`signupLicenseChoice`), che
 * l'autoscuola corregge. A sessione aperta (`setLicensePath`) il cambio serve.
 */
export function SignupTransmissionStep({ allowUnsure = false }: { allowUnsure?: boolean }) {
  const { draft, next } = useLicenseFlow();
  const { draft: full, update: updateFull } = useFlow<LicenseDraft & { transmissionUnsure?: boolean }>();
  const unsure = allowUnsure && full.transmissionUnsure === true;
  const options: { key: Transmission | 'unsure'; title: string; subtitle: string }[] = [
    ...TRANSMISSIONS.map((key) => ({ key, ...TRANSMISSION_COPY[key] })),
    ...(allowUnsure
      ? [{ key: 'unsure' as const, title: 'Non lo so ancora', subtitle: "Ne parli con l'autoscuola" }]
      : []),
  ];
  const chosen = (key: Transmission | 'unsure') => (key === 'unsure' ? unsure : !unsure && draft.transmission === key);
  const ok = Boolean(draft.transmission) || unsure;

  return (
    <FlowStep
      title="Cambio manuale o automatico?"
      subtitle="Si può cambiare più avanti, con la tua autoscuola."
      ctaDisabled={!ok}
      onCta={() => ok && next()}
    >
      <View>
        {options.map((o, i) => (
          <RadioRow
            key={o.key}
            title={o.title}
            subtitle={o.subtitle}
            selected={chosen(o.key)}
            onPress={() =>
              o.key === 'unsure'
                ? updateFull({ transmission: null, transmissionUnsure: true })
                : updateFull({ transmission: o.key, transmissionUnsure: false })
            }
            divider={i > 0}
            testID={`transmission-${o.key}`}
          />
        ))}
      </View>
    </FlowStep>
  );
}

/**
 * 10 · Quando puoi fare guida? La settimana a riquadri (`StudentAvailabilityPicker`).
 * Fasce e regole arrivano con il codice di invito; se l'allievo parte dalle
 * guide il passo non si rimanda (niente «Configura in seguito»).
 */
export function SignupAvailabilityStep({
  availability,
  testPrefix = 'signup',
}: Shared & {
  /** Fasce e regole dell'autoscuola (dal codice di invito o da `first-access/start`). */
  availability?: PreLoginAvailability | null;
}) {
  const { draft, update, next, step } = usePersonFlow();
  const required = step.required;
  const days = draft.days ?? {};
  const bands = availability?.bands ?? DEFAULT_BANDS;
  const preciseCount = preciseList(days, bands).length;

  return (
    <FlowStep
      title="Quando puoi fare guida?"
      subtitle={
        required
          ? 'Ti serve per prenotare le prime guide: scegli almeno un momento.'
          : 'Tocca i momenti in cui di solito sei libero.'
      }
      cta="Continua"
      ctaDisabled={!hasAnyRange(days)}
      onCta={() => next()}
      // Un orario preciso appena aggiunto porta in vista la lista, con «Aggiungi» sotto.
      revealKey={preciseCount || undefined}
      below={
        required ? undefined : (
          <BelowLink
            action="Configura in seguito"
            onPress={() => next({ days: null })}
            testID={`${testPrefix}-availability-later`}
          />
        )
      }
      belowKey={required ? '' : 'later'}
    >
      <StudentAvailabilityPicker
        days={days}
        bands={bands}
        rules={availability?.rules ?? DEFAULT_RULES}
        onChange={(nextDays) => update({ days: nextDays })}
        sheetHref={DAY_HREF}
        testPrefix={`${testPrefix}-availability`}
      />
    </FlowStep>
  );
}

/**
 * 11 · «Tutto giusto?»: il riepilogo di TUTTO, una volta sola, alla fine. Qui
 * nasce l'account (CTA lime: è l'azione chiave del percorso, §1.1.1); ogni
 * riga porta a correggere il suo passo e da lì si torna dritti qui. Poi
 * «Eccoti» e la sessione si apre.
 */
export function SignupConfirmStep() {
  const router = useRouter();
  const { applyAuthPayload } = useSession();
  const { draft, edit, goTo, has, runMoment, clearMoment, steps } = useSignup();
  const { school } = useSignupSchool();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = draft.days ?? {};
  const hasDays = hasAnyRange(days);
  const unsureTransmission = draft.transmissionUnsure === true && !draft.transmission;
  const withLicense = has('license') && Boolean(draft.licenseCategory && (draft.transmission || unsureTransmission));

  const submit = async () => {
    if (loading || !draft.birthDate) return;
    setError(null);
    setLoading(true);
    const input: StudentRegisterInput = {
      name: `${draft.firstName.trim()} ${draft.lastName.trim()}`,
      email: draft.email.trim(),
      phone: phoneSubmitValue(draft.phone),
      password: draft.password,
      confirmPassword: draft.password,
      schoolCode: draft.code,
      // REG-500: il consenso è scritto sotto il campo del cellulare.
      whatsappConsent: true,
      birthDate: draft.birthDate,
      ...(withLicense
        ? {
            licenseCategory: draft.licenseCategory!,
            ...(draft.transmission ? { transmission: draft.transmission } : {}),
          }
        : {}),
      // REG-837: senza il passo (l'allievo non prenoterà dall'app) non si manda niente.
      ...(has('availability') ? (hasDays ? { availability: { ranges: days } } : { availabilityLater: true }) : {}),
    };
    let payload;
    try {
      payload = await regloApi.studentRegister(input);
    } catch (err) {
      setError(errorText(err, 'Non siamo riusciti a creare il tuo account. Riprova.'));
      setLoading(false);
      return;
    }
    // L'account c'è: la bozza sul telefono non serve più.
    await clearFlowDraft(SIGNUP_DRAFT_KEY);
    // Il momento caldo, poi la sessione si apre e l'AuthGate
    // porta alla home (il momento resta a schermo fino ad allora).
    // Flusso unico (10/12): col modulo Gestionale acceso non si va alla home ma
    // ai documenti (`app/iscrizione`), che si aprono col benvenuto. Il segno
    // resta sul telefono: chi chiude l'app riparte da lì.
    const continues = school?.gestionale === true;
    if (continues) await enrollmentStore.start({ userId: payload.user.id, offset: steps.length, fresh: true });
    // Piano 009: il momento vero «Eccoti, Sara!» (festa, logo accanto al nome, «Andiamo»).
    await runWelcome(runMoment, {
      name: draft.firstName.trim(),
      school: payloadSchool(payload, school?.company.name),
      continues,
    });
    try {
      await applyAuthPayload(payload);
    } catch {
      void enrollmentStore.stop();
      // L'account esiste ma la sessione non si è aperta: si entra da «Accedi».
      clearMoment();
      router.replace('/(auth)/login');
    }
  };

  const to = (fn: () => void) => (loading ? undefined : fn);
  const schoolLine = school?.instructorName
    ? `${school?.company.name ?? draft.code} · con ${school.instructorName}`
    : (school?.company.name ?? draft.code);

  return (
    <FlowStep
      title="Tutto giusto?"
      subtitle="Potrai cambiare i tuoi dati anche dopo, dal profilo."
      cta="Crea account"
      ctaBrand
      loading={loading}
      onCta={submit}
      error={error}
    >
      <SummaryList>
        {/* Cambiare codice può cambiare i passi: da lì si ripercorre tutto. */}
        <SummaryRow
          label="Autoscuola"
          value={schoolLine}
          onPress={to(() => goTo('code'))}
          testID="signup-confirm-school"
        />
        <SummaryRow
          label="Nome e cognome"
          value={`${draft.firstName.trim()} ${draft.lastName.trim()}`}
          onPress={to(() => edit('name'))}
          testID="signup-confirm-name"
        />
        <SummaryRow
          label="Email"
          value={draft.email.trim()}
          onPress={to(() => edit('email'))}
          testID="signup-confirm-email"
        />
        <SummaryRow
          label="Cellulare"
          value={formatPhone(phoneSubmitValue(draft.phone))}
          onPress={to(() => edit('phone'))}
          testID="signup-confirm-phone"
        />
        <SummaryRow
          label="Data di nascita"
          value={draft.birthDate ? formatBirthDate(draft.birthDate) : ''}
          onPress={to(() => edit('birth'))}
          testID="signup-confirm-birth"
        />
        {withLicense ? (
          <SummaryRow
            label="Patente e cambio"
            value={`${licenseTitle(draft.licenseCategory!)} · ${draft.transmission ? TRANSMISSION_COPY[draft.transmission].title.toLowerCase() : 'cambio da decidere'}`}
            onPress={to(() => edit('license'))}
            testID="signup-confirm-license"
          />
        ) : null}
        {has('availability') ? (
          <WeekSummaryRow
            days={days}
            bands={school?.availability?.bands ?? DEFAULT_BANDS}
            rules={school?.availability?.rules ?? DEFAULT_RULES}
            onPress={to(() => edit('availability'))}
            testID="signup-confirm-week"
          />
        ) : null}
      </SummaryList>
    </FlowStep>
  );
}

const s = StyleSheet.create({
  // Campo dell'utente per il portachiavi: c'è, ma non si vede e non si tocca.
  username: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0 },
  wheel: { alignItems: 'center', marginHorizontal: -8 },
  confetti: { position: 'absolute', left: -24, right: -24, top: -150, height: 260 },
});
