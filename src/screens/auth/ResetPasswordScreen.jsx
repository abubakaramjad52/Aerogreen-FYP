import {feedback} from '../../utils/feedback';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Lock, Mail } from 'lucide-react-native';
import { AuthPrimaryButton } from '../../components/auth/AuthButtons';
import { AuthInput } from '../../components/auth/AuthInput';
import { AuthShell } from '../../components/auth/AuthShell';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';
import { resetPasswordSchema } from '../../validations/authSchemas';

export function ResetPasswordScreen({ navigation, route }) {
  const initialIdentifier = route?.params?.identifier || '';
  const infoMessage = route?.params?.infoMessage || null;
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      identifier: initialIdentifier,
      recovery_code: '',
      new_password: '',
      confirm_password: '',
    },
  });

  async function onSubmit(values) {
    setSubmitting(true);
    setServerError(null);
    try {
      await authService.resetPassword(values);
      feedback.success(
        'Password Updated',
        'Your password has been reset and previous sessions were signed out.',
        [
          {
            text: 'Go to Login',
            onPress: () =>
              navigation.reset({
                index: 0,
                routes: [
                  {
                    name: ROUTES.LOGIN,
                    params: { identifier: values.identifier },
                  },
                ],
              }),
          },
        ],
      );
    } catch (err) {
      setServerError(
        extractApiError(err, 'Unable to reset password. Verify the recovery code.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Reset Password</Text>
      <Text style={styles.subheading}>
        Enter your 6-digit recovery code and choose a strong new password.
      </Text>

      {infoMessage ? (
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>{infoMessage}</Text>
        </View>
      ) : null}

      {serverError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{serverError}</Text>
        </View>
      ) : null}

      <Controller
        control={control}
        name="identifier"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Registered Email or Phone"
            keyboardType="email-address"
            leftIcon={<Mail size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.identifier?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="recovery_code"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="6-Digit Recovery Code"
            keyboardType="number-pad"
            leftIcon={<KeyRound size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.recovery_code?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="new_password"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="New Password (min 8 chars)"
            secureTextEntry
            leftIcon={<Lock size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.new_password?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="confirm_password"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Confirm New Password"
            secureTextEntry
            leftIcon={<Lock size={19} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.confirm_password?.message}
          />
        )}
      />

      <AuthPrimaryButton
        title="Reset Password"
        onPress={handleSubmit(onSubmit)}
        loading={submitting}
        style={styles.submitBtn}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: '#113B26',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 14.5,
    color: '#5B6D62',
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 20,
  },
  infoBox: {
    backgroundColor: '#EAF3FA',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#CBE0F2',
  },
  infoText: {
    ...typography.caption,
    color: colors.info,
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#F3C7C7',
  },
  errorText: {
    ...typography.captionBold,
    color: colors.error,
  },
  submitBtn: {
    marginTop: 6,
  },
});

export default ResetPasswordScreen;
