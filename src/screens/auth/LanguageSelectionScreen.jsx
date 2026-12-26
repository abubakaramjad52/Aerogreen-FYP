import {feedback} from '../../utils/feedback';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AuthPrimaryButton } from '../../components/auth/AuthButtons';
import { AuthShell } from '../../components/auth/AuthShell';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/userService';
import { radii } from '../../theme';

const LANGUAGES = [
  {
    code: 'en',
    title: 'English',
    native: 'English (LTR)',
    desc: 'Standard English interface and agronomic terminology.',
  },
  {
    code: 'ur',
    title: 'Urdu',
    native: 'اردو (RTL)',
    desc: 'Urdu interface with right-to-left layout support.',
  },
];

export function LanguageSelectionScreen({ navigation }) {
  const { language, setLanguage } = useLanguage();
  const { isAuthenticated } = useAuth();

  async function handleSelect(code) {
    await setLanguage(code);
    if (isAuthenticated) {
      userService.updatePreferences({ language: code }).catch(() => {});
    }
    if (code === 'ur') {
      feedback.info(
        'Urdu Language Selected',
        'Text labels have switched to Urdu. Restart the app if your device requires a reload to mirror right-to-left layout.',
      );
    }
  }

  return (
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Select Language</Text>
      <Text style={styles.subheading}>
        Choose your preferred language for the AeroGreen app.
      </Text>

      {LANGUAGES.map(item => {
        const active = language === item.code;
        return (
          <Pressable
            key={item.code}
            onPress={() => handleSelect(item.code)}
            style={[styles.card, active && styles.cardActive]}>
            <View style={styles.textWrap}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.native}>{item.native}</Text>
              <Text style={styles.desc}>{item.desc}</Text>
            </View>
            <View style={[styles.checkCircle, active && styles.checkActive]}>
              {active ? (
                <Check size={16} color="#FFFFFF" strokeWidth={3} />
              ) : null}
            </View>
          </Pressable>
        );
      })}

      <AuthPrimaryButton
        title="Continue"
        onPress={() => navigation.goBack()}
        style={styles.continueBtn}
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
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.3,
    borderColor: '#CDD6D0',
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 14,
  },
  cardActive: {
    borderColor: '#146B3A',
    borderWidth: 1.8,
    backgroundColor: '#EEF6EF',
  },
  textWrap: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#113B26',
  },
  native: {
    fontSize: 14,
    fontWeight: '600',
    color: '#146B3A',
    marginTop: 2,
  },
  desc: {
    fontSize: 13,
    color: '#5B6D62',
    marginTop: 4,
    lineHeight: 18,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#B8C6BD',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkActive: {
    backgroundColor: '#146B3A',
    borderColor: '#146B3A',
  },
  continueBtn: {
    marginTop: 8,
  },
});

export default LanguageSelectionScreen;
