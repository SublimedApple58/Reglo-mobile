import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, FieldGroup, FormSheet, GrowIn, ListRow, ListSection, PasswordReveal, Segmented, TextField } from '../../components/v2';
import { useCloseSheet } from '../../components/SheetScaffold';
import { SheetToggle } from '../../owner/SettingsGroup';
import { PHASE_LABEL } from '../../owner/OwnerStudentSection';
import { errorText } from '../../owner/schoolSettings';
import { isEmail } from '../../owner/credentials';
import { useStudentsBootstrap } from '../../hooks/queries/useOwnerStudents';
import { useStackBase } from '../../hooks/useStackBase';
import { regloApi } from '../../services/regloApi';
import { optionsPickerStore } from '../../stores/optionsPickerStore';
import { LICENSE_CATEGORY_LABELS, STUDENT_LICENSE_CATEGORIES } from '../../utils/license';
import type { LicenseCategory } from '../../types/regloApi';
import { V2_TYPE, ab } from '../../theme/v2';

type Phase = 'AWAITING' | 'TEORIA' | 'PRATICA';

/**
 * «Nuovo allievo» (titolare, piano titolare/001 fase 3) — lo stesso foglio del web (`students-v2/sheets.tsx`):
 * nome e cognome; accede col telefono («Primo accesso», avvisi WhatsApp col suo consenso) o con email e password;
 * patente e cambio (predefiniti dell'autoscuola); da quale fase parte (solo con la teoria accesa: senza licenze quiz
 * libere parte «In attesa», come chi si registra dall'app); istruttore (solo istruttori in modalità autonoma).
 * «Aggiungi» compare a campi validi. `POST /api/autoscuole/company-users` → `createCompanyUser`.
 */
