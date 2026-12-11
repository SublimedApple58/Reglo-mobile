import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { ClayButton, ClayField, ClayList, ClayListRow, Icon3D } from '../../components/clay';
import { CodeBoxes } from '../../components/CodeBoxes';
import { PhoneField, phoneIsComplete, phoneSubmitValue } from '../../components/PhoneField';
import { StudentAvailabilityPicker } from '../../components/studentAvailability/StudentAvailabilityPicker';
import { StudentWeekCard } from '../../components/studentAvailability/StudentWeekCard';
import { WarmAvailabilityPicker } from '../../components/studentAvailability/WarmAvailabilityPicker';
import { useSession } from '../../context/SessionContext';
import { FlowStep, clearFlowDraft, useFlow, useFlowFocus, useFlowWarm } from '../../flow';
import { Confetti } from '../../components/fascicolo/Celebration';
import { WarmField } from './WarmField';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { car34Art } from '../../road/markerArt';
import { regloApi } from '../../services/regloApi';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { LicenseCategory, PreLoginAvailability, StudentRegisterInput, Transmission } from '../../types/regloApi';
import { STUDENT_LICENSE_CATEGORIES, TRANSMISSIONS, isMotoLicenseCategory } from '../../utils/license';
import { DEFAULT_BANDS, DEFAULT_RULES, hasAnyRange } from '../../utils/studentAvailability';
import { SchoolMark } from '../../components/SchoolMark';
import { RowChevron } from '../../fascicolo/steps/StepParts';
import { initialsOf } from '../../road/format';
import { bandSummaryText, preciseList } from '../../utils/studentGrid';
import { formatBirthDate, formatPhone, isValidEmail } from '../firstAccess/FirstAccessContext';
import { fadeIn, fadeOut } from '../firstAccess/FirstAccessStepScreen';
import { CODE_LENGTH, SIGNUP_DRAFT_KEY, errorText, type LicenseDraft, useLicenseFlow, usePersonFlow, useSignup, useSignupSchool } from './SignupContext';

const CAR_ART = car34Art('rosso');
const MOTO_ART = require('../../../assets/icons3d-ai/moto.png');

/** Rotta del foglio «Un orario preciso» delle disponibilità (stack `(auth)`). */
const DAY_HREF = '/(auth)/student-day';
/** Il push dal login deve finire prima che salga la tastiera del primo passo. */
const AFTER_PUSH_MS = 620;

/** Testo toccabile sotto la CTA. */
export function BelowLink({ text, action, onPress, testID }: { text?: string; action: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => [s.below, pressed && s.pressed]}
      accessibilityRole="button"
      testID={testID}
    >
      <Text style={s.belowText}>
        {text ? `${text} ` : ''}
        <Text style={s.belowAction}>{action}</Text>
      </Text>
    </Pressable>
  );
}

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
      // Piano 008, tavola 1 (Tiziano 11/12/2026): uguale per TUTTE le autoscuole, col biglietto
      // grande e il primo accesso come secondario («Mi ha già iscritto l'autoscuola»).
      alwaysWarm
      art="biglietto"
      artSize={140}
      title={"Hai il codice\ndell'autoscuola?"}
      subtitle="Te lo danno in segreteria."
      below={
        <ClayButton
          title="Mi ha già iscritto l'autoscuola"
          variant="secondary"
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
        big
      />
    </FlowStep>
  );
}

/** 2 · «È la tua autoscuola?» / «È il tuo istruttore?»: schermata a sé (REG-818). */
export { SignupSchoolStep } from './SignupSchoolScreen';

/**
 * I passi da qui alla disponibilità sono del CATALOGO: li montano uguali la
 * registrazione e il Primo accesso (`FirstAccessFlow`), che cambia solo i
 * testi dove serve. Leggono la parte comune della bozza (`PersonDraft`).
 */
type Shared = {
  /** Prefisso dei testID (`signup`, `first-access`). */
  testPrefix?: string;
};

