import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Button, FormSheet, Radio, TextField } from '../../../src/components/v2';
import { useCloseSheet } from '../../../src/components/SheetScaffold';
import { useSession } from '../../../src/context/SessionContext';
import { regloApi } from '../../../src/services/regloApi';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { MaintenanceScope } from '../../../src/types/regloApi';

const SCOPES: Array<{ value: MaintenanceScope; title: string; subtitle: string }> = [
  {
    value: 'OWNER_ONLY',
    title: 'Solo te',
    subtitle: "Web e app del titolare. Istruttori e allievi continuano a usare l'app.",
  },
  {
    value: 'EVERYONE',
    title: 'Tutti',
    subtitle: 'Anche istruttori e allievi. Si fermano promemoria, WhatsApp e segreteria.',
  },
];

const normalize = (value: string) =>
  value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('it-IT');

/**
 * REG-773 — «Metti in manutenzione» (titolare). Form sheet di conferma:
 * ambito + nome dell'autoscuola scritto, perché il titolare non può annullare
 * (lo sblocco lo fa solo il backoffice). Vedi docs/features/maintenance-mode.md.
 * v2 (12/12/2026): titolo a sinistra e avvertenza in grigio, le due scelte
 * col cerchio di Airbnb, il campo di conferma v2; il bottone rosso bordato
 * (azione che non si annulla, §2.6) compare solo col nome scritto giusto.
 */
export default function MaintenanceSheet() {
  const [closing, close] = useCloseSheet();
  const { companies, activeCompanyId, refreshMe } = useSession();
  const companyName = companies.find((item) => item.id === activeCompanyId)?.name ?? '';
  const [scope, setScope] = useState<MaintenanceScope>('OWNER_ONLY');
  const [typed, setTyped] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmed = normalize(companyName).length > 0 && normalize(typed) === normalize(companyName);
  // Chiusura con `useCloseSheet` (regola di FormSheet): dopo la conferma il
  // foglio si chiude senza la domanda «Vuoi uscire senza salvare?».
  const dirty = !closing && (typed.length > 0 || scope !== 'OWNER_ONLY');

  const handleConfirm = async () => {
    if (!confirmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      await regloApi.activateMaintenance({ scope, confirmName: typed });
      // Prima si chiude il foglio, poi la sessione passa alla schermata di
      // manutenzione (che smonta tutta l'app, foglio compreso).
      close();
      setTimeout(() => {
        refreshMe().catch(() => undefined);
      }, 350);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Non è stato possibile attivare la manutenzione.');
      setSaving(false);
    }
  };

  return (
    <FormSheet
      busy={saving}
      dirty={dirty}
      testID="maintenance-sheet"
      cta={
        confirmed || saving ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button label="Metti in manutenzione" variant="danger" onPress={handleConfirm} busy={saving} testID="maintenance-confirm" />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">Metti in manutenzione</Text>
      <Text style={s.lead}>
        L&apos;account si blocca subito. Nessun dato viene cancellato, ma{' '}
        <Text style={s.strong}>non potrai riattivarlo tu</Text>: lo sblocco lo fa solo Reglo.
      </Text>
      <Text style={s.section}>Chi blocchi</Text>
      {SCOPES.map((option) => {
        const on = scope === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => setScope(option.value)}
            style={({ pressed }) => [s.row, pressed && s.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            testID={`maintenance-scope-${option.value}`}
          >
            <View style={s.texts}>
              <Text style={s.label}>{option.title}</Text>
              <Text style={s.desc}>{option.subtitle}</Text>
            </View>
            <Radio on={on} />
          </Pressable>
        );
      })}
      <Text style={s.section}>Conferma</Text>
      <TextField
        label={`Scrivi «${companyName}»`}
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setError(null);
        }}
        autoCapitalize="words"
        autoCorrect={false}
        error={!!error}
        testID="maintenance-confirm-name"
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(8), lineHeight: 24 },
  strong: { ...V2_TYPE.callout, fontFamily: V2_TYPE.rowTitle.fontFamily, color: V2.ink },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(16) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.rowTitle },
  desc: { ...V2_TYPE.rowDetail, marginTop: 4 },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(8) },
});
