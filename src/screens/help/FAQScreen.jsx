import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { colors, spacing, typography } from '../../theme';

const FAQS = [
  {
    q: 'Are drawn polygons legally valid land ownership boundaries?',
    a: 'No. Drawn polygons are agricultural planning boundaries only and never replace official revenue department (Patwari / Arazi) cadastral surveys.',
  },
  {
    q: 'Which Kanal and Marla conversion does AeroGreen use?',
    a: 'AeroGreen uses the standard Pakistan agricultural revenue convention: 1 Acre = 8 Kanals = 160 Marlas (1 Marla = 272.25 sq ft = 25.2929 m²).',
  },
  {
    q: 'Can SoilGrids estimates replace laboratory soil testing?',
    a: 'No. ISRIC SoilGrids v2.0 provides 250m modelled estimates. Always conduct a laboratory soil test for salinity (EC), pH, and NPK fertilizer dosing.',
  },
  {
    q: 'What happens to old boundaries when I edit a field?',
    a: 'AeroGreen never overwrites historical geometry. Every boundary edit creates a new version (v2, v3, ...) in PostgreSQL/PostGIS while keeping prior versions intact.',
  },
  {
    q: 'Where do I find my 6-digit OTP code during local FYP evaluation?',
    a: 'In development mode (DEV_OTP_CONSOLE_ENABLED=true), the backend prints the generated 6-digit OTP directly in the FastAPI server console. This mode is disabled in production.',
  },
];

export function FAQScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Frequently Asked Questions" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {FAQS.map((item, idx) => (
          <Card key={idx} style={styles.card}>
            <Text style={styles.q}>{item.q}</Text>
            <Text style={styles.a}>{item.a}</Text>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.md },
  q: { ...typography.subtitle, color: colors.primary, marginBottom: spacing.xs },
  a: { ...typography.body, color: colors.textSecondary },
});

export default FAQScreen;
