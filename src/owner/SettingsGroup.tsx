import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GrowIn, ListRow } from '../components/v2';

/**
 * Interruttore nei fogli del titolare: la stessa riga delle pagine (`ListRow`
 * con `toggle`, testo 16/400), non `ToggleRow` (titolo 600, pensato per i filtri).
 */
export function SheetToggle({
  title,
  subtitle,
  value,
  onChange,
  testID,
}: {
  title: string;
  subtitle?: string | null;
  value: boolean;
  onChange: (v: boolean) => void;
  testID?: string;
}) {
  return <ListRow label={title} subtitle={subtitle ?? undefined} subtitleLines={3} toggle={{ value, onChange }} testID={testID} />;
}
import { PageGutterCtx } from '../components/v2/List';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../theme/v2';

export type SettingsItem = {
  key: string;
  /** Righe che dipendono da un interruttore sopra: entrano e escono crescendo (250 ms), mai di botto. */
  show?: boolean;
  node: React.ReactNode;
};

/**
 * Sezione di impostazioni (Impostazioni di Airbnb, §2.1): titolo 18/600, righe
 * col filo `#EBEBEB`. A differenza di `ListSection` le righe condizionali
 * restano montate dentro `GrowIn`, così compaiono e spariscono crescendo e il
 * filo sopra di loro va e viene con loro (niente filo orfano, niente scatti).
 */
export function SettingsGroup({ title, first, items }: { title?: string; first?: boolean; items: SettingsItem[] }) {
  const padded = React.useContext(PageGutterCtx);
  const firstShown = items.findIndex((it) => it.show !== false);
  return (
    <View style={[s.section, first && (title ? s.firstTitled : s.first), padded && s.flush]}>
      {title ? (
        <Text style={s.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {items.map((it, i) => {
        const line = i > 0 && i !== firstShown;
        const body = (
          <View>
            {line ? <View style={s.line} /> : null}
            {it.node}
          </View>
        );
        if (it.show === undefined) return <React.Fragment key={it.key}>{body}</React.Fragment>;
        return (
          <GrowIn key={it.key} show={it.show}>
            {body}
          </GrowIn>
        );
      })}
    </View>
  );
}

/** Riga di spiegazione sotto una sezione (14 grigia), solo dove serve davvero. */
export function SettingsNote({ children }: { children: React.ReactNode }) {
  const padded = React.useContext(PageGutterCtx);
  return <Text style={[s.note, !padded && s.noteGutter]}>{children}</Text>;
}

const s = StyleSheet.create({
  section: { paddingHorizontal: V2_GUTTER, marginTop: ab(40) },
  first: { marginTop: ab(8) },
  // Prima sezione con titolo: stesso respiro di `ListSection` (24 dal titolo grande).
  firstTitled: { marginTop: ab(24) },
  flush: { paddingHorizontal: 0 },
  title: { ...V2_TYPE.sectionTitle, marginBottom: 4 },
  line: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line },
  note: { ...V2_TYPE.meta, marginTop: ab(12) },
  noteGutter: { paddingHorizontal: V2_GUTTER },
});
