import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Globe, MapPin, ScanSearch, Sprout, UserPlus } from 'lucide-react-native';
import {
  AuthOrDivider,
  AuthOutlineButton,
  AuthPrimaryButton,
} from '../../components/auth/AuthButtons';
import { AuthShell } from '../../components/auth/AuthShell';
import { ROUTES } from '../../constants/routes';
import { useLanguage } from '../../context/LanguageContext';
import { radii } from '../../theme';

const HIGHLIGHTS = [
  {
    icon: MapPin,
    title: 'GIS Field Mapping & Suitability',
    desc: 'Trace polygons over satellite maps with PostGIS area and crop suitability guidance.',
  },
  {
    icon: ScanSearch,
    title: 'AI Crop Doctor Diagnostics',
    desc: 'Capture or upload plant images to explore diseases and nutrient deficiencies.',
  },
  {
    icon: Sprout,
    title: 'Weather, Mandi & Farm Operations',
    desc: 'Track crop seasons, tasks, kitchen gardening, and regional mandi market rates.',
  },
];

export function WelcomeScreen({ navigation }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <AuthShell
      topRight={
        <Pressable
          onPress={() => setLanguage(language === 'en' ? 'ur' : 'en')}
          style={styles.langPill}
          hitSlop={8}>
          <Globe size={14} color="#FFFFFF" />
          <Text style={styles.langText}>
            {language === 'en' ? 'اردو' : 'English'}
          </Text>
        </Pressable>
      }>
      <Text style={styles.heading}>Welcome to AeroGreen</Text>
      <Text style={styles.subheading}>{t('auth.welcomeSubtitle')}</Text>

      <View style={styles.features}>
        {HIGHLIGHTS.map(item => {
          const Icon = item.icon;
          return (
            <View key={item.title} style={styles.featureRow}>
              <View style={styles.iconCircle}>
                <Icon size={19} color="#146B3A" strokeWidth={2} />
              </View>
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureDesc}>{item.desc}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <AuthPrimaryButton
        title={t('auth.login')}
        onPress={() => navigation.navigate(ROUTES.LOGIN)}
      />

      <AuthOrDivider label="or" />

      <AuthOutlineButton
        title="Create New Account"
        onPress={() => navigation.navigate(ROUTES.SIGNUP)}
        icon={<UserPlus size={20} color="#146B3A" strokeWidth={1.9} />}
      />

      <Pressable
        onPress={() => navigation.navigate(ROUTES.LANGUAGE_SELECTION)}
        style={styles.linkBtn}
        hitSlop={8}>
        <Text style={styles.linkText}>Language &amp; Regional Preferences</Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 44, 24, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.round,
  },
  langText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 6,
  },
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
    marginBottom: 18,
    lineHeight: 20,
  },
  features: {
    marginBottom: 20,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.lg,
    borderWidth: 1.1,
    borderColor: '#DCE4DE',
    padding: 13,
    marginBottom: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#E7F3E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#113B26',
  },
  featureDesc: {
    fontSize: 12.5,
    color: '#5B6D62',
    marginTop: 2,
    lineHeight: 17.5,
  },
  linkBtn: {
    alignItems: 'center',
    marginTop: 14,
  },
  linkText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#146B3A',
  },
});

export default WelcomeScreen;
