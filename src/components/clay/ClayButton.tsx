import React, { useState } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LoadingDots } from '../v2/LoadingDots';
import { CLAY, CLAY_CTA, CLAY_SHADOW } from '../../theme/clay';
import { CTA_HEIGHT, CTA_RADIUS } from '../../theme/spacing';
import { ClayPressable } from './ClayPressable';
import { useSheetNight } from '../../theme/night';

/**
 * CTA clay (§0): capsula alta `CTA_HEIGHT`, la più tonda.
 * - `primary`: nero gonfio (`CLAY_CTA.primary`: luce e ombra interne +
 *   ombra esterna), testo bianco; premuta sprofonda (`primaryPressed`).
 * - `secondary`: bianco in rilievo (`raise`), testo nero; premuta sprofonda
 *   (`secondaryPressed`).
 * `compact` = 46 di altezza (CTA dentro card o pannelli).
 * In attesa mostra lo spinner al posto del contenuto, senza cambiare etichetta.
 */
export function ClayButton({
  title,
  onPress,
  variant = 'primary',
  leading,
  loading,
  disabled,
  compact,
  style,
  children,
  testID,
  accessibilityLabel,
  night: nightProp,
}: {
  /** REG-697 (guida Road di notte): primario chiaro, secondario grigio scuro. Default: notte dei fogli di Road. */
  night?: boolean;
  title?: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  /** Glifo prima del testo (es. play). */
  leading?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Contenuto libero al posto di `title` (es. testo animato). */
  children?: React.ReactNode;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const sheetNight = useSheetNight();
  const night = nightProp ?? sheetNight;
  const [pressed, setPressed] = useState(false);
  const primary = variant === 'primary';
  const off = disabled && !loading;
  const height = compact ? 46 : CTA_HEIGHT;
  const volume = off
    ? null
    : primary
      ? pressed
        ? CLAY_CTA.primaryPressed
        : CLAY_CTA.primary
      : pressed
        ? CLAY_CTA.secondaryPressed
        : CLAY_SHADOW.raise;
  const fg = off ? (night ? 'rgba(242,242,242,0.38)' : CLAY.ink4) : night ? (primary ? '#111111' : '#F2F2F2') : primary ? '#FFFFFF' : CLAY.ink;
  // Di notte il volume clay (ombre interne scure) sporcherebbe il bottone chiaro: solo l'ombra esterna.
  const nightLook = night && !off ? { backgroundColor: primary ? '#F2F2F2' : '#2C2C2E', ...CLAY_SHADOW.raise } : null;

  return (
    <ClayPressable
      kind="cta"
      onPress={onPress}
      disabled={disabled || loading}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      accessibilityLabel={accessibilityLabel ?? title}
      testID={testID}
      style={[
        s.base,
        { height, borderRadius: compact ? height / 2 : CTA_RADIUS },
        { backgroundColor: off ? (night ? '#2C2C2E' : '#F1F1F1') : primary ? CLAY.ink : CLAY.surface },
        nightLook ?? volume,
        style,
      ]}
    >
      {/* In caricamento i tre puntini (§4.3) prendono il posto dell'etichetta,
          che resta invisibile e tiene la misura del bottone. */}
      <View style={[s.row, loading && s.hidden]}>
        {leading}
        {children ?? (
          <Text style={[s.tx, compact && s.txCompact, { color: fg }]} numberOfLines={1}>
            {title}
          </Text>
        )}
      </View>
      {loading ? (
        <View style={[StyleSheet.absoluteFill, s.dots]} pointerEvents="none">
          <LoadingDots color={fg} />
        </View>
      ) : null}
    </ClayPressable>
  );
}

/** Triangolo «play» delle CTA di avvio (bianco su nero). */
export function PlayGlyph({ color = '#FFFFFF' }: { color?: string }) {
  return <View style={[s.play, { borderLeftColor: color }]} />;
}

const s = StyleSheet.create({
  hidden: { opacity: 0 },
  dots: { alignItems: 'center', justifyContent: 'center' },
  base: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  tx: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  txCompact: { fontSize: 15.5 },
  play: {
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
});
