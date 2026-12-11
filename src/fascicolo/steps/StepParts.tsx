import React, { forwardRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { SkeletonBlock } from '../../components/Skeleton';
import { DossierList } from '../../components/fascicolo/DossierParts';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';

/**
 * Pezzi dei passi del fascicolo (anteprime REG-844 m04–m06): la cornice da
 * inquadrare, la miniatura della tessera mentre si legge, le righe
 * «etichetta · valore» delle liste clay.
 */

/** m04: cornice 1,586:1 incassata con i quattro angoli neri (m10: la ricevuta, 0,86 e 62%). */
export function CaptureFrame({ style }: { style?: object } = {}) {
  return (
    <View style={[s.frame, CLAY_SHADOW.sink, style]} accessibilityElementsHidden>
      <View style={[s.corner, s.c1]} />
      <View style={[s.corner, s.c2]} />
      <View style={[s.corner, s.c3]} />
      <View style={[s.corner, s.c4]} />
    </View>
  );
}

/**
 * Piano 008, tavole 6 e 8 — il riquadro tratteggiato dove va il documento:
 * `card` = la tessera (214 pt, righe e chip disegnati, la frase al centro),
 * `sheet` = il certificato (300 pt, un foglio a righe col timbro).
 */
export function DashedFrame({ variant, label }: { variant: 'card' | 'sheet'; label?: string }) {
  if (variant === 'card') {
    return (
      <View style={[s.dashed, s.dashedCard]} accessibilityElementsHidden>
        <View style={[s.bar, { left: 22, top: 22, width: 120, opacity: 1 }]} />
        <View style={[s.bar, s.barSoft, { left: 22, top: 44, width: 80 }]} />
        <View style={[s.bar, { left: 22, top: 146, width: 200 }]} />
        <View style={[s.bar, s.barSoft, { left: 22, top: 168, width: 150 }]} />
        <View style={s.chip} />
        {label ? (
          <View style={s.dashedLabelWrap}>
            <Text style={s.dashedLabel}>{label}</Text>
          </View>
        ) : null}
      </View>
    );
  }
  const widths = [260, 220, 250, 170, 230, 130];
  return (
    <View style={[s.dashed, s.dashedSheet]} accessibilityElementsHidden>
      <View style={[s.bar, s.barStrong, { left: 24, top: 26, width: 110 }]} />
      {widths.map((w, i) => (
        <View key={i} style={[s.line, { top: 70 + i * 24, width: w }]} />
      ))}
      <View style={s.stamp} />
    </View>
  );
}

/** Il documento disegnato (foto e tre righe): miniatura di m05 e faccia fotografata di m07. */
function DocDrawing({ radius }: { radius: number }) {
  return (
    <>
      <LinearGradient colors={['#F3F1EC', '#E9E6DF']} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={[s.docFill, { borderRadius: radius }]} />
      <LinearGradient colors={['#D9D4CB', '#C9C3B8']} style={s.docPhoto} />
      <View style={[s.docLine, { top: '24%', width: '44%' }]} />
      <View style={[s.docLine, { top: '40%', width: '36%' }]} />
      <View style={[s.docLine, { top: '56%', width: '48%' }]} />
    </>
  );
}

/** m05: la tessera disegnata, 190 × 120. */
export function CardThumb() {
  return (
    <View style={[s.doc, CLAY_SHADOW.raise]} accessibilityElementsHidden>
      <DocDrawing radius={22} />
    </View>
  );
}

/**
 * Piano 008, tavola 6 — la foto vera del documento, appena inclinata come un
 * oggetto appoggiato sul tavolo (anteprima: raggio 16, ombra 0 18 30 -16
 * rgba(0,0,0,.45) + filo 6%, -2°). `onRedo` = la pastiglia «Rifai» in basso a
 * destra (bianca 92%, 32 di altezza, 600/14) che rifà lo scatto.
 */
export function TablePhoto({
  uri,
  aspect,
  width,
  radius = 16,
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
  /** Ombra più corta (la miniatura del retro, tavola 6: 0 8 16 -10 .4). */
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
          style={({ pressed }) => [s.redoChip, CLAY_SHADOW.raiseSm, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Rifai la foto"
          testID={testID ? `${testID}-redo` : undefined}
        >
          <Text style={s.redoChipText}>Rifai</Text>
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
        stroke={CLAY.ink}
        strokeWidth={2.2}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * m07: una faccia del documento. Vuota = card bianca in rilievo col «+»;
 * fotografata = la miniatura vera della foto, con la spunta nera; mentre si
 * legge (o la foto sta arrivando), skeleton. Mai un'icona o un disegno come
 * segnaposto (Tiziano, 10/12).
 * `redo` = la foto è quella rimandata dalla segreteria: niente spunta (non è
 * a posto), al suo posto il tondo bianco con la freccia «rifai».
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
        {reading ? (
          <View style={s.slotBox}>
            <SkeletonBlock radius={18} style={s.skFill} />
          </View>
        ) : done ? (
          <View style={[s.slotBox, s.slotDoc, CLAY_SHADOW.raise]}>
            {/* Sempre la foto vera, ritagliata nel formato del documento. Se l'indirizzo non è ancora arrivato si aspetta: mai un disegno al suo posto. */}
            {image ? (
              <Image source={{ uri: image }} style={[StyleSheet.absoluteFill, s.slotImage]} resizeMode="cover" />
            ) : (
              <SkeletonBlock radius={18} style={s.skFill} />
            )}
            {redo ? (
              <View style={[s.mark, s.redo, CLAY_SHADOW.raiseSm]}>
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
          <View style={[s.slotBox, s.slotEmpty, CLAY_SHADOW.raise]}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M12 5v14M5 12h14" stroke={CLAY.ink} strokeWidth={2.2} fill="none" strokeLinecap="round" />
            </Svg>
          </View>
        )}
      </Pressable>
      <Text style={s.slotCap}>{label}</Text>
    </View>
  );
}

export function RowChevron() {
  return (
    <Svg width={8} height={14} viewBox="0 0 8 14">
      <Path d="M1.5 1.5L6.5 7l-5 5.5" stroke={CLAY.chevron} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

type Position = { divider?: boolean; first?: boolean; last?: boolean; tone?: 'data' };

/** `DossierList data`: i valori diventano neri 17 (tavole 6 e 8). */
const DataTone = React.createContext(false);

/**
 * Riga «etichetta · contenuto» (m06): 58 di altezza, 12/18 (16 in cima e in
 * fondo alla lista), divisore da 18 fino al bordo. `below` = qualcosa che si
 * apre sotto la riga dentro la stessa lista (il calendario della data).
 */
export function StepRow({
  label,
  children,
  onPress,
  below,
  divider,
  first,
  last,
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
  const pad = data ? s.dataRow : { paddingTop: first ? 16 : 12, paddingBottom: last && !below ? 16 : 12 };
  const line = (
    <>
      {divider ? <View style={[s.divider, data && s.dataDivider]} /> : null}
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
          style={({ pressed }) => [s.row, pad, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          testID={testID}
        >
          {line}
        </Pressable>
      ) : (
        <View style={[s.row, pad]} testID={testID}>
          {line}
        </View>
      )}
      {below}
    </View>
  );
}

/** Valore grigio a destra (m06). */
export function RowValue({ children, placeholder }: { children?: string | null; placeholder?: string }) {
  const data = React.useContext(DataTone);
  return (
    <Text style={[s.value, data && s.dataValue, !children && s.placeholder]} numberOfLines={1}>
      {children || placeholder}
    </Text>
  );
}

/** m05: quattro righe di skeleton (etichetta a sinistra, valore a destra). */
export function SkeletonRows() {
  const widths: Array<[number, number]> = [
    [90, 120],
    [110, 150],
    [70, 100],
    [96, 84],
  ];
  return (
    <DossierList>
      {widths.map(([a, b], i) => (
        <SkeletonRow key={i} a={a} b={b} />
      ))}
    </DossierList>
  );
}

function SkeletonRow({ a, b, divider, first, last }: { a: number; b: number } & Position) {
  return (
    <View style={[s.row, { paddingTop: first ? 16 : 12, paddingBottom: last ? 16 : 12 }]}>
      {divider ? <View style={s.divider} /> : null}
      <View style={s.skLeft}>
        <SkeletonBlock width={a} height={14} radius={8} />
      </View>
      <SkeletonBlock width={b} height={14} radius={8} />
    </View>
  );
}

/**
 * Campo dei passi (m08): etichetta 15/500, campo incavato alto 50, raggio 16,
 * testo 17; col fuoco il bordo nero da 1,5.
 */
export const StepField = forwardRef<
  TextInput,
  TextInputProps & { label: string; below?: React.ReactNode; style?: object; prefix?: string | null }
>(
  function StepField({ label, below, style, prefix, onFocus, onBlur, ...input }, ref) {
    const [focused, setFocused] = useState(false);
    return (
      <View style={[s.field, style]}>
        <Text style={s.fieldLabel}>{label}</Text>
        <View style={[s.fieldBox, prefix ? s.fieldBoxRow : null, focused ? s.fieldFocus : CLAY_SHADOW.sink]}>
          {prefix ? <Text style={s.fieldPrefix}>{prefix}</Text> : null}
          <TextInput
            ref={ref}
            placeholderTextColor={CLAY.ink4}
            autoCorrect={false}
            {...input}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[s.fieldInput, prefix ? s.fieldInputFlex : null]}
          />
        </View>
        {below}
      </View>
    );
  },
);

/** Suggerimento sotto un campo (m08): nome con le lettere cercate in grassetto, sigla a destra. */
export function SuggestionRow({
  name,
  bold,
  trailing,
  onPress,
  divider,
  first,
  last,
  testID,
}: {
  name: string;
  bold: number;
  trailing?: string | null;
  onPress: () => void;
  testID?: string;
} & Position) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, s.suggRow, { paddingTop: first ? 16 : 12, paddingBottom: last ? 16 : 12 }, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={trailing ? `${name}, ${trailing}` : name}
      testID={testID}
    >
      {divider ? <View style={s.divider} /> : null}
      <Text style={[s.label, s.suggName]} numberOfLines={1}>
        <Text style={s.suggBold}>{name.slice(0, bold)}</Text>
        {name.slice(bold)}
      </Text>
      {trailing ? <Text style={s.value}>{trailing}</Text> : null}
    </Pressable>
  );
}

const CORNER = 34;
const s = StyleSheet.create({
  dashed: { borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(17,17,17,0.22)', backgroundColor: '#FAFAFA', marginTop: 2 },
  dashedCard: { height: 214 },
  dashedSheet: { height: 300 },
  bar: { position: 'absolute', height: 12, borderRadius: 6, backgroundColor: 'rgba(17,17,17,0.08)' },
  barSoft: { backgroundColor: 'rgba(17,17,17,0.06)' },
  barStrong: { backgroundColor: 'rgba(17,17,17,0.10)' },
  line: { position: 'absolute', left: 24, height: 9, borderRadius: 5, backgroundColor: 'rgba(17,17,17,0.06)', maxWidth: '86%' },
  chip: { position: 'absolute', right: 22, top: 22, width: 44, height: 34, borderRadius: 7, backgroundColor: 'rgba(17,17,17,0.08)' },
  stamp: { position: 'absolute', right: 24, bottom: 24, width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: 'rgba(17,17,17,0.10)' },
  dashedLabelWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  dashedLabel: { fontSize: 17, fontWeight: '500', color: CLAY.ink3 },
  field: { gap: 8 },
  fieldLabel: { fontSize: 15, fontWeight: '500', color: CLAY.ink, marginLeft: 4 },
  fieldBox: { height: 50, borderRadius: 16, backgroundColor: '#FFFFFF', paddingHorizontal: 16, justifyContent: 'center' },
  fieldFocus: { boxShadow: 'inset 0px 0px 0px 1.5px #111111, inset 0px 2px 5px rgba(0,0,0,0.06)' },
  fieldInput: { fontSize: 17, color: CLAY.ink, paddingVertical: 0 },
  fieldBoxRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  fieldPrefix: { fontSize: 17, color: CLAY.ink3, marginRight: 6 },
  fieldInputFlex: { flex: 1, height: '100%' },
  suggRow: { minHeight: 52 },
  suggName: { flex: 1, minWidth: 0 },
  suggBold: { fontWeight: '600' },
  frame: { aspectRatio: 1.586, borderRadius: 22, backgroundColor: '#FAFAFA' },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: CLAY.ink },
  c1: { top: 14, left: 14, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  c2: { top: 14, right: 14, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  c3: { bottom: 14, left: 14, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  c4: { bottom: 14, right: 14, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
  // Niente overflow hidden: taglierebbe l'ombra clay; il riempimento ha il suo raggio.
  doc: { width: 190, height: 120, borderRadius: 22, backgroundColor: '#EEEBE5' },
  docFill: { ...StyleSheet.absoluteFillObject },
  slotCol: { flex: 1, minWidth: 0 },
  skFill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  slotBox: { aspectRatio: 1.586, borderRadius: 18 },
  slotDoc: { backgroundColor: '#EEEBE5' },
  slotImage: { borderRadius: 18 },
  table: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    // CSS 0 18 30 -16 .45: lo «spread» negativo in RN non c'è, quindi più tenue e più corta.
    shadowOpacity: 0.26,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  tableSmall: { shadowOpacity: 0.22, shadowRadius: 6, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  tableEdge: { borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  redoChip: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    justifyContent: 'center',
  },
  redoChipText: { fontSize: 14, fontWeight: '600', color: CLAY.ink },
  slotEmpty: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  slotPressed: { transform: [{ scale: 0.98 }] },
  slotCap: { fontSize: 14, fontWeight: '500', color: CLAY.ink3, marginTop: 8, marginLeft: 4 },
  mark: { position: 'absolute', right: 10, bottom: 10, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  redo: { backgroundColor: '#FFFFFF' },
  ok: {
    backgroundColor: '#1E1E1E',
    boxShadow: '0px 10px 20px -8px rgba(0,0,0,0.45), inset 0px 2px 3px rgba(255,255,255,0.25), inset 0px -4px 8px rgba(0,0,0,0.6)',
  },
  docPhoto: { position: 'absolute', left: '9%', top: '22%', width: '24%', height: '52%', borderRadius: 8 },
  docLine: { position: 'absolute', left: '40%', height: '7%', borderRadius: 4, backgroundColor: 'rgba(17,17,17,0.13)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingHorizontal: 18 },
  pressed: { backgroundColor: 'rgba(17,17,17,0.045)' },
  divider: { position: 'absolute', top: 0, left: 18, right: 0, height: 0.5, backgroundColor: 'rgba(17,17,17,0.12)' },
  label: { fontSize: 17, lineHeight: 22, fontWeight: '500', color: CLAY.ink },
  right: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
  value: { fontSize: 16, color: CLAY.ink3, textAlign: 'right', flexShrink: 1 },
  placeholder: { color: CLAY.ink4 },
  // Tavole 6 e 8: righe 52, 12/20, filo da 20 a 20, etichetta grigia 16, valore nero 17.
  dataRow: { minHeight: 52, paddingVertical: 12, paddingHorizontal: 20 },
  dataDivider: { left: 20, right: 20, height: 1, backgroundColor: 'rgba(17,17,17,0.08)' },
  dataLabel: { fontSize: 16, fontWeight: '400', color: CLAY.ink3 },
  dataValue: { fontSize: 17, color: CLAY.ink },
  skLeft: { flex: 1 },
});
