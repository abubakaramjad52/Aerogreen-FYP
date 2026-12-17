import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { colors, spacing, typography } from '../../theme';

export function ServiceDetailsScreen({ navigation, route }) {
  const service = route?.params?.service || {
    title: 'Planned Service',
    status: 'Planned',
    desc: 'This service is part of the full AeroGreen roadmap beyond the 40% evaluation milestone.',
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title={service.title} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <StatusBadge label={service.status} tone="info" style={styles.mbMd} />
          <Text style={styles.title}>{service.title}</Text>
          <Text style={styles.body}>{service.desc}</Text>
          <Text style={styles.body}>
            This module is intentionally marked as out-of-scope for the 40% evaluation milestone so
            AeroGreen never displays simulated orders, fake bookings, or unverified third-party
            transactions.
          </Text>
          <Button title="Return to Services" variant="outline" onPress={() => navigation.goBack()} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  mbMd: { marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.sm },
  body: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
});

export default ServiceDetailsScreen;
