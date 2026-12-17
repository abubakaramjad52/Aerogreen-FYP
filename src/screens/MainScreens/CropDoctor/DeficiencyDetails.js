import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCropDoctorReferenceImage } from '../../../AppImages';
import { Card } from '../../../components/common/Card';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { colors, radii, spacing, typography } from '../../../theme';
import { formatCategoryLabel } from '../../../utils/formatters';

export function DeficiencyDetails({ navigation, route }) {
  const deficiency = route?.params?.deficiency;
  if (!deficiency) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={deficiency.name}
        subtitle={`Element ${deficiency.nutrient_symbol} · Nutrient Deficiency`}
        onBack={() => navigation.goBack()}
        dark
      />
      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroWrap}>
          <Image
            source={getCropDoctorReferenceImage(deficiency.image_key)}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.symbolBadge}>
            <Text style={styles.symbolText}>{deficiency.nutrient_symbol}</Text>
          </View>
        </View>

        <Card style={styles.card}>
          <StatusBadge
            label={`Non-Infectious · ${formatCategoryLabel(deficiency.mobility_class)} Nutrient`}
            tone="warning"
            style={styles.mbSm}
          />
          <Text style={styles.title}>{deficiency.name}</Text>
          <Text style={styles.zone}>Primary Leaf Zone: {deficiency.primary_leaf_zone}</Text>
          <Text style={styles.desc}>{deficiency.short_description}</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Diagnostic Leaf Symptoms</Text>
          {(deficiency.symptoms || []).map((s, i) => (
            <Text key={i} style={styles.bullet}>
              • {s}
            </Text>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Common Soil &amp; Agronomic Causes</Text>
          {(deficiency.causes || []).map((c, i) => (
            <Text key={i} style={styles.bullet}>
              • {c}
            </Text>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Recommended Next Steps</Text>
          {(deficiency.recommended_next_steps || []).map((r, i) => (
            <Text key={i} style={styles.bullet}>
              {i + 1}. {r}
            </Text>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Preventive Soil Management</Text>
          {(deficiency.preventive_guidance || []).map((p, i) => (
            <Text key={i} style={styles.bullet}>
              • {p}
            </Text>
          ))}
          <Text style={styles.source}>Reference: {deficiency.reference_source}</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  bodyScroll: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  heroWrap: {
    position: 'relative',
    height: 200,
    borderRadius: radii.xl,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  heroImage: { width: '100%', height: '100%' },
  symbolBadge: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: { ...typography.h3, color: colors.white },
  card: { marginBottom: spacing.lg },
  mbSm: { marginBottom: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary },
  zone: { ...typography.captionBold, color: '#8B5E13', marginTop: 4 },
  desc: { ...typography.body, color: colors.textPrimary, marginTop: spacing.sm },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  bullet: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.xs + 2 },
  source: { ...typography.micro, color: colors.textSecondary, marginTop: spacing.sm },
});

export default DeficiencyDetails;