/** 3 · Come ti chiami: nome e cognome, due campi. */
export function SignupNameStep({
  title = 'Come ti chiami?',
  subtitle = "Scrivilo come sui documenti: serve all'autoscuola per la tua pratica.",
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
  const warm = useFlowWarm();

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.tessera} size={64} />}
      title={title}
      subtitle={subtitle}
      art="cartellino"
      warmTitle={'Piacere!\nCome ti chiami?'}
      warmSubtitle={null}
      ctaDisabled={!ok}
      onCta={go}
      below={below}
      belowKey={below ? 'below' : ''}
    >
      {warm ? (
        <View>
          <WarmField
            first
            ref={firstRef}
            placeholder="Nome"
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
          <WarmField
            ref={lastRef}
            placeholder="Cognome"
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
        </View>
      ) : (
      // Affiancati: con l'icona sopra e la tastiera aperta, in colonna il cognome finiva sotto la CTA.
      <View style={s.nameRow}>
        <ClayField
          ref={firstRef}
          style={s.nameField}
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
        <ClayField
          ref={lastRef}
          style={s.nameField}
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
      </View>
      )}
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

  const warm = useFlowWarm();
  const emailError = error ?? (touched && draft.email.trim() && !valid ? "Controlla l'email: non sembra valida." : null);
  const emailProps = {
    value: draft.email,
    onChangeText: (email: string) => {
      update({ email });
      if (error) setError(null);
      if (taken) setTaken(false);
    },
    onBlur: () => setTouched(true),
    placeholder: 'nome@email.it',
    keyboardType: 'email-address' as const,
    autoCapitalize: 'none' as const,
    autoCorrect: false,
    // Solo «email»: l'utente dell'account è il campo nascosto accanto alla password.
    textContentType: 'emailAddress' as const,
    autoComplete: 'email' as const,
    returnKeyType: 'next' as const,
    submitBehavior: 'submit' as const,
    onSubmitEditing: submit,
    testID: `${testPrefix}-email`,
  };

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.busta} size={64} />}
      title="La tua email"
      subtitle="Ti serve per recuperare la password e per ricevere le comunicazioni dell'autoscuola."
      art="busta"
      warmTitle={'Qual è la tua\nemail?'}
      warmSubtitle="Per recuperare la password e per gli avvisi dell'autoscuola."
      ctaDisabled={!valid}
      loading={loading}
      onCta={submit}
      below={taken ? <BelowLink text="È il tuo account?" action="Accedi" onPress={toLogin} testID={`${testPrefix}-to-login`} /> : undefined}
      belowKey={taken ? 'login' : ''}
    >
      {warm ? (
        <WarmField first ref={ref} {...emailProps} error={emailError} style={s.warmSmall} />
      ) : (
        <ClayField ref={ref} label="Email" {...emailProps} error={emailError} />
      )}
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
    <FlowStep
      hero={<Icon3D source={VITA_ART.telefono} size={64} />}
      title="Il tuo numero di cellulare"
      subtitle="Lo userai per entrare nell'app e per ricevere gli avvisi sulle guide."
      art="telefono"
      warmTitle={'E il tuo\ncellulare?'}
      warmSubtitle="Per entrare nell'app e per gli avvisi sulle guide."
      ctaDisabled={!ok}
      onCta={() => ok && next()}
    >
      <PhoneField
        ref={ref}
        label="Numero di cellulare"
        value={draft.phone}
        onChange={(phone) => update({ phone })}
        testID="signup-phone"
      />
      <Text style={s.note}>
        Continuando accetti di riceverli su WhatsApp. Puoi smettere quando vuoi dal profilo o rispondendo STOP.
      </Text>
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
  const warm = useFlowWarm();
  const pwProps = {
    value: draft.password,
    onChangeText: (password: string) => update({ password }),
    secureTextEntry: !visible,
    autoCapitalize: 'none' as const,
    autoCorrect: false,
    textContentType: 'newPassword' as const,
    autoComplete: 'new-password' as const,
    passwordRules: 'minlength: 6;',
    placeholder: 'Almeno 6 caratteri',
    returnKeyType: 'next' as const,
    submitBehavior: 'submit' as const,
    onSubmitEditing: go,
    testID: `${testPrefix}-password`,
  };

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.lucchetto} size={64} />}
      title="Scegli una password"
      subtitle={subtitle}
      art="lucchetto"
      warmTitle={'Scegli una\npassword'}
      warmSubtitle="Con questa entrerai nell'app le prossime volte."
      ctaDisabled={!ok}
      onCta={go}
    >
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
        {warm ? (
          <WarmField first ref={ref} {...pwProps} style={[s.warmSmall, s.warmPassword]} />
        ) : (
          <ClayField ref={ref} label="Password" {...pwProps} />
        )}
        <Pressable onPress={() => setVisible((v) => !v)} hitSlop={10} style={warm ? s.revealWarm : s.reveal} accessibilityRole="button">
          <Text style={s.revealText}>{visible ? 'Nascondi' : 'Mostra'}</Text>
        </Pressable>
      </View>
      <Text style={s.note}>{ok ? 'Perfetto.' : `Ancora ${Math.max(0, 6 - draft.password.length)} caratteri.`}</Text>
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

