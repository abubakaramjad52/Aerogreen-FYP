import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors, spacing, typography } from '../../theme';

export function AuthCheckbox({ checked, onToggle, label, error = null, style }) {
  return (
    <View style={style}>
      <Pressable onPress={() => onToggle(!checked)} style={styles.row} hitSlop={8}>
        <View style={[styles.box, checked && styles.boxChecked]}>
          {checked ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#9FB1A6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: '#146B3A',
    borderColor: '#146B3A',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1E2F26',
    marginLeft: spacing.sm + 2,
    flexShrink: 1,
  },
  error: {
    ...typography.caption,
    color: colors.error,
    marginTop: 4,
    marginLeft: 32,
  },
});

export default AuthCheckbox;
