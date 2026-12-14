import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Radio, TextLink } from '../../components/v2';
import { StudentWeekGrid } from '../../components/studentAvailability/StudentWeekGrid';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import type { StudentAvailabilityBand, StudentRangeRules, StudentRangesByDay } from '../../types/regloApi';
import { bandSummaryText } from '../../utils/studentGrid';

/**
 * Pezzi v2 dei passi di registrazione, Primo accesso e onboarding (piano 004
 * fase 7). Copiati da Airbnb: il riepilogo è la pagina «Informazioni
 * personali» (etichetta, valore grigio sotto, «Modifica» sottolineato a
 * destra, filo fra le righe); la scelta è la riga col cerchio di Airbnb.
 */

/** Link sotto la CTA del guscio: «È il tuo account? Accedi», «Configura in seguito». */
export function BelowLink({ text, action, onPress, testID, disabled }: { text?: string; action: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  return <TextLink text={text} action={action} onPress={onPress} disabled={disabled} testID={testID} />;
}

/** Elenco del riepilogo: le righe hanno il filo fra loro, non sopra la prima. */
export function SummaryList({ children }: { children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={s.list}>
      {rows.map((row, i) => (
        <View key={i} style={i > 0 ? s.divided : null}>
          {row}
        </View>
      ))}
    </View>
  );
}

/**
 * Riga del riepilogo: «Nome legale / Tiziano Rossi / Modifica». Senza
 * `onPress` è in sola lettura (niente «Modifica»). Tutta la riga si tocca.
 */
export function SummaryRow({
  label,
  value,
  empty,
  onPress,
  action = 'Modifica',
  children,
  testID,
}: {
  label: string;
  value?: string | null;
  /** Valore da scegliere: grigio chiaro («Da scegliere»). */
  empty?: boolean;
  onPress?: () => void;
  action?: string;
  /** Sotto il valore (la settimana in piccolo). */
  children?: React.ReactNode;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value ?? ''}${onPress ? `. ${action}` : ''}`}
      testID={testID}
    >
      <View style={s.head}>
        <View style={s.texts}>
          <Text style={s.label}>{label}</Text>
          {value ? (
            <Text style={[s.value, empty && s.valueEmpty]} numberOfLines={2}>
              {value}
            </Text>
          ) : null}
        </View>
        {onPress ? <Text style={s.action}>{action}</Text> : null}
      </View>
      {children ? <View style={s.extra}>{children}</View> : null}
    </Pressable>
  );
}

/** La settimana nel riepilogo: riga «Quando puoi fare guida» con la griglia in piccolo sotto. */
export function WeekSummaryRow({
  days,
  bands,
  rules,
  onPress,
  testID,
}: {
  days: StudentRangesByDay;
  bands: StudentAvailabilityBand[];
  rules?: StudentRangeRules;
  onPress?: () => void;
  testID?: string;
}) {
  const summary = bandSummaryText(days, bands);
  return (
    <SummaryRow label="Quando puoi fare guida" value={summary ?? 'Da scegliere'} empty={!summary} onPress={onPress} testID={testID}>
      {summary ? <StudentWeekGrid days={days} bands={bands} rules={rules} compact /> : null}
    </SummaryRow>
  );
}

/** Titolo di un gruppo di scelte («Auto», «Moto»). */
export function ChoiceSection({ title, first }: { title: string; first?: boolean }) {
  return <Text style={[s.section, first && s.sectionFirst]}>{title}</Text>;
}

/** Riga di scelta singola di Airbnb: voce 16, dettaglio 14 grigio, cerchio a destra; filo fra le righe. */
export function RadioRow({
  title,
  subtitle,
  selected,
  onPress,
  divider,
  testID,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  /** Filo sopra (dalla seconda riga in giù). */
  divider?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.radioRow, divider && s.divided, pressed && s.pressed]}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      testID={testID}
    >
      <View style={s.texts}>
        <Text style={s.radioTitle}>{title}</Text>
        {subtitle ? <Text style={s.radioSub}>{subtitle}</Text> : null}
      </View>
      <Radio on={selected} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  list: { marginTop: -ab(8) },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V2.lineStrong },
  row: { paddingVertical: ab(20) },
  pressed: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: ab(16) },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  value: { ...V2_TYPE.meta, marginTop: ab(2) },
  valueEmpty: { color: V2.ink3 },
  action: { ...V2_TYPE.buttonSmall, textDecorationLine: 'underline', paddingTop: ab(3) },
  extra: { marginTop: ab(16) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(28), marginBottom: ab(4) },
  sectionFirst: { marginTop: 0 },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(72), paddingVertical: ab(14) },
  radioTitle: { ...V2_TYPE.body },
  radioSub: { ...V2_TYPE.meta, marginTop: ab(2) },
});
