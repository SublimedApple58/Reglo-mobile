import React, { forwardRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type TextInput, type TextInputProps, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Bone, SkeletonPulse, TextField } from '../../components/v2';
import { FieldChrome, type FieldPosition } from '../../components/v2/TextField';
import { V2, V2_SHADOW, V2_TYPE, ab } from '../../theme/v2';

/**
 * Pezzi dei passi del fascicolo in v2 (piano 009, anteprime fascicolo 03–09):
 * l'illustrazione piatta di cosa inquadrare, le facce del documento, la foto
 * vera appoggiata sul tavolo, le righe «etichetta · valore» e i campi.
 * Niente ombre clay, niente tratteggio: grigio `#F7F7F7`, raggio 12.
 */

/** Grigio piatto delle illustrazioni e dei riquadri da riempire (anteprime 03, 05, 09). */
const SOFT = '#F7F7F7';
/** Le righe disegnate dentro l'illustrazione. */
const DRAWN = '#E6E6E6';

/**
 * Anteprime 03 e 09 — l'illustrazione piatta di cosa inquadrare: riquadro
 * grigio alto 190, raggio 12, quattro righe e un riquadretto disegnati, la
 * frase al centro (14 grigia). `card` = la tessera, `sheet` = la ricevuta del
 * certificato (stesso disegno, «La ricevuta, qui dentro»).
 */
export function DashedFrame({ variant, label }: { variant: 'card' | 'sheet'; label?: string }) {
  const text = label ?? (variant === 'sheet' ? 'La ricevuta, qui dentro' : undefined);
  return (
    <View style={s.illu} accessibilityElementsHidden>
      <View style={[s.drawn, { left: 24, top: 28, width: 110 }]} />
      <View style={[s.drawn, { left: 24, top: 48, width: 70 }]} />
      <View style={[s.drawn, { left: 24, top: 132, width: 190 }]} />
      <View style={[s.drawn, { left: 24, top: 152, width: 120 }]} />
      <View style={s.chip} />
      {text ? <Text style={s.illuLabel}>{text}</Text> : null}
    </View>
  );
}

/** La tessera mentre si legge: la stessa illustrazione in piccolo (190 × 120). */
export function CardThumb() {
  return (
    <View style={s.thumb} accessibilityElementsHidden>
      <View style={[s.drawn, { left: 16, top: 18, width: 70 }]} />
      <View style={[s.drawn, { left: 16, top: 32, width: 44 }]} />
      <View style={[s.drawn, { left: 16, top: 84, width: 120 }]} />
      <View style={[s.drawn, { left: 16, top: 98, width: 76 }]} />
      <View style={[s.chip, s.chipSmall]} />
    </View>
  );
}

/**
 * Piano 008, tavola 6 — la foto vera del documento, appena inclinata come un
 * oggetto appoggiato sul tavolo (è una foto: tiene la sua ombra). `onRedo` =
 * «Rifai» in basso a destra (bianco, raggio 12) che rifà lo scatto.
 */
export function TablePhoto({
  uri,
  aspect,
  width,
  radius = 12,
  rotate = -2,
  onRedo,
  onPress,
  small,
  testID,
}: {
  uri: string;
  /** larghezza / altezza della foto. */
  aspect: number;
  width?: number;
  radius?: number;
  rotate?: number;
  onRedo?: () => void;
  /** Tocco sulla foto (es. rifarla). */
  onPress?: () => void;
  /** Ombra più corta (la miniatura del retro). */
  small?: boolean;
  testID?: string;
}) {
  const Box = onPress ? Pressable : View;
  return (
    <Box
      onPress={onPress}
      style={[s.table, small && s.tableSmall, width ? { width } : null, { borderRadius: radius, transform: [{ rotate: `${rotate}deg` }] }]}
      testID={testID}
      {...(onPress ? { accessibilityRole: 'button' as const } : null)}
    >
      <Image source={{ uri }} style={{ width: '100%', aspectRatio: aspect, borderRadius: radius }} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, s.tableEdge, { borderRadius: radius }]} pointerEvents="none" />
      {onRedo ? (
        <Pressable
          onPress={onRedo}
          hitSlop={8}
          style={({ pressed }) => [s.redoButton, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Rifai la foto"
          testID={testID ? `${testID}-redo` : undefined}
        >
          <Text style={s.redoButtonText}>Rifai</Text>
        </Pressable>
      ) : null}
    </Box>
  );
}