/** 7 · Data di nascita: ruota nativa su iOS, calendario nativo su Android. */
export function SignupBirthStep({ testPrefix = 'signup' }: Shared) {
  const { draft, update, next } = usePersonFlow();
  const [androidOpen, setAndroidOpen] = useState(false);
  const value = draft.birthDate ? new Date(`${draft.birthDate}T12:00:00`) : yearsAgo(18);
  const warm = useFlowWarm();
  const today = new Date();
  // Piano 008: se il compleanno è oggi, gli auguri e due coriandoli.
  const birthday =
    !!draft.birthDate && value.getDate() === today.getDate() && value.getMonth() === today.getMonth();
  const name = (draft.firstName ?? '').trim();

  const onChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setAndroidOpen(false);
    if (event.type === 'dismissed' || !date) return;
    update({ birthDate: toIso(date) });
  };

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.cartellina} size={64} />}
      title="La tua data di nascita"
      subtitle="Serve all'autoscuola per la tua pratica."
      art="torta"
      warmTitle={'Quando è il tuo\ncompleanno?'}
      warmSubtitle={null}
      ctaDisabled={!draft.birthDate}
      onCta={() => draft.birthDate && next()}
    >
      {warm ? (
        <View style={s.warmBirth}>
          <Text style={[s.warmDate, !draft.birthDate && s.warmDateEmpty]} testID={`${testPrefix}-birth-value`}>
            {draft.birthDate ? formatBirthDate(draft.birthDate) : 'Gira la ruota'}
          </Text>
          {birthday ? (
            <Animated.Text entering={fadeIn} style={s.warmWish}>
              {name ? `Oggi! Tanti auguri, ${name}` : 'Oggi! Tanti auguri'}
            </Animated.Text>
          ) : null}
        </View>
      ) : null}
      {warm && birthday ? (
        <View style={s.warmConfetti} pointerEvents="none">
          <Confetti count={14} delayMs={60} />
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
      ) : (
        <>
          <Pressable onPress={() => setAndroidOpen(true)} style={[s.dateField, CLAY_SHADOW.sink]} testID={`${testPrefix}-birth`}>
            <Text style={draft.birthDate ? s.dateValue : s.datePlaceholder}>
              {draft.birthDate ? formatBirthDate(draft.birthDate) : 'Scegli la data'}
            </Text>
          </Pressable>
          {androidOpen ? (
            <DateTimePicker
              value={value}
              mode="date"
              maximumDate={yearsAgo(14)}
              minimumDate={yearsAgo(100)}
              onChange={onChange}
            />
          ) : null}
        </>
      )}
      {draft.birthDate && Platform.OS === 'ios' && !warm ? (
        <Animated.Text entering={fadeIn} style={s.birthValue} testID={`${testPrefix}-birth-value`}>
          {formatBirthDate(draft.birthDate)}
        </Animated.Text>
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
  A1: { title: 'Patente A1', subtitle: 'Moto 125' },
  A2: { title: 'Patente A2', subtitle: 'Moto di media potenza' },
  A: { title: 'Patente A', subtitle: 'Moto senza limiti' },
};

export const TRANSMISSION_COPY: Record<Transmission, { title: string; subtitle: string }> = {
  manual: { title: 'Manuale', subtitle: 'Con la frizione' },
  automatic: { title: 'Automatico', subtitle: 'Senza frizione' },
};

export const licenseTitle = (category: LicenseCategory) => LICENSE_COPY[category]?.title ?? `Patente ${category}`;
/** Righe della patente nel percorso caldo (tavola 3): sigla grande e il mezzo in due parole. */
const WARM_LICENSE: Record<string, { code: string; label: string }> = {
  B: { code: 'B', label: 'Auto' },
  B1: { code: 'B1', label: 'Quadriciclo' },
  AMQ: { code: 'AM', label: 'Microcar' },
  AM: { code: 'AM', label: 'Ciclomotore' },
  A1: { code: 'A1', label: 'Fino a 125 cc' },
  A2: { code: 'A2', label: 'Media potenza' },
  A: { code: 'A', label: 'Tutte le moto' },
};

const artFor = (category: LicenseCategory | null) => (isMotoLicenseCategory(category) ? MOTO_ART : CAR_ART);

/** Spunta della riga scelta: entra ed esce in dissolvenza, il posto resta (niente salti). */
function Check({ on }: { on: boolean }) {
  return (
    <View style={s.check}>
      {on ? (
        <Animated.View entering={fadeIn} exiting={fadeOut}>
          <Ionicons name="checkmark" size={22} color={CLAY.ink} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** 8 · Che patente fai? Solo se l'autoscuola lascia scegliere (REG-424). */
export function SignupLicenseStep({ below }: { below?: React.ReactNode }) {
  const { draft, update, next } = useLicenseFlow();
  const warm = useFlowWarm();

  if (warm) {
    // Piano 008, tavola 3: righe tipografiche (sigla grande + mezzo), Auto e Moto separate, niente veicoli ripetuti.
    const group = (title: string, cats: LicenseCategory[], first?: boolean) => (
      <View key={title}>
        <Text style={[s.warmSection, first && s.warmSectionFirst]}>{title}</Text>
        <View style={[s.warmCard, CLAY_SHADOW.raise]}>
          {cats.map((category, i) => (
            <Pressable
              key={category}
              onPress={() => update({ licenseCategory: category })}
              style={({ pressed }) => [s.warmRow, pressed && s.pressedSoft]}
              accessibilityRole="radio"
              accessibilityState={{ selected: draft.licenseCategory === category }}
              testID={`license-${category}`}
            >
              {i > 0 ? <View style={s.warmRowLine} /> : null}
              <Text style={s.warmCode}>{WARM_LICENSE[category]?.code ?? category}</Text>
              <Text style={s.warmRowLabel}>{WARM_LICENSE[category]?.label ?? ''}</Text>
              <Check on={draft.licenseCategory === category} />
            </Pressable>
          ))}
        </View>
      </View>
    );
    // Ordine della tavola: B, B1, AM (microcar).
    const carOrder = Object.keys(WARM_LICENSE);
    const cars = STUDENT_LICENSE_CATEGORIES.filter((c) => !isMotoLicenseCategory(c)).sort(
      (a, b) => carOrder.indexOf(a) - carOrder.indexOf(b),
    );
    const motos = STUDENT_LICENSE_CATEGORIES.filter((c) => isMotoLicenseCategory(c));
    return (
      <FlowStep
        title="Che patente fai?"
        art="volante"
        warmTitle={'Che patente\nvuoi prendere?'}
        warmSubtitle={null}
        ctaDisabled={!draft.licenseCategory}
        onCta={() => draft.licenseCategory && next()}
        below={below}
        belowKey={below ? 'below' : ''}
      >
        <View style={s.warmBleed}>
          {cars.length ? group('Auto', cars, true) : null}
          {motos.length ? group('Moto', motos, !cars.length) : null}
        </View>
      </FlowStep>
    );
  }

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.volante} size={64} />}
      title="Che patente fai?"
      subtitle="Serve alla tua autoscuola per organizzare le guide."
      ctaDisabled={!draft.licenseCategory}
      onCta={() => draft.licenseCategory && next()}
      below={below}
      belowKey={below ? 'below' : ''}
    >
      <ClayList>
        {STUDENT_LICENSE_CATEGORIES.map((category) => (
          <ClayListRow
            key={category}
            leading={<Icon3D source={artFor(category)} size={40} width={48} />}
            title={licenseTitle(category)}
            subtitle={LICENSE_COPY[category]?.subtitle ?? ''}
            trailing={<Check on={draft.licenseCategory === category} />}
            chevron={false}
            onPress={() => update({ licenseCategory: category })}
            testID={`license-${category}`}
          />
        ))}
      </ClayList>
    </FlowStep>
  );
}

/** 9 · Cambio manuale o automatico? */
export function SignupTransmissionStep() {
  const { draft, update, next } = useLicenseFlow();
  const warm = useFlowWarm();
  // «Non lo so ancora» (piano 008): resta in bozza come scelta a sé; al server
  // non si manda il cambio e la registrazione mette «manuale» (`signupLicenseChoice`),
  // che l'autoscuola corregge.
  const { draft: full, update: updateFull } = useFlow<LicenseDraft & { transmissionUnsure?: boolean }>();
  const unsure = full.transmissionUnsure === true;

  if (warm) {
    const options: { key: Transmission | 'unsure'; title: string; subtitle: string }[] = [
      { key: 'manual', title: 'Manuale', subtitle: 'Con la frizione, guidi tutto' },
      { key: 'automatic', title: 'Automatico', subtitle: 'Senza frizione, si impara prima' },
      { key: 'unsure', title: 'Non lo so ancora', subtitle: "Ne parli con l'autoscuola" },
    ];
    const chosen = (key: Transmission | 'unsure') => (key === 'unsure' ? unsure : !unsure && draft.transmission === key);
    return (
      <FlowStep
        title="Cambio manuale o automatico?"
        art="leva"
        warmTitle={'Manuale\no automatico?'}
        warmSubtitle="Si può cambiare più avanti."
        ctaDisabled={!draft.transmission && !unsure}
        onCta={() => (draft.transmission || unsure) && next()}
      >
        <View style={s.warmChoices}>
          {options.map((o) => (
            <Pressable
              key={o.key}
              onPress={() =>
                o.key === 'unsure'
                  ? updateFull({ transmission: null, transmissionUnsure: true })
                  : updateFull({ transmission: o.key, transmissionUnsure: false })
              }
              style={({ pressed }) => [s.warmChoice, CLAY_SHADOW.raise, chosen(o.key) && s.warmChoiceOn, pressed && s.pressedSoft]}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen(o.key) }}
              testID={`transmission-${o.key}`}
            >
              <View style={s.warmChoiceText}>
                <Text style={s.warmChoiceTitle}>{o.title}</Text>
                <Text style={s.warmChoiceSub}>{o.subtitle}</Text>
              </View>
              <Check on={chosen(o.key)} />
            </Pressable>
          ))}
        </View>
      </FlowStep>
    );
  }

  return (
    <FlowStep
      hero={<Icon3D source={artFor(draft.licenseCategory)} size={64} width={78} />}
      title="Cambio manuale o automatico?"
      subtitle="Se non lo sai ancora, scegli manuale: la tua autoscuola può cambiarlo."
      ctaDisabled={!draft.transmission}
      onCta={() => draft.transmission && next()}
    >
      <ClayList>
        {TRANSMISSIONS.map((transmission) => (
          <ClayListRow
            key={transmission}
            title={TRANSMISSION_COPY[transmission].title}
            subtitle={TRANSMISSION_COPY[transmission].subtitle}
            trailing={<Check on={draft.transmission === transmission} />}
            chevron={false}
            onPress={() => update({ transmission })}
            testID={`transmission-${transmission}`}
          />
        ))}
      </ClayList>
    </FlowStep>
  );
}