export function StudentAddSheet() {
  const router = useRouter();
  const stack = useStackBase('notes');
  const qc = useQueryClient();
  const boot = useStudentsBootstrap();
  const quiz = boot.data?.quiz ?? null;
  const theory = !!quiz?.phasesEnabled.includes('TEORIA');
  const autonomous = useMemo(() => (boot.data?.instructors ?? []).filter((i) => i.autonomousMode), [boot.data?.instructors]);
  const startPhase: Phase = !theory || !quiz ? 'PRATICA' : quiz.signupStartPhase === 'TEORIA' && quiz.available <= 0 ? 'AWAITING' : quiz.signupStartPhase;

  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [login, setLogin] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  // Patente, cambio e fase: finché il titolare non li tocca seguono i predefiniti dell'autoscuola (arrivano col bootstrap).
  const [license, setLicense] = useState<string | null>(null);
  const [transmission, setTransmission] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [instructorId, setInstructorId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const lic = license ?? boot.data?.settings?.defaultLicense ?? 'B';
  const trans = transmission ?? boot.data?.settings?.defaultTransmission ?? 'manual';
  const ph = phase ?? startPhase;
  const phoneDigits = phone.replace(/\D/g, '').length;
  const typed = !!(first.trim() || last.trim() || phone.trim() || email.trim() || password);
  const valid =
    first.trim() !== '' &&
    last.trim() !== '' &&
    (login === 'phone' ? phoneDigits >= 9 : isEmail(email) && password.length >= 6);

  const pick = (title: string, options: Array<{ value: string; label: string; subtitle?: string }>, selected: string, onPick: (v: string) => void) => {
    optionsPickerStore.set({
      title,
      options,
      selected: [selected],
      multi: false,
      look: 'v2',
      onConfirm: (values) => {
        if (values[0] !== undefined && values[0] !== selected) onPick(values[0]);
      },
    });
    router.push(`/(tabs)/${stack}/select-options` as never);
  };

  const onSave = async () => {
    setBusy(true);
    try {
      await regloApi.createCompanyUser({
        role: 'STUDENT',
        name: `${first.trim()} ${last.trim()}`,
        ...(login === 'phone'
          ? { phone: phone.trim(), loginWithPhone: true, whatsappConsent: consent }
          : { email: email.trim().toLowerCase(), password }),
        licenseCategory: lic,
        transmission: trans,
        ...(theory ? { studentPhase: ph } : {}),
        assignedInstructorId: instructorId,
      });
      void qc.invalidateQueries({ queryKey: ['students-tab'] });
      void qc.invalidateQueries({ queryKey: ['students-bootstrap'] });
      close();
      setTimeout(() => {
        Alert.alert(
          'Allievo aggiunto',
          login === 'phone'
            ? `${first.trim()} entra nell'app da «Primo accesso» con il numero ${phone.trim()}.`
            : `${first.trim()} entra nell'app con la sua email. Comunicagli tu la password.`,
        );
      }, 450);
    } catch (err) {
      Alert.alert('Allievo non aggiunto', errorText(err, 'Non è stato possibile aggiungerlo. Riprova.'));
    } finally {
      setBusy(false);
    }
  };

  const instructorName = instructorId ? autonomous.find((i) => i.id === instructorId)?.name ?? 'Assegnato' : 'Nessuno';

  return (
    <FormSheet
      testID="student-add"
      busy={busy}
      dirty={typed && !closing}
      cta={
        valid || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Aggiungi allievo" onPress={() => void onSave()} busy={busy} testID="student-add-save" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Nuovo allievo</Text>
      <FieldGroup style={s.first}>
        <TextField position="top" label="Nome" value={first} onChangeText={setFirst} autoCapitalize="words" textContentType="givenName" testID="student-add-first" />
        <TextField position="bottom" label="Cognome" value={last} onChangeText={setLast} autoCapitalize="words" textContentType="familyName" testID="student-add-last" />
      </FieldGroup>

      <Text style={s.section}>Accede con</Text>
      <Segmented
        options={[
          { value: 'phone', label: 'Telefono' },
          { value: 'email', label: 'Email' },
        ]}
        value={login}
        onChange={(v) => setLogin(v as 'phone' | 'email')}
      />
      <GrowIn show={login === 'phone'}>
        <View style={s.block}>
          <TextField
            label="Numero di cellulare"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            placeholder="+39 333 123 4567"
            testID="student-add-phone"
          />
          <Text style={s.hint}>Entra dall'app con «Primo accesso» e questo numero.</Text>
          <SheetToggle
            title="Avvisi delle guide su WhatsApp"
            subtitle="L'allievo è d'accordo. Può smettere rispondendo STOP."
            value={consent}
            onChange={setConsent}
          />
        </View>
      </GrowIn>
      <GrowIn show={login === 'email'}>
        <FieldGroup style={s.block}>
          <TextField
            position="top"
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            testID="student-add-email"
          />
          <TextField
            position="bottom"
            label="Password, almeno 6 caratteri"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            trailing={<PasswordReveal visible={visible} onToggle={() => setVisible((v) => !v)} />}
            testID="student-add-password"
          />
        </FieldGroup>
      </GrowIn>

      <Text style={s.section}>Patente</Text>
      <ListSection flush detail first>
        <ListRow
          label="Categoria"
          value={LICENSE_CATEGORY_LABELS[lic as LicenseCategory] ?? lic}
          chevron
          onPress={() =>
            pick(
              'Patente',
              STUDENT_LICENSE_CATEGORIES.map((c) => ({ value: c, label: LICENSE_CATEGORY_LABELS[c] })),
              lic,
              setLicense,
            )
          }
          testID="student-add-license"
        />
      </ListSection>
      <View style={s.block}>
        <Segmented
          options={[
            { value: 'manual', label: 'Manuale' },
            { value: 'automatic', label: 'Automatico' },
          ]}
          value={trans}
          onChange={setTransmission}
        />
      </View>

      {theory || autonomous.length ? (
        <ListSection flush detail title="Percorso">
          {theory ? (
            <ListRow
              label="Parte da"
              value={PHASE_LABEL[ph]}
              chevron
              onPress={() =>
                pick(
                  'Parte da',
                  (['AWAITING', 'TEORIA', 'PRATICA'] as Phase[]).map((p) => ({
                    value: p,
                    label: PHASE_LABEL[p],
                    subtitle: p === 'TEORIA' && quiz && quiz.available <= 0 ? 'Nessuna licenza quiz libera' : undefined,
                  })),
                  ph,
                  (v) => setPhase(v as Phase),
                )
              }
              testID="student-add-phase"
            />
          ) : null}
          {autonomous.length ? (
            <ListRow
              label="Istruttore"
              value={instructorName}
              chevron
              onPress={() =>
                pick(
                  'Istruttore',
                  [{ value: '', label: 'Nessuno', subtitle: 'Prenota con tutti gli istruttori' }, ...autonomous.map((i) => ({ value: i.id, label: i.name }))],
                  instructorId ?? '',
                  (v) => setInstructorId(v || null),
                )
              }
              testID="student-add-instructor"
            />
          ) : null}
        </ListSection>
      ) : null}
      <View style={s.bottom} />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  first: { marginTop: ab(20) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(24), marginBottom: ab(10) },
  block: { marginTop: ab(12) },
  hint: { ...V2_TYPE.meta, marginTop: ab(8) },
  bottom: { height: ab(8) },
});
