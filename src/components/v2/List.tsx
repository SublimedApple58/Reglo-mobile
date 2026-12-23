import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import { Toggle } from './Toggle';
import { LineIcon, type LineIconName } from './LineIcon';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

/**
 * `ListSection detail` = righe del DETTAGLIO di Airbnb (set 4, dettaglio del
 * soggiorno: «Come arrivare», «Come entrare»): niente fili, separate solo
 * dallo spazio (passo 76: 16 sopra e sotto), voce 16/400 nera e descrizione
 * 16/400 grigia su due righe al massimo, icona 24 allineata in alto a 16 dal
 * testo, niente chevron (tutta la riga si tocca). Un `value` diventa la
 * descrizione. Per schede e dettagli (allievo, guida…); il Profilo e le
 * impostazioni restano col filo.
 * Voce a 400, mai in grassetto (Tiziano 13/12/2026: «testo 400 quasi
 * ovunque, niente etichette in grassetto»); prima era 16/600.
 */
const DetailCtx = React.createContext(false);
/** Righe di un menu (`ListSection menu`): compatte e senza fili. */
const MenuCtx = React.createContext(false);

/**
 * Il contenitore dà già il margine laterale di pagina (24): `PushPage`,
 * `FormSheet` v2. Dentro, `ListSection` non ne aggiunge un altro: icona sul
 * bordo sinistro del titolo, chevron sul bordo destro, fili sulla stessa linea
 * (Profilo di Airbnb 1:1; Tiziano 12/12/2026, «Il mio gruppo» era rientrato).
 */
export const PageGutterCtx = React.createContext(false);

/**
 * Righe del Profilo e delle impostazioni di Airbnb (set 3, «Modifica
 * profilo»): niente card; a sinistra l'icona a linea monocromatica 24 `#222`
 * (facoltativa), poi la voce 16 REGOLARE `#222`, a destra il valore (nero se
 * compilato, grigio se vuoto o segnaposto: `valueEmpty`) e il chevron grigio;
 * filo `#EBEBEB` fra le righe. Alta 72 (24 sopra e sotto), toccabile per
 * intero. Interruttore = `Toggle` v2. Sezione = titolo 22/600 (`sectionTitle`).
 * Niente grassetti dentro le righe: anche «da fare» resta regolare, in nero.
 */
/** `flush`: dentro un `FormSheet` v2, che dà già il margine laterale di 24. */
/**
 * `menu` (Tiziano 23/12/2026, Profilo e «Impostazioni dell'account» di Airbnb): lista piatta di voci compatte (56,
 * icona + nome + chevron) SENZA fili fra le righe e senza titolo; i blocchi si staccano con `ListDivider`, i gruppi
 * di una pagina di secondo livello con `ListLabel` (piccolo, semibold, come «Viaggiare» / «Ospitare»).
 */