/**
 * 10 · Quando puoi fare guida? La scelta guidata, un giorno alla volta
 * (`StudentAvailabilityPicker`, la settimana a riquadri). Fasce e regole arrivano con il codice di invito;
 * se l'allievo parte dalle guide il passo non si rimanda.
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
  const warm = useFlowWarm();

  if (warm) {
    // Piano 008, tavola 4: «Sempre», tre fasce coi giorni tondi, un solo «Continua» (vuoto = dopo).
    const empty = !hasAnyRange(days);
    return (
      <FlowStep
        title="Quando puoi fare guida?"
        art="agenda"
        warmTitle="Quando puoi guidare?"
        warmSubtitle={required ? 'Ti serve per prenotare le prime guide: scegli almeno un momento.' : null}
        cta="Continua"
        ctaDisabled={required && empty}
        onCta={() => (empty ? next({ days: null }) : next())}
        revealKey={preciseCount || undefined}
      >
        <WarmAvailabilityPicker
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

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.orologio} size={64} />}
      title="Quando puoi fare guida?"
      art="agenda"
      warmTitle="Quando puoi guidare?"
      warmSubtitle={null}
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
          <ClayButton
            title="Configura in seguito"
            variant="secondary"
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
 * nasce l'account; ogni riga porta a correggere il suo passo e da lì si torna
 * dritti qui. Poi «Eccoti» e la sessione si apre.
 */