/** La freccia «rifai» (firma, foto, facce di un documento rimandato). */
export function RedoGlyph({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 12a8 8 0 108-8 8.6 8.6 0 00-5.7 2.3L4 8.5M4 4v4.5h4.5"
        stroke={V2.ink}
        strokeWidth={1.75}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function Plus() {
  return (
    <Svg width={22} height={22} viewBox="0 0 22 22">
      <Path d="M11 3v16M3 11h16" stroke={V2.ink} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Anteprima 05 — una faccia del documento. Vuota = riquadro grigio piatto
 * raggio 12 col «+» nero; fotografata = la foto vera ritagliata, con la spunta
 * nera; mentre si legge (o la foto sta arrivando), skeleton. Mai un disegno
 * come segnaposto (Tiziano, 10/12). Etichetta 13 grigia sotto, niente ombre.
 * `redo` = la foto rimandata dalla segreteria: al posto della spunta il tondo
 * bianco con la freccia «rifai».
 */
export function DocSlot({
  label,
  image,
  done,
  redo,
  reading,
  onPress,
  testID,
}: {
  label: string;
  image?: string | null;
  done: boolean;
  redo?: boolean;
  reading?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  return (
    <View style={s.slotCol}>
      <Pressable
        onPress={onPress}
        disabled={!onPress || reading}
        accessibilityRole="button"
        accessibilityLabel={done ? (redo ? `${label}, da rifare. Rifai la foto` : `${label}, fotografato. Rifai la foto`) : `Fotografa ${label.toLowerCase()}`}
        style={({ pressed }) => [pressed && s.slotPressed]}
        testID={testID}
      >
        {reading || (done && !image) ? (
          <SkeletonPulse style={s.slotBox}>
            <Bone w="100%" h={1} r={12} style={s.boneFill} />
          </SkeletonPulse>
        ) : done ? (
          <View style={[s.slotBox, s.slotDoc]}>
            {/* Sempre la foto vera, ritagliata nel formato del documento. */}
            <Image source={{ uri: image! }} style={[StyleSheet.absoluteFill, s.slotImage]} resizeMode="cover" />
            {redo ? (
              <View style={[s.mark, s.redo]}>
                <RedoGlyph size={15} />
              </View>
            ) : (
              <View style={[s.mark, s.ok]}>
                <Svg width={14} height={14} viewBox="0 0 24 24">
                  <Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
            )}
          </View>
        ) : (
          <View style={[s.slotBox, s.slotEmpty]}>
            <Plus />
          </View>
        )}
      </Pressable>
      <Text style={s.slotCap}>{label}</Text>
    </View>
  );
}

/** Chevron delle righe che si aprono (righe tipo Profilo). */
export function RowChevron() {
  return <Ionicons name="chevron-forward" size={20} color={V2.ink2} />;
}

type Position = { divider?: boolean; first?: boolean; last?: boolean; tone?: 'data' };

/** Righe «dati letti da confermare»: etichetta grigia, valore nero. */
const DataTone = React.createContext(false);

/**
 * Elenco di righe dei passi (v2, come le righe di dettaglio del Profilo): a
 * filo del margine, filo `#EBEBEB` fra una riga e l'altra. `data` = dati letti
 * da confermare (etichetta grigia, valore nero).
 */
export function StepList({ children, data, style }: { children: React.ReactNode; data?: boolean; style?: StyleProp<ViewStyle> }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={style}>
      {rows.map((row, i) =>
        React.isValidElement<Position>(row)
          ? React.cloneElement(row, { divider: i > 0, first: i === 0, last: i === rows.length - 1, ...(data ? { tone: 'data' } : null) } as Position)
          : row,
      )}
    </View>
  );
}

/**
 * Riga «etichetta · contenuto» v2: alta 56, etichetta 16/400, valore 16 a
 * destra, filo `#EBEBEB` sopra (dalla seconda). `below` = qualcosa che si
 * apre sotto la riga.
 */
export function StepRow({
  label,
  children,
  onPress,
  below,
  divider,
  tone,
  testID,
  accessibilityLabel,
}: {
  label: string;
  children?: React.ReactNode;
  onPress?: () => void;
  below?: React.ReactNode;
  testID?: string;
  accessibilityLabel?: string;
} & Position) {
  const data = tone === 'data';
  const line = (
    <>
      {divider ? <View style={s.divider} /> : null}
      <Text style={[s.label, data && s.dataLabel]} numberOfLines={1}>
        {label}
      </Text>
      <View style={s.right}>
        <DataTone.Provider value={data}>{children}</DataTone.Provider>
      </View>
    </>
  );
  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [s.row, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          testID={testID}
        >
          {line}
        </Pressable>
      ) : (
        <View style={s.row} testID={testID}>
          {line}
        </View>
      )}
      {below}
    </View>
  );
}

/** Valore a destra: grigio (nero nei dati da confermare), segnaposto grigio chiaro. */
export function RowValue({ children, placeholder }: { children?: string | null; placeholder?: string }) {
  const data = React.useContext(DataTone);
  return (
    <Text style={[s.value, data && s.dataValue, !children && s.placeholder]} numberOfLines={1}>
      {children || placeholder}
    </Text>
  );
}

/** Mentre si legge: quattro righe di skeleton v2 (etichetta a sinistra, valore a destra). */
export function SkeletonRows() {
  const widths: Array<[number, number]> = [
    [90, 120],
    [110, 150],
    [70, 100],
    [96, 84],
  ];
  return (
    <SkeletonPulse>
      {widths.map(([a, b], i) => (
        <View key={i} style={s.row}>
          {i > 0 ? <View style={s.divider} /> : null}
          <View style={s.skLeft}>
            <Bone w={a} h={14} r={7} />
          </View>
          <Bone w={b} h={14} r={7} />
        </View>
      ))}
    </SkeletonPulse>
  );
}

/**
 * Campo dei passi = `TextField` v2 (etichetta 12 grigia dentro il bordo,
 * valore 16, filo nero col fuoco). `position` per stare in un `FieldGroup`.
 * `prefix` = testo grigio fisso prima del valore.
 */
export const StepField = forwardRef<
  TextInput,
  TextInputProps & { label: string; below?: React.ReactNode; style?: StyleProp<ViewStyle>; prefix?: string | null; position?: FieldPosition }
>(function StepField({ label, below, style, prefix, position, ...input }, ref) {
  return (
    <View style={style}>
      <TextField
        ref={ref}
        label={prefix ? `${label} · ${prefix}` : label}
        autoCorrect={false}
        position={position}
        {...input}
      />
      {below}
    </View>
  );
});

/**
 * Campo che si sceglie (data, luogo, comune, cittadinanza) dentro un
 * `FieldGroup` o da solo: stessa cornice di `TextField`, valore nero o
 * segnaposto grigio, freccia giù. `active` = la scelta è aperta.
 */
export function StepSelect({
  label,
  value,
  placeholder,
  onPress,
  active,
  position = 'single',
  style,
  testID,
}: {
  label: string;
  value?: string | null;
  placeholder: string;
  onPress: () => void;
  active?: boolean;
  position?: FieldPosition;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? placeholder}`}
      style={[s.select, position !== 'single' && s.selectGrouped, style]}
      testID={testID}
    >
      <FieldChrome position={position} focus={!!active} error={false} />
      <View style={s.selectTexts}>
        <Text style={s.selectLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[s.selectValue, !value && s.placeholder]} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
      </View>
      <Ionicons name="chevron-down" size={16} color={V2.ink} style={s.selectChevron} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  // Anteprime 03/09: 28 dal sottotitolo (il corpo ne dà 24), 190 di altezza.
  illu: { marginTop: 4, height: 190, borderRadius: 12, backgroundColor: SOFT, overflow: 'hidden' },
  drawn: { position: 'absolute', height: 8, borderRadius: 4, backgroundColor: DRAWN },
  chip: { position: 'absolute', right: 24, top: 24, width: 44, height: 34, borderRadius: 8, backgroundColor: DRAWN },
  chipSmall: { right: 16, top: 16, width: 30, height: 24, borderRadius: 6 },
  illuLabel: { ...V2_TYPE.meta, lineHeight: 20, position: 'absolute', left: 0, right: 0, top: 84, textAlign: 'center' },
  thumb: { width: 190, height: 120, borderRadius: 12, backgroundColor: SOFT, overflow: 'hidden' },
  table: { backgroundColor: V2.bg, ...V2_SHADOW.float },
  tableSmall: { ...V2_SHADOW.thumb },
  tableEdge: { borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  redoButton: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: V2.bg,
    justifyContent: 'center',
  },
  redoButtonText: { ...V2_TYPE.buttonSmall },
  slotCol: { flex: 1, minWidth: 0 },
  // Anteprima 05: 165 × 104 a 390 pt (1,586:1, il formato della tessera).
  slotBox: { aspectRatio: 1.586, borderRadius: 12, overflow: 'hidden' },
  slotDoc: { backgroundColor: SOFT },
  slotImage: { borderRadius: 12 },
  slotEmpty: { backgroundColor: SOFT, alignItems: 'center', justifyContent: 'center' },
  slotPressed: { opacity: 0.7 },
  boneFill: { ...StyleSheet.absoluteFillObject, height: undefined },
  slotCap: { ...V2_TYPE.footnote, lineHeight: 18, letterSpacing: 0, marginTop: 8 },
  mark: { position: 'absolute', right: 10, bottom: 10, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  redo: { backgroundColor: V2.bg },
  ok: { backgroundColor: V2.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: 56, paddingVertical: ab(14) },
  pressed: { opacity: 0.55 },
  divider: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: V2.line },
  label: { ...V2_TYPE.body, lineHeight: ab(20) },
  right: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: ab(8) },
  value: { ...V2_TYPE.rowDetail, textAlign: 'right', flexShrink: 1 },
  placeholder: { color: V2.ink3 },
  dataLabel: { color: V2.ink2 },
  dataValue: { color: V2.ink },
  skLeft: { flex: 1 },
  // Come `TextField`: 58, 12 + 1 ai lati, 8 + 1 sopra, 6 + 1 sotto.
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: ab(12) + 1,
    paddingTop: ab(8) + 1,
    paddingBottom: ab(6) + 1,
    minHeight: ab(58),
    backgroundColor: V2.bg,
  },
  selectGrouped: { backgroundColor: 'transparent', zIndex: 2 },
  selectTexts: { flex: 1, minWidth: 0 },
  selectLabel: { ...V2_TYPE.meta, fontSize: 12, lineHeight: 16 },
  selectValue: { ...V2_TYPE.body, lineHeight: ab(24) },
  selectChevron: { marginLeft: ab(12) },
});
