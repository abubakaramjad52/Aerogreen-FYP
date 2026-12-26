import {feedback} from '../../utils/feedback';
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthPrimaryButton } from '../../components/auth/AuthButtons';
import { AuthShell } from '../../components/auth/AuthShell';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';

export function OTPVerificationScreen({ navigation, route }) {
  const identifier = route?.params?.identifier || '';
  const purpose = route?.params?.purpose || 'account_verification';
  const devNotice = route?.params?.devNotice || null;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState(null);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function handleChange(index, value) {
    const clean = value.replace(/\D/g, '');
    if (clean.length > 1) {
      const split = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      split.forEach((d, idx) => {
        next[idx] = d;
      });
      setDigits(next);
      inputRefs.current[Math.min(split.length, 5)]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyPress(index, e) {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerify() {
    const code = digits.join('');
    if (code.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await authService.verifyOtp({ identifier, otp_code: code, purpose });
      feedback.success(
        'Account Verified',
        'Your AeroGreen account is verified. Please sign in with your credentials.',
        [
          {
            text: 'Proceed to Login',
            onPress: () =>
              navigation.reset({
                index: 0,
                routes: [{ name: ROUTES.LOGIN, params: { identifier } }],
              }),
          },
        ],
      );
    } catch (err) {
      setError(extractApiError(err, 'Invalid or expired verification code.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0) {
      return;
    }
    setResending(true);
    setError(null);
    try {
      const res = await authService.resendOtp({ identifier, purpose });
      setCooldown(res.cooldown_seconds || 60);
      feedback.info('Code Issued', res.message || 'A new 6-digit code was issued.');
    } catch (err) {
      setError(extractApiError(err, 'Could not resend code right now.'));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Verify Account</Text>
      <Text style={styles.subheading}>
        Enter the 6-digit code issued for{' '}
        <Text style={styles.bold}>{identifier || 'your account'}</Text>
      </Text>

      {devNotice ? (
        <View style={styles.devBox}>
          <Text style={styles.devText}>{devNotice}</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.otpRow}>
        {digits.map((digit, index) => (
          <TextInput
            key={index}
            ref={el => {
              inputRefs.current[index] = el;
            }}
            value={digit}
            onChangeText={val => handleChange(index, val)}
            onKeyPress={e => handleKeyPress(index, e)}
            keyboardType="number-pad"
            maxLength={6}
            style={[styles.otpBox, digit && styles.otpBoxFilled]}
            textAlign="center"
          />
        ))}
      </View>

      <AuthPrimaryButton
        title="Verify Code"
        onPress={handleVerify}
        loading={submitting}
      />

      <Pressable
        onPress={handleResend}
        disabled={cooldown > 0 || resending}
        style={styles.resendWrap}
        hitSlop={8}>
        <Text style={[styles.resendText, cooldown > 0 && styles.resendDisabled]}>
          {cooldown > 0
            ? `Resend code in ${cooldown}s`
            : 'Resend Verification Code'}
        </Text>
      </Pressable>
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
    marginBottom: 22,
    lineHeight: 21,
  },
  bold: {
    fontWeight: '700',
    color: '#113B26',
  },
  devBox: {
    backgroundColor: '#EAF3FA',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#CBE0F2',
  },
  devText: {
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
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  otpBox: {
    width: 48,
    height: 56,
    borderRadius: radii.lg,
    borderWidth: 1.4,
    borderColor: '#CDD6D0',
    backgroundColor: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    color: '#113B26',
  },
  otpBoxFilled: {
    borderColor: '#146B3A',
    backgroundColor: '#F4FAF5',
  },
  resendWrap: {
    alignItems: 'center',
    marginTop: 20,
  },
  resendText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#146B3A',
  },
  resendDisabled: {
    color: '#7A8B81',
    fontWeight: '500',
  },
});

export default OTPVerificationScreen;