export function SignupConfirmStep() {
  const router = useRouter();
  const { applyAuthPayload } = useSession();
  const { draft, edit, goTo, has, runMoment, clearMoment, steps } = useSignup();
  const { school } = useSignupSchool();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const warm = useFlowWarm();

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
        ? { licenseCategory: draft.licenseCategory!, ...(draft.transmission ? { transmission: draft.transmission } : {}) }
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
    await runMoment({
      title: `Eccoti, ${draft.firstName.trim()}`,
      subtitle: continues ? undefined : school?.company.name ? `${school.company.name} ti aspetta.` : 'Si parte.',
      advance: false,
      hold: true,
      minMs: continues ? 700 : 1400,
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

  if (warm) {
    const fullName = `${draft.firstName.trim()} ${draft.lastName.trim()}`;
    const companyName = school?.company.name ?? 'La tua autoscuola';
    const rows: { key: string; label: string; value: string; onPress: () => void }[] = [
      ...(withLicense
        ? [{
            key: 'license',
            label: 'Patente',
            value: `${WARM_LICENSE[draft.licenseCategory!]?.code ?? draft.licenseCategory} · ${draft.transmission ? TRANSMISSION_COPY[draft.transmission].title.toLowerCase() : 'cambio da decidere'}`,
            onPress: () => edit('license'),
          }]
        : []),
      { key: 'birth', label: 'Nascita', value: draft.birthDate ? formatBirthDate(draft.birthDate) : '', onPress: () => edit('birth') },
      { key: 'email', label: 'Email', value: draft.email.trim(), onPress: () => edit('email') },
      { key: 'phone', label: 'Cellulare', value: formatPhone(phoneSubmitValue(draft.phone)), onPress: () => edit('phone') },
      ...(has('availability')
        ? [{
            key: 'week',
            label: 'Libera',
            value: hasDays ? bandSummaryText(days, school?.availability?.bands ?? DEFAULT_BANDS) ?? '' : 'Da scegliere',
            onPress: () => edit('availability'),
          }]
        : []),
    ];
    return (
      <FlowStep
        title="Tutto giusto?"
        art="timbro"
        warmSubtitle={null}
        cta="Crea il mio account"
        loading={loading}
        onCta={submit}
        error={error}
      >
        <View style={[s.sumCard, CLAY_SHADOW.raise]}>
          <Pressable
            onPress={loading ? undefined : () => edit('name')}
            style={({ pressed }) => [s.sumHead, pressed && s.pressedSoft]}
            accessibilityRole="button"
            testID="signup-confirm-name"
          >
            <View style={s.sumAvatar}>
              <Text style={s.sumInitials}>{initialsOf(fullName)}</Text>
            </View>
            <View style={s.sumHeadText}>
              <Text style={s.sumName} numberOfLines={1}>
                {fullName}
              </Text>
              <Pressable onPress={loading ? undefined : () => goTo('code')} hitSlop={6} testID="signup-confirm-school">
                <SchoolMark logoUrl={school?.company.logoUrl} name={companyName} />
              </Pressable>
            </View>
          </Pressable>
          {rows.map((r) => (
            <Pressable
              key={r.key}
              onPress={loading ? undefined : r.onPress}
              style={({ pressed }) => [s.sumRow, pressed && s.pressedSoft]}
              accessibilityRole="button"
              testID={`signup-confirm-${r.key}`}
            >
              <Text style={s.sumLabel}>{r.label}</Text>
              <Text style={s.sumValue} numberOfLines={1}>
                {r.value}
              </Text>
              <RowChevron />
            </Pressable>
          ))}
        </View>
      </FlowStep>
    );
  }

  return (
    <FlowStep
      hero={<Icon3D source={VITA_ART.cartellina} size={64} />}
      title="Tutto giusto?"
      subtitle="Controlla i tuoi dati. Potrai cambiarli anche dopo, dal profilo."
      cta="Crea account"
      loading={loading}
      onCta={submit}
      error={error}
    >
      <ClayList>
        <ClayListRow
          title={school?.company.name ?? draft.code}
          subtitle={school?.instructorName ? `Autoscuola · con ${school.instructorName}` : 'Autoscuola'}
          // Cambiare codice può cambiare i passi: da lì si ripercorre tutto.
          onPress={loading ? undefined : () => goTo('code')}
          testID="signup-confirm-school"
        />
        <ClayListRow
          title={`${draft.firstName.trim()} ${draft.lastName.trim()}`}
          subtitle="Nome e cognome"
          onPress={loading ? undefined : () => edit('name')}
          testID="signup-confirm-name"
        />
        <ClayListRow
          title={draft.email.trim()}
          subtitle="Email"
          onPress={loading ? undefined : () => edit('email')}
          testID="signup-confirm-email"
        />
        <ClayListRow
          title={formatPhone(phoneSubmitValue(draft.phone))}
          subtitle="Cellulare"
          onPress={loading ? undefined : () => edit('phone')}
          testID="signup-confirm-phone"
        />
        <ClayListRow
          title={draft.birthDate ? formatBirthDate(draft.birthDate) : ''}
          subtitle="Data di nascita"
          onPress={loading ? undefined : () => edit('birth')}
          testID="signup-confirm-birth"
        />
        {withLicense ? (
          <ClayListRow
            title={`${licenseTitle(draft.licenseCategory!)} · ${draft.transmission ? TRANSMISSION_COPY[draft.transmission].title.toLowerCase() : 'cambio da decidere'}`}
            subtitle="Patente e cambio"
            onPress={loading ? undefined : () => edit('license')}
            testID="signup-confirm-license"
          />
        ) : null}
      </ClayList>
      {/* La settimana come immagine: si capisce al volo, un tocco riporta al passo. */}
      {has('availability') ? (
        <Pressable
          onPress={loading ? undefined : () => edit('availability')}
          style={({ pressed }) => pressed && s.pressedSoft}
          accessibilityRole="button"
          accessibilityLabel="La tua settimana, cambia"
          testID="signup-confirm-week"
        >
          <StudentWeekCard
            days={days}
            bands={school?.availability?.bands ?? DEFAULT_BANDS}
            rules={school?.availability?.rules ?? DEFAULT_RULES}
            title="Quando puoi fare guida"
          />
          <Text style={s.weekHint}>{hasDays ? 'Tocca la settimana per cambiarla' : 'Da configurare: tocca per scegliere'}</Text>
        </Pressable>
      ) : null}
    </FlowStep>
  );
}

const s = StyleSheet.create({
  below: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12 },
  pressed: { opacity: 0.5 },
  pressedSoft: { opacity: 0.7 },
  belowText: { fontSize: 15, lineHeight: 20, color: CLAY.ink3 },
  belowAction: { fontWeight: '600', color: CLAY.ink },
  nameRow: { flexDirection: 'row', gap: 12 },
  nameField: { flex: 1 },
  note: { fontSize: 13.5, lineHeight: 19, color: CLAY.ink3, paddingHorizontal: 2 },
  // Campo dell'utente per il portachiavi: c'è, ma non si vede e non si tocca.
  username: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0 },
  reveal: { position: 'absolute', right: 16, top: 38, height: 34, justifyContent: 'center' },
  revealText: { fontSize: 14, fontWeight: '600', color: CLAY.ink },
  wheel: { alignItems: 'center', marginHorizontal: -8 },
  birthValue: { fontSize: 15, fontWeight: '500', color: CLAY.ink, textAlign: 'center' },
  dateField: { height: 50, borderRadius: 16, backgroundColor: '#FFFFFF', paddingHorizontal: 16, justifyContent: 'center' },
  dateValue: { fontSize: 16, fontWeight: '500', color: CLAY.ink },
  datePlaceholder: { fontSize: 16, color: CLAY.ink4 },
  check: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  // Percorso caldo (piano 008): email e password scritte grandi ma un filo meno del nome, stanno su una riga.
  warmSmall: { fontSize: 24, lineHeight: 30 },
  warmPassword: { paddingRight: 84 },
  warmBirth: { gap: 6 },
  warmDate: { fontSize: 38, lineHeight: 44, fontWeight: '600', letterSpacing: -0.8, color: CLAY.ink },
  warmDateEmpty: { color: '#C7C7CC' },
  warmWish: { fontSize: 17, lineHeight: 22, color: CLAY.ink3 },
  warmConfetti: { position: 'absolute', left: -24, right: -24, top: -150, height: 260 },
  // Le card della tavola 3 stanno a 16 pt dal bordo, i titoli di sezione a 24.
  warmBleed: { marginHorizontal: -8, marginTop: -4 },
  warmSection: { fontSize: 20, lineHeight: 24, fontWeight: '600', color: CLAY.ink, paddingHorizontal: 8, marginTop: 20, marginBottom: 10 },
  warmSectionFirst: { marginTop: 0, marginBottom: 12 },
  warmCard: { borderRadius: 26, backgroundColor: '#FFFFFF' },
  warmRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 20 },
  // Separatore rientrato di 20 ai due lati, come nella tavola.
  warmRowLine: { position: 'absolute', top: 0, left: 20, right: 20, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(17,17,17,0.1)' },
  warmCode: { width: 46, fontSize: 20, fontWeight: '600', color: CLAY.ink },
  warmRowLabel: { flex: 1, fontSize: 17, color: CLAY.ink },
  warmChoices: { gap: 12, marginHorizontal: -4, marginTop: -2 },
  warmChoice: { borderRadius: 26, backgroundColor: '#FFFFFF', padding: 20, flexDirection: 'row', alignItems: 'center' },
  warmChoiceOn: { borderWidth: 2, borderColor: CLAY.ink, padding: 18 },
  warmChoiceText: { flex: 1 },
  warmChoiceTitle: { fontSize: 22, lineHeight: 27, fontWeight: '600', color: CLAY.ink },
  warmChoiceSub: { fontSize: 16, lineHeight: 21, color: CLAY.ink3, marginTop: 4 },
  revealWarm: { position: 'absolute', right: 0, top: 0, height: 30, justifyContent: 'center' },
  // Tavola 5: una card sola, testa con iniziali, nome e logo; righe etichetta 96 pt + valore.
  sumCard: { borderRadius: 26, backgroundColor: '#FFFFFF', marginHorizontal: -8 },
  sumHead: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 18 },
  sumAvatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#EDEDED', alignItems: 'center', justifyContent: 'center', ...CLAY_SHADOW.raiseSm },
  sumInitials: { fontSize: 22, fontWeight: '600', color: CLAY.ink },
  sumHeadText: { flex: 1, gap: 4 },
  sumName: { fontSize: 24, lineHeight: 29, fontWeight: '600', letterSpacing: -0.3, color: CLAY.ink },
  sumRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(17,17,17,0.08)' },
  sumLabel: { width: 96, fontSize: 16, color: CLAY.ink3 },
  sumValue: { flex: 1, fontSize: 17, color: CLAY.ink, marginRight: 0 },
  weekHint: { fontSize: 13.5, color: CLAY.ink4, marginTop: 10, textAlign: 'center' },
});