export function ListSection({ title, children, first, flush, detail, menu, style }: { title?: string; children: React.ReactNode; first?: boolean; flush?: boolean; detail?: boolean; menu?: boolean; style?: object }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  const padded = React.useContext(PageGutterCtx);
  // Sopra Road di notte (`SheetNightContext`) titolo chiaro e fili scuri.
  const night = useSheetNight();
  return (
    <View style={[s.section, menu && s.sectionMenu, first && (title ? s.sectionFirstTitled : menu ? s.sectionFirstMenu : s.sectionFirst), (flush || padded) && s.flush, style]}>
      {title ? (
        <Text style={[s.title, night && sn.ink]} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <DetailCtx.Provider value={!!detail}>
        <MenuCtx.Provider value={!!menu}>
          {rows.map((row, i) => (
            <View key={(React.isValidElement(row) && row.key) || i}>
              {i > 0 && !detail && !menu ? <View style={[s.line, night && sn.line]} /> : null}
              {row}
            </View>
          ))}
        </MenuCtx.Provider>
      </DetailCtx.Provider>
    </View>
  );
}

/** Filo sottile che stacca un blocco di un menu (es. «Esci» in fondo al Profilo). Solo dentro `ListSection menu`. */
export function ListDivider() {
  return <View style={s.menuDivider} />;
}

/** Etichetta di gruppo di un menu di secondo livello (Airbnb «Viaggiare»): 14/600, non un titolo grande. */
export function ListLabel({ children, first }: { children: string; first?: boolean }) {
  return (
    <Text style={[s.menuLabel, first && s.menuLabelFirst]} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function ListRow({
  label,
  icon,
  subtitle,
  subtitleTodo,
  subtitleLines = 1,
  value,
  valueEmpty,
  onPress,
  noChevron,
  danger,
  disabled,
  toggle,
  aside,
  chevron,
  trailing,
  testID,
}: {
  label: string;
  /** Icona a linea del set v2 (`LineIcon`, stile Airbnb). */
  icon?: LineIconName;
  subtitle?: React.ReactNode;
  /** Sottotitolo nero: c'è qualcosa da fare. */
  subtitleTodo?: boolean;
  /** Righe del sottotitolo (1): di più per i dati di sola lettura (indirizzo). */
  subtitleLines?: number;
  value?: string | null;
  /** Il valore è un segnaposto («Da aggiungere»): grigio. */
  valueEmpty?: boolean;
  onPress?: () => void;
  noChevron?: boolean;
  danger?: boolean;
  disabled?: boolean;
  /** Interruttore a destra; `null` = stato non ancora letto (spento e fermo, niente rotella). */
  toggle?: { value: boolean | null; busy?: boolean; onChange: (v: boolean) => void };
  /** Solo righe di dettaglio: valore a destra sulla riga del titolo («4,0/5»). */
  aside?: string | null;
  /** Solo righe di dettaglio: chevron a destra (righe che aprono un foglio con un valore). */
  chevron?: boolean;
  /** Un comando a destra al posto del chevron (righe col filo: la × di un orario, il + di «Aggiungi»); nelle righe di dettaglio al centro della riga. */
  trailing?: React.ReactNode;
  testID?: string;
}) {
  const night = useSheetNight();
  const ink = danger ? V2.danger : night ? SHEET_NIGHT.ink : V2.ink;
  const chev = night ? SHEET_NIGHT.ink3 : V2.ink2;
  const detail = React.useContext(DetailCtx);
  const menu = React.useContext(MenuCtx);
  if (detail) {
    const sub = subtitle ?? value;
    const dbody = (
      <>
        {icon ? <View style={s.icon}><LineIcon name={icon} color={ink} /></View> : null}
        <View style={s.texts}>
          <Text style={[s.dLabel, night && sn.ink, danger && s.danger]} numberOfLines={1}>
            {label}
          </Text>
          {sub == null || sub === '' ? null : typeof sub === 'string' ? (
            <Text style={[s.dSub, night && sn.ink3, subtitleTodo && (night ? sn.ink : s.subTodo)]} numberOfLines={trailing ? 1 : 2}>
              {sub}
            </Text>
          ) : (
            <View style={s.subNode}>{sub}</View>
          )}
        </View>
        {aside ? <Text style={[s.dAside, night && sn.ink]}>{aside}</Text> : null}
        {chevron ? <Ionicons name="chevron-forward" size={20} color={chev} /> : null}
        {trailing ? <View style={s.dToggle}>{trailing}</View> : null}
        {toggle ? (
          <View style={s.dToggle}>
            <Toggle value={toggle.value} disabled={toggle.busy} onChange={toggle.onChange} label={label} testID={testID ? `${testID}-toggle` : undefined} />
          </View>
        ) : null}
      </>
    );
    if (!onPress || toggle) {
      return (
        <View style={s.dRow} testID={testID}>
          {dbody}
        </View>
      );
    }
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [s.dRow, pressed && s.pressed, disabled && s.disabled]}
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={testID}
      >
        {dbody}
      </Pressable>
    );
  }
  const body = (
    <>
      {icon ? <View style={s.icon}><LineIcon name={icon} color={ink} /></View> : null}
      <View style={[s.texts, value ? s.textsWithValue : null]}>
        <Text style={[s.label, night && sn.ink, danger && s.danger]} numberOfLines={1}>
          {label}
        </Text>
        {subtitle == null || subtitle === '' ? null : typeof subtitle === 'string' ? (
          <Text style={[s.sub, night && sn.ink3, subtitleTodo && (night ? sn.ink : s.subTodo)]} numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : (
          <View style={s.subNode}>{subtitle}</View>
        )}
      </View>
      {value ? (
        <Text style={[s.value, night && sn.ink, valueEmpty && (night ? sn.ink3 : s.valueEmpty)]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {toggle ? (
        <Toggle
          value={toggle.value}
          disabled={toggle.busy}
          onChange={toggle.onChange}
          label={label}
          testID={testID ? `${testID}-toggle` : undefined}
        />
      ) : trailing ? (
        trailing
      ) : onPress && !noChevron ? (
        <Ionicons name="chevron-forward" size={20} color={chev} />
      ) : value ? (
        // Il valore finisce sempre allo stesso bordo destro, anche senza freccina.
        <View style={s.chevronSlot} />
      ) : null}
    </>
  );
  if (!onPress || toggle) {
    return (
      <View style={[s.row, menu && s.menuRow]} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.row, menu && s.menuRow, pressed && s.pressed, disabled && s.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: V2_GUTTER, marginTop: ab(40) },
  sectionFirst: { marginTop: 0 },
  // Prima sezione CON titolo sotto il titolo grande di una pagina: 24 di respiro (mai attaccata). Senza titolo
  // la prima riga ha già il suo margine interno.
  sectionFirstTitled: { marginTop: ab(24) },
  // Menu (Profilo / Impostazioni dell'account di Airbnb): voci 56, nessun filo; blocchi staccati da un filo con aria.
  sectionMenu: { marginTop: ab(24) },
  sectionFirstMenu: { marginTop: ab(16) },
  menuRow: { minHeight: ab(56), paddingVertical: ab(16), gap: ab(16) },
  menuDivider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginVertical: ab(16) },
  menuLabel: { ...V2_TYPE.bodyStrong, marginTop: ab(24), marginBottom: ab(4) },
  menuLabelFirst: { marginTop: 0 },
  flush: { paddingHorizontal: 0 },
  title: { ...V2_TYPE.sectionTitle, marginBottom: 4 },
  line: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: ab(72), paddingVertical: ab(20), gap: ab(13) },
  pressed: { opacity: 0.55 },
  disabled: { opacity: 0.45 },
  icon: { width: 24 },
  chevronSlot: { width: 20 },
  texts: { flex: 1, minWidth: 0 },
  // Con un valore la voce tiene la sua larghezza e il valore si tronca coi puntini.
  textsWithValue: { flex: 0, flexShrink: 0, maxWidth: '55%' },
  label: { ...V2_TYPE.body },
  danger: { color: V2.danger },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  subTodo: { color: V2.ink },
  subNode: { marginTop: 6 },
  dRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: ab(16), gap: ab(16) },
  // Voce 16/400 nera (Tiziano 13/12: niente etichette in grassetto), stessa misura del valore.
  dLabel: { ...V2_TYPE.rowDetail, color: V2.ink },
  dAside: { ...V2_TYPE.body, lineHeight: 20, fontVariant: ['tabular-nums'] },
  // L'interruttore sta al centro della riga (titolo + descrizione).
  dToggle: { alignSelf: 'center' },
  dSub: { ...V2_TYPE.rowDetail, marginTop: ab(3.5) },
  value: { ...V2_TYPE.body, flex: 1, minWidth: 0, textAlign: 'right' },
  valueEmpty: { color: V2.ink2 },
});

const sn = StyleSheet.create({
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
  line: { backgroundColor: SHEET_NIGHT.hair },
});
