import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, Inbox } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../../theme';
import Button from './Button';

export function LoadingState({ message = 'Loading...' }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <View style={styles.skeletonCard}>
      {Array.from({ length: lines }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.skeletonBar,
            { width: idx === 0 ? '60%' : idx === lines - 1 ? '40%' : '90%' },
          ]}
        />
      ))}
    </View>
  );
}

export function EmptyState({ title, description, actionLabel = null, onAction = null, icon = null }) {
  return (
    <View style={styles.center}>
      <View style={styles.iconCircle}>
        {icon || <Inbox size={28} color={colors.primary} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.desc}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} style={styles.btn} />
      ) : null}
    </View>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry = null }) {
  return (
    <View style={styles.center}>
      <View style={[styles.iconCircle, styles.errorCircle]}>
        <AlertCircle size={28} color={colors.error} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.desc}>{message}</Text> : null}
      {onRetry ? <Button title="Retry" onPress={onRetry} variant="outline" style={styles.btn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  errorCircle: {
    backgroundColor: colors.errorBg,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  desc: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    maxWidth: 300,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  btn: {
    marginTop: spacing.lg,
    minWidth: 160,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  skeletonBar: {
    height: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.softGreen,
    marginBottom: spacing.sm,
  },
});
