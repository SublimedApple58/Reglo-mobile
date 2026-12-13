import React from 'react';
import { V2 } from '../theme/v2';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LoadingDots } from './v2/LoadingDots';
import { colors, radii, spacing, typography } from '../theme';
import { GradientCTA, primaryCtaShadow } from './GradientCTA';

type ButtonTone = 'standard' | 'primary' | 'danger' | 'secondary';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  fullWidth?: boolean;
  /** Shows a spinner in place of the label (the label stays stable, no text swap). */
  loading?: boolean;
};

type ToneStyle = {
  bg: string;
  border: string;
  text: string;
};

const tones: Record<ButtonTone, ToneStyle> = {
  primary: {
    bg: V2.ink,
    border: V2.ink,
    text: '#FFFFFF',
  },
  standard: {
    bg: '#FFFFFF',
    border: colors.border,
    text: colors.textPrimary,
  },
  danger: {
    bg: '#FFFFFF',
    border: colors.destructive,
    text: colors.destructive,
  },
  secondary: {
    bg: '#FFFFFF',
    border: colors.accent,
    text: '#A16207',
  },
};

export const Button = ({
  label,
  onPress,
  tone = 'standard',
  disabled = false,
  fullWidth = false,
  loading = false,
}: ButtonProps) => {
  const t = tones[tone];
  const isDisabled = disabled || loading;
  const isPrimary = tone === 'primary';

  // In caricamento i tre puntini (design system §4.3) al posto dell'etichetta,
  // che resta invisibile e tiene la misura.
  const content = loading ? (
    <View>
      <Text style={[styles.label, { opacity: 0 }]}>{label}</Text>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <LoadingDots color={t.text} />
      </View>
    </View>
  ) : (
    <Text
      style={[
        styles.label,
        { color: t.text },
        isDisabled && !isPrimary && styles.labelDisabled,
      ]}
    >
      {label}
    </Text>
  );

  // Primary: the app-wide gradient CTA (navy diagonal gradient + colored
  // shadow). The Pressable owns radius/shadow, the gradient fills it.
  if (isPrimary) {
    return (
      <Pressable
        onPress={loading ? undefined : onPress}
        disabled={isDisabled}
        style={({ pressed }) => [
          styles.primaryRoot,
          fullWidth && styles.fullWidth,
          pressed && styles.pressed,
          isDisabled && styles.disabled,
        ]}
      >
        <GradientCTA style={styles.primaryFill}>{content}</GradientCTA>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={loading ? undefined : onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.root,
        fullWidth && styles.fullWidth,
        { backgroundColor: t.bg, borderColor: t.border },
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      {content}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: {
    borderRadius: radii.sm,
    borderWidth: 1,
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.08)',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  primaryRoot: {
    borderRadius: radii.sm,
    ...primaryCtaShadow,
  },
  primaryFill: {
    borderRadius: radii.sm,
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  fullWidth: {
    width: '100%',
    alignSelf: 'stretch',
  },
  pressed: {
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.6,
  },
  label: {
    ...typography.body,
  },
  labelDisabled: {
    color: colors.textMuted,
  },
});
