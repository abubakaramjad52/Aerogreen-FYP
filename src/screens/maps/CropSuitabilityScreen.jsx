import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { LoadingState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { fieldService } from '../../services/fieldService';
import { colors, spacing, typography } from '../../theme';

function badgeTone(cat) {
  if (cat === 'Suitable') return 'success';
  if (cat === 'Moderately Suitable') return 'warning';
  if (cat === 'Unsuitable') return 'error';
  return 'neutral';
}

export function CropSuitabilityScreen({ navigation, route }) {
  const analysis = route?.params?.analysis || null;
  const [referenceCrops, setReferenceCrops] = useState([]);
  const [loading, setLoading] = useState(!analysis);

  useEffect(() => {
    if (!analysis) {
      fieldService
        .listCrops()
        .then(setReferenceCrops)
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [analysis]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Preliminary Crop Suitability"
        subtitle={analysis ? 'Rule-based polygon evaluation' : 'Pakistani Crop Agronomic Reference'}
        onBack={() => navigation.goBack()}
      />

      {loading ? (
        <LoadingState message="Loading crop reference database..." />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card style={styles.noticeCard}>
            <Text style={styles.noticeText}>
              Preliminary planning guidance. Farmer inputs use experimental rules where references exist. Results
              do not guarantee yield or replace laboratory soil testing and agronomic inspection.
            </Text>
          </Card>

          {analysis
            ? (analysis.crop_suitability || []).map(item => (
                <Card key={item.crop_id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cropName}>{item.crop_name}</Text>
                    <StatusBadge
                      label={
                        item.preliminary_score != null
                          ? `${item.suitability_category} (${Math.round(item.preliminary_score)}%)`
                          : item.suitability_category
                      }
                      tone={badgeTone(item.suitability_category)}
                    />
                  </View>
                  <Text style={styles.body}>{item.reasoning}</Text>
                  {item.supporting_factors?.length > 0 ? (
                    <View style={styles.group}>
                      <Text style={styles.groupTitle}>Supporting Factors</Text>
                      {item.supporting_factors.map((f, i) => (
                        <Text key={i} style={styles.goodItem}>
                          + {f}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {item.limiting_factors?.length > 0 ? (
                    <View style={styles.group}>
                      <Text style={styles.groupTitle}>Limiting Factors</Text>
                      {item.limiting_factors.map((f, i) => (
                        <Text key={i} style={styles.badItem}>
                          - {f}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {item.missing_information?.length > 0 ? (
                    <View style={styles.group}>
                      <Text style={styles.groupTitle}>Missing / Unverified Inputs</Text>
                      {item.missing_information.map((m, i) => (
                        <Text key={i} style={styles.mutedItem}>
                          • {m}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {item.recommended_next_assessment ? (
                    <Text style={styles.nextStep}>Next Step: {item.recommended_next_assessment}</Text>
                  ) : null}
                </Card>
              ))
            : referenceCrops.map(crop => (
                <Card key={crop.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cropName}>
                      {crop.name_en} {crop.name_ur ? `(${crop.name_ur})` : ''}
                    </Text>
                    <StatusBadge label={crop.growing_season} tone="info" />
                  </View>
                  <Text style={styles.body}>{crop.description}</Text>
                  {crop.requirement ? (
                    <View style={styles.group}>
                      <Text style={styles.mutedItem}>
                        Optimal Temp: {crop.requirement.temp_opt_min_c}–{crop.requirement.temp_opt_max_c}°C ·
                        Soil pH: {crop.requirement.ph_opt_min}–{crop.requirement.ph_opt_max}
                      </Text>
                      <Text style={styles.mutedItem}>
                        Preferred Soils: {(crop.requirement.suitable_soil_textures || []).join(', ')}
                      </Text>
                      <Text style={styles.mutedItem}>
                        Reference: {crop.requirement.reference_source}
                      </Text>
                    </View>
                  ) : null}
                </Card>
              ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  noticeCard: { backgroundColor: colors.softGreen, marginBottom: spacing.lg },
  noticeText: { ...typography.caption, color: colors.primary },
  card: { marginBottom: spacing.md },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cropName: { ...typography.h3, color: colors.textPrimary, flex: 1, marginRight: spacing.sm },
  body: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xs },
  group: { marginTop: spacing.xs },
  groupTitle: { ...typography.captionBold, color: colors.textPrimary, marginBottom: 2 },
  goodItem: { ...typography.caption, color: colors.secondary },
  badItem: { ...typography.caption, color: colors.error },
  mutedItem: { ...typography.caption, color: colors.textSecondary },
  nextStep: { ...typography.captionBold, color: colors.info, marginTop: spacing.sm },
});

export default CropSuitabilityScreen;
