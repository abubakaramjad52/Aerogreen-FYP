import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Mail } from 'lucide-react-native';
import {
  AuthOrDivider,
  AuthOutlineButton,
  AuthPrimaryButton,
} from '../../components/auth/AuthButtons';
import { AuthInput } from '../../components/auth/AuthInput';
import { AuthShell } from '../../components/auth/AuthShell';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';

export function ForgotPasswordScreen({ navigation }) {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleRequestCode() {
    if (!identifier.trim()) {
      setError('Enter your registered email address or mobile number.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authService.forgotPassword(identifier.trim());
      navigation.navigate(ROUTES.RESET_PASSWORD, {
        identifier: identifier.trim(),
        infoMessage: res.message,
      });
    } catch (err) {
      setError(extractApiError(err, 'Unable to request password recovery right now.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Forgot Password?</Text>
      <Text style={styles.subheading}>
        Enter your registered email or mobile number to receive a 6-digit
        recovery code.
      </Text>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <AuthInput
        value={identifier}
        onChangeText={setIdentifier}
        placeholder="Registered Email or Phone"
        keyboardType="email-address"
        leftIcon={<Mail size={19} color="#2C3E34" strokeWidth={1.8} />}
      />

      <AuthPrimaryButton
        title="Send Recovery Code"
        onPress={handleRequestCode}
        loading={loading}
        style={styles.submitBtn}
      />

      <AuthOrDivider label="or" />

      <AuthOutlineButton
        title="Back to Login"
        onPress={() => navigation.goBack()}
        icon={<ArrowLeft size={19} color="#146B3A" strokeWidth={1.9} />}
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
    marginBottom: 22,
    lineHeight: 21,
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

export default ForgotPasswordScreen;
