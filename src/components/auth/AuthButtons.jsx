import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { radii, spacing } from '../../theme';

export function AuthPrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  icon = null,
  rightIcon = null,
  style,
}) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.primaryBtn,
        pressed && !isDisabled && styles.primaryPressed,
        isDisabled && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <View style={styles.contentRow}>
          {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
          <Text style={styles.primaryText}>{title}</Text>
          {rightIcon ? <View style={styles.rightIconWrap}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
}

export function AuthOutlineButton({
  title,
  onPress,
  disabled = false,
  icon = null,
  style,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.outlineBtn,
        pressed && !disabled && styles.outlinePressed,
        disabled && styles.disabled,
        style,
      ]}>
      <View style={styles.contentRow}>
        {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
        <Text style={styles.outlineText}>{title}</Text>
      </View>
    </Pressable>
  );
}

export function AuthOrDivider({ label = 'or', style }) {
  return (
    <View style={[styles.dividerRow, style]}>
      <View style={styles.line} />
      <Text style={styles.dividerText}>{label}</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  primaryBtn: {
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: '#146B3A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    shadowColor: '#0E4B28',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryPressed: {
    backgroundColor: '#0F562E',
    transform: [{ scale: 0.99 }],
  },
  primaryText: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  outlineBtn: {
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#146B3A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  outlinePressed: {
    backgroundColor: '#F1F7F3',
  },
  outlineText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#113B26',
    letterSpacing: 0.1,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: 10,
  },
  rightIconWrap: {
    marginLeft: 10,
  },
  disabled: {
    opacity: 0.55,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: '#DCE4DE',
  },
  dividerText: {
    fontSize: 14,
    color: '#6C7C72',
    marginHorizontal: 14,
    fontWeight: '500',
  },
});

export default AuthPrimaryButton;
