import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LandCompositionChart } from '../../components/analytics/LandCompositionChart';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { EmptyState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { colors, spacing, typography } from '../../theme';
import { formatCategoryLabel } from '../../utils/formatters';

export function LandAnalysisScreen({ navigation, route }) {
  const analysis = route?.params?.analysis || null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Land-Cover & Soil Report"
        subtitle="Detailed dataset provenance & limitations"
        onBack={() => navigation.goBack()}
      />
      {!analysis ? (
        <EmptyState
          title="No Land Analysis Selected"
          description="Draw a polygon on the GIS Map and run Land Analysis to inspect land cover, constructed area, and modelled soil evidence."
          actionLabel="Open GIS Map"
          onAction={() => navigation.navigate(ROUTES.MAP_SCREEN)}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Card style={styles.card}>
            <Text style={styles.title}>Land-Cover Distribution</Text>
            <LandCompositionChart items={analysis.land_cover || []} />
            {analysis.land_cover?.[0] ? (
              <View style={styles.metaBox}>
                <Text style={styles.meta}>Dataset: {analysis.land_cover[0].source_dataset}</Text>
                <Text style={styles.meta}>
                  Date: {analysis.land_cover[0].dataset_date || '—'} · Resolution:{' '}
                  {analysis.land_cover[0].spatial_resolution_m
                    ? `${analysis.land_cover[0].spatial_resolution_m}m`
                    : '—'}
                </Text>
                <Text style={styles.meta}>{analysis.land_cover[0].uncertainty_note}</Text>
              </View>
            ) : null}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.title}>Environmental & Soil Observations</Text>
            {(analysis.environmental_observations || []).map((obs, i) => (
              <View key={i} style={styles.obsCard}>
                <View style={styles.obsRow}>
                  <Text style={styles.obsLabel}>{obs.label}</Text>
                  <StatusBadge
                    label={formatCategoryLabel(obs.observation_type)}
                    tone={obs.is_available ? 'info' : 'neutral'}
                  />
                </View>
                <Text style={styles.obsValue}>
                  {obs.value_numeric != null
                    ? `${obs.value_numeric} ${obs.unit || ''}`
                    : obs.value_text || 'Unavailable'}
                </Text>
                <Text style={styles.obsMeta}>
                  Source: {obs.source_name}
                  {obs.depth_interval ? ` · Depth: ${obs.depth_interval}` : ''}
                  {obs.reference_period ? ` · Ref: ${obs.reference_period}` : ''}
                </Text>
                {obs.limitations ? <Text style={styles.obsLimit}>{obs.limitations}</Text> : null}
              </View>
            ))}
          </Card>

          <Button title="Back to Map" variant="outline" onPress={() => navigation.goBack()} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  title: { ...typography.h3, color: colors.primary, marginBottom: spacing.md },
  metaBox: { marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  meta: { ...typography.caption, color: colors.textSecondary, marginBottom: 4 },
  obsCard: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  obsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  obsLabel: { ...typography.subtitle, color: colors.textPrimary, flex: 1, marginRight: spacing.sm },
  obsValue: { ...typography.h3, color: colors.primary, marginVertical: 4 },
  obsMeta: { ...typography.micro, color: colors.textSecondary },
  obsLimit: { ...typography.micro, color: colors.textSecondary, fontStyle: 'italic', marginTop: 2 },
});

export default LandAnalysisScreen;
