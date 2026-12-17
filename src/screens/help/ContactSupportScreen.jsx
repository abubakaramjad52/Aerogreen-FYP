import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { colors, spacing, typography } from '../../theme';

export function ContactSupportScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Support Information" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <StatusBadge label="Live Ticketing Not Configured" tone="warning" style={styles.mbMd} />
          <Text style={styles.title}>AeroGreen FYP Support Notice</Text>
          <Text style={styles.body}>
            An automated helpdesk / support ticket backend is not configured in this 40% university
            evaluation build. Rather than simulating fake ticket submission confirmations, this screen
            clearly reports that limitation.
          </Text>
          <Text style={styles.body}>
            For technical troubleshooting during evaluation (backend URL, PostgreSQL/PostGIS setup,
            or Android emulator networking), refer to the project README.md and EVALUATION_GUIDE.md.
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
  mbMd: { marginBottom: spacing.md },
  title: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  body: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
});

export default ContactSupportScreen;
