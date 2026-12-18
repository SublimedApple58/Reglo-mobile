import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { Radio } from './Radio';
import { SkPickRow, SkPickRows } from './Skeleton';
import { Cascade, CascadeItem } from './reveal';

/**
 * v2 (13/12/2026) — una riga di scelta dentro un foglio, come le scelte dei
 * filtri di Airbnb e come `OptionsPickerSheetV2`: a sinistra (facoltativo) il
 * volto o la miniatura, il nome 16 e sotto il grigio, a destra il cerchio di
 * scelta. Alta almeno 64, toccabile per intero. `trailing` sostituisce il
 * cerchio (es. l'orario nello «Scambia»).
 */
export function PickRow({
  label,
  sub,
  subParts,
  person,
  leading,
  on,
  trailing,
  onPress,
  testID,
}: {
  label: string;
  sub?: string | null;
  /**
   * Riga grigia a pezzi uniti da « · », in nero (regolare) quelli da fare
   * (roster delle guide di gruppo: «Presente · Pagellino da compilare»). Una
   * riga sola, coi puntini. Vince su `sub`.
   */
  subParts?: ReadonlyArray<{ text: string; todo?: boolean }> | null;
  /** Lista di persone (design-system §2.1): riga alta 76 invece di 64. */
  person?: boolean;
  leading?: React.ReactNode;
  on?: boolean;
  trailing?: React.ReactNode;
  onPress: () => void;
  testID?: string;
}) {
  const parts = subParts?.length ? subParts : null;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, person && s.person, pressed && s.pressed]}
      accessibilityRole={trailing ? 'button' : 'radio'}
      accessibilityState={trailing ? undefined : { selected: !!on }}
      accessibilityLabel={label}
      testID={testID}
    >
      {leading}
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={2}>{label}</Text>
        {parts ? (
          <Text style={s.sub} numberOfLines={1}>
            {parts.map((part, i) => (
              <Text key={i} style={part.todo ? s.todo : undefined}>
                {i > 0 ? ' · ' : ''}
                {part.text}
              </Text>
            ))}
          </Text>
        ) : sub ? (
          <Text style={s.sub} numberOfLines={2}>{sub}</Text>
        ) : null}
      </View>
      {trailing ?? <Radio on={!!on} />}
    </Pressable>
  );
}

/**
 * Lista di scelta di un foglio col sistema unico dello skeleton (piano 013, design-system §4.3): finché
 * `loading` tre righe `SkPickRow` al posto della lista, poi le righe vere entrano a cascata e ogni `PickRow`
 * ha sotto i suoi ossi alle stesse quote, che sfumano in 200 ms. Gli altri figli (titoli di gruppo, avvisi)
 * entrano a cascata senza ossi. Il `contentKey` del foglio NON deve cambiare fra caricamento e lista
 * (rimonterebbe tutto): solo per il vuoto o l'errore.
 */
export function PickList({ loading, leading, n = 3, children }: { loading: boolean; leading?: boolean; n?: number; children?: React.ReactNode }) {
  let row = 0;
  return (
    <Cascade pending={loading}>
      {loading ? (
        <CascadeItem index={0} bones={<SkPickRows n={n} leading={leading} />} />
      ) : (
        React.Children.toArray(children).map((c, i) => {
          const isRow = React.isValidElement(c) && c.type === PickRow;
          const bones = isRow ? <SkPickRow i={row++} leading={leading} sub={!!(c.props as { sub?: string | null }).sub} /> : undefined;
          return (
            <CascadeItem key={React.isValidElement(c) && c.key != null ? c.key : i} index={i} bones={bones}>
              {c}
            </CascadeItem>
          );
        })
      )}
    </Cascade>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64), paddingVertical: ab(12) },
  person: { minHeight: ab(76), paddingVertical: ab(14) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  todo: { color: V2.ink },
});
