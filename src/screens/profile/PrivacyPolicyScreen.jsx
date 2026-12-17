import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { colors, spacing, typography } from '../../theme';

export function PrivacyPolicyScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Privacy Policy" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <Text style={styles.title}>AeroGreen Privacy & Security Standards</Text>
          <Text style={styles.body}>
            • Credential Protection: Passwords are hashed using Argon2id on the Python backend. JWT
            tokens are stored in native Android Keystore / iOS Keychain and rotated on refresh.
          </Text>
          <Text style={styles.body}>
            • Data Isolation: Every parcel, boundary version, analysis run, task, crop season, and
            notification is scoped to the authenticated user&apos;s account in PostgreSQL.
          </Text>
          <Text style={styles.body}>
            • Minimal Collection: AeroGreen does not request CNIC numbers, financial credentials, or
            exact residential addresses.
          </Text>
          <Text style={styles.body}>
            • Geospatial Disclaimers: Mapped field boundaries are planning polygons, not legal land
            titles. Modelled soil and preliminary crop suitability outputs are advisory only.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  card: { padding: spacing.xl },
  title: { ...typography.h3, color: colors.primary, marginBottom: spacing.md },
  body: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.md },
});

export default PrivacyPolicyScreen;
