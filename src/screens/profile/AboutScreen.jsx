import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { APP_VERSION } from '../../config/env';
import { colors, spacing, typography } from '../../theme';

export function AboutScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="About AeroGreen" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <View style={styles.logoWrap}>
            <BrandLogo size={52} />
          </View>
          <Text style={styles.version}>Version {APP_VERSION} (FYP 40% Milestone)</Text>
          <Text style={styles.body}>
            AeroGreen is a full-stack Smart Agriculture Mobile Platform engineered with React Native
            CLI, FastAPI (Python), PostgreSQL, and PostGIS.
          </Text>
          <Text style={styles.sub}>Key Implemented Modules</Text>
          <Text style={styles.item}>• Secure JWT Authentication, OTP Verification & Password Recovery</Text>
          <Text style={styles.item}>• Interactive GIS Map with Polygon Drawing & PostGIS Validation</Text>
          <Text style={styles.item}>• Parcel Persistence & Non-Destructive Boundary Versioning</Text>
          <Text style={styles.item}>• Evidence-Based Land-Cover, Constructed-Area & Soil Analysis</Text>
          <Text style={styles.item}>• Transparent Rule-Based Preliminary Crop Suitability Engine</Text>
          <Text style={styles.item}>• Weather Forecast, Crop Seasons, Tasks & In-App Notifications</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  card: { padding: spacing.xl },
  logoWrap: { marginBottom: spacing.md },
  version: { ...typography.captionBold, color: colors.secondary, marginBottom: spacing.md },
  body: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.lg },
  sub: { ...typography.subtitle, color: colors.primary, marginBottom: spacing.sm },
  item: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xs },
});

export default AboutScreen;
