import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../../theme';

const TONE_MAP = {
  success: { bg: colors.successBg, fg: colors.primary },
  warning: { bg: colors.warningBg, fg: '#8B5E13' },
  error: { bg: colors.errorBg, fg: colors.error },
  info: { bg: colors.infoBg, fg: colors.info },
  neutral: { bg: colors.background, fg: colors.textSecondary },
};

export function StatusBadge({ label, tone = 'neutral', style }) {
  const palette = TONE_MAP[tone] || TONE_MAP.neutral;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.round,
  },
  text: {
    ...typography.micro,
    fontWeight: '600',
  },
});

export default StatusBadge;
