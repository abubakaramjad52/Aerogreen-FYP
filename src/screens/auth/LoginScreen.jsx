import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, User, UserPlus } from 'lucide-react-native';
import {
  AuthOrDivider,
  AuthOutlineButton,
  AuthPrimaryButton,
} from '../../components/auth/AuthButtons';
import { AuthCheckbox } from '../../components/auth/AuthCheckbox';
import { AuthInput } from '../../components/auth/AuthInput';
import { AuthShell } from '../../components/auth/AuthShell';
import { ROUTES } from '../../constants/routes';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../hooks/useAuth';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';
import { loginSchema } from '../../validations/authSchemas';

export function LoginScreen({ navigation, route }) {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: route?.params?.identifier || '',
      password: '',
    },
  });

  async function onSubmit(values) {
    setSubmitting(true);
    setServerError(null);
    try {
      await login({
        identifier: values.identifier.trim(),
        password: values.password,
        rememberMe,
      });
    } catch (err) {
      const msg = extractApiError(err, 'Login failed. Verify your credentials.');
      setServerError(msg);
      if (err?.response?.status === 403 && msg.toLowerCase().includes('otp')) {
        navigation.navigate(ROUTES.OTP_VERIFICATION, {
          identifier: values.identifier.trim(),
          purpose: 'account_verification',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell onBack={navigation.canGoBack() ? () => navigation.goBack() : null}>
      <Text style={styles.heading}>Welcome Back!</Text>
      <Text style={styles.subheading}>Sign in to your AeroGreen account</Text>

      {serverError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{serverError}</Text>
        </View>
      ) : null}

      <Controller
        control={control}
        name="identifier"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder="Email or Phone"
            keyboardType="email-address"
            leftIcon={<User size={20} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.identifier?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, value } }) => (
          <AuthInput
            value={value}
            onChangeText={onChange}
            placeholder={t('auth.password')}
            secureTextEntry
            leftIcon={<Lock size={20} color="#2C3E34" strokeWidth={1.8} />}
            error={errors.password?.message}
          />
        )}
      />

      <View style={styles.optionsRow}>
        <AuthCheckbox
          checked={rememberMe}
          onToggle={setRememberMe}
          label={t('auth.rememberMe')}
        />
        <Pressable
          onPress={() => navigation.navigate(ROUTES.FORGOT_PASSWORD)}
          hitSlop={8}>
          <Text style={styles.forgotText}>{t('auth.forgotPassword')}</Text>
        </Pressable>
      </View>

      <AuthPrimaryButton
        title={t('auth.login')}
        onPress={handleSubmit(onSubmit)}
        loading={submitting}
      />

      <AuthOrDivider label="or" />

      <AuthOutlineButton
        title="Create New Account"
        onPress={() => navigation.navigate(ROUTES.SIGNUP)}
        icon={<UserPlus size={20} color="#146B3A" strokeWidth={1.9} />}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: '#113B26',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 15,
    color: '#5B6D62',
    marginTop: 4,
    marginBottom: 22,
  },
  errorBanner: {
    backgroundColor: colors.errorBg,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#F3C7C7',
  },
  errorBannerText: {
    ...typography.captionBold,
    color: colors.error,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 22,
  },
  forgotText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#146B3A',
  },
});

export default LoginScreen;
