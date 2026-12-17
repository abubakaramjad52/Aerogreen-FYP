import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCropDoctorReferenceImage } from '../../../AppImages';
import { Card } from '../../../components/common/Card';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { colors, radii, spacing, typography } from '../../../theme';
import { formatCategoryLabel } from '../../../utils/formatters';

export function DiseaseDetails({ navigation, route }) {
  const disease = route?.params?.disease;
  if (!disease) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title={disease.name}
        subtitle={disease.scientific_name || 'Plant Disease Reference'}
        onBack={() => navigation.goBack()}
        dark
      />
      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroWrap}>
          <Image
            source={getCropDoctorReferenceImage(disease.image_key)}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </View>

        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <StatusBadge
              label={`Infectious · ${formatCategoryLabel(disease.pathogen_type)}`}
              tone="error"
            />
          </View>
          <Text style={styles.title}>{disease.name}</Text>
          {disease.scientific_name ? (
            <Text style={styles.sciName}>{disease.scientific_name}</Text>
          ) : null}
          <Text style={styles.desc}>{disease.short_description}</Text>

          <Text style={styles.meta}>
            Commonly Affected Crops: {(disease.affected_crops || []).join(', ')}
          </Text>
          <Text style={styles.meta}>
            Affected Plant Parts: {(disease.affected_parts || []).join(', ')}
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Key Visible Symptoms</Text>
          {(disease.symptoms || []).map((s, i) => (
            <Text key={i} style={styles.bullet}>
              • {s}
            </Text>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Causes &amp; Favorable Conditions</Text>
          {(disease.causes || []).map((c, i) => (
            <Text key={i} style={styles.bullet}>
              • {c}
            </Text>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Recommended Next Steps</Text>
          {(disease.recommended_next_steps || []).map((r, i) => (
            <Text key={i} style={styles.bullet}>
              {i + 1}. {r}
            </Text>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Preventive Practices</Text>
          {(disease.preventive_guidance || []).map((p, i) => (
            <Text key={i} style={styles.bullet}>
              • {p}
            </Text>
          ))}
          <Text style={styles.source}>Reference: {disease.reference_source}</Text>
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
    height: 200,
    borderRadius: radii.xl,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  heroImage: { width: '100%', height: '100%' },
  card: { marginBottom: spacing.lg },
  rowBetween: { flexDirection: 'row', marginBottom: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary },
  sciName: { ...typography.caption, fontStyle: 'italic', color: colors.textSecondary, marginTop: 2 },
  desc: { ...typography.body, color: colors.textPrimary, marginVertical: spacing.sm },
  meta: { ...typography.captionBold, color: colors.primary, marginTop: 4 },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  bullet: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.xs + 2 },
  source: { ...typography.micro, color: colors.textSecondary, marginTop: spacing.sm },
});

export default DiseaseDetails;
