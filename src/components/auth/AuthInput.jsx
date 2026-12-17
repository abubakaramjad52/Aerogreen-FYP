import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../../theme';

export function AuthInput({
  value,
  onChangeText,
  placeholder,
  leftIcon = null,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  error = null,
  multiline = false,
  editable = true,
  style,
}) {
  const [hidden, setHidden] = useState(secureTextEntry);
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.wrap, style]}>
      <View
        style={[
          styles.field,
          multiline && styles.multilineField,
          focused && styles.fieldFocused,
          error && styles.fieldError,
        ]}>
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#6F7D75"
          secureTextEntry={secureTextEntry ? hidden : false}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, multiline && styles.multilineInput]}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden(prev => !prev)}
            hitSlop={10}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={styles.eyeBtn}>
            {hidden ? (
              <EyeOff size={20} color="#34463C" />
            ) : (
              <Eye size={20} color="#146B3A" />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 14,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.25,
    borderColor: '#CDD6D0',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md + 2,
    height: 54,
  },
  multilineField: {
    height: 'auto',
    minHeight: 88,
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
  },
  fieldFocused: {
    borderColor: '#146B3A',
    borderWidth: 1.5,
  },
  fieldError: {
    borderColor: colors.error,
  },
  leftIcon: {
    marginRight: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#172B22',
    paddingVertical: 0,
  },
  multilineInput: {
    textAlignVertical: 'top',
    minHeight: 70,
    paddingTop: 4,
  },
  eyeBtn: {
    paddingLeft: spacing.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
    marginTop: 5,
    marginLeft: 4,
  },
});

export default AuthInput;
