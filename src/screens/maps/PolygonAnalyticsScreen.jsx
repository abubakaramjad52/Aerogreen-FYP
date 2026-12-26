import {feedback} from '../../utils/feedback';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InteractiveGisMap } from '../../components/maps/InteractiveGisMap';
import { AlertTriangle, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react-native';
import { LandCompositionChart } from '../../components/analytics/LandCompositionChart';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ErrorState, LoadingState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { analyticsService } from '../../services/analyticsService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError, formatCategoryLabel, formatDateShort } from '../../utils/formatters';
import { geoJsonPolygonToCoords, getRegionForCoords } from '../../utils/geometry';

function suitabilityTone(category) {
  if (category === 'Suitable') return 'success';
  if (category === 'Moderately Suitable') return 'warning';
  if (category === 'Unsuitable') return 'error';
  return 'neutral';
}

export function PolygonAnalyticsScreen({ navigation, route }) {
  const { runId, initialRun = null, geometry = null, editingFieldId = null } = route?.params || {};
  const [run, setRun] = useState(initialRun);
  const conditions = run?.crop_conditions;
  const [loading, setLoading] = useState(!initialRun);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState(null);
  const [showCoords, setShowCoords] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadOrPoll() {
      if (!runId) return;
      try {
        setPolling(true);
        const finalRun = await analyticsService.pollAnalysisRun(runId, {
          maxAttempts: 20,
          intervalMs: 1200,
          onUpdate: latest => {
            if (mounted) {
              setRun(latest);
              setLoading(false);
            }
          },
        });
        if (mounted && finalRun) {
          setRun(finalRun);
        }
      } catch (err) {
        if (mounted) {
          setError(extractApiError(err, 'Unable to load analysis report.'));
        }
      } finally {
        if (mounted) {
          setLoading(false);
          setPolling(false);
        }
      }
    }
    loadOrPoll();
    return () => {
      mounted = false;
    };
  }, [runId]);

  async function handleReanalyze() {
    const geom = run?.geometry_metrics?.geojson || geometry;
    if (!geom) return;
    setPolling(true);
    try {
      const next = await analyticsService.startAnalysisRun({
        geometry: geom,
        crop_conditions: conditions || route.params?.conditions || null,
        parcel_id: run?.parcel_id || editingFieldId || null,
        allow_demo_fallback: true,
      });
      setRun(next);
      const completed = await analyticsService.pollAnalysisRun(next.id, {
        onUpdate: setRun,
      });
      if (completed) setRun(completed);
    } catch (err) {
      feedback.error('Reanalysis Failed', extractApiError(err));
    } finally {
      setPolling(false);
    }
  }

  const metrics = run?.geometry_metrics || {};
  const coords = geoJsonPolygonToCoords(metrics.geojson || geometry);
  const previewRegion = getRegionForCoords(coords, 1.8);
  const dataQuality = run?.data_quality || {};

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Polygon Analytics"
        subtitle={
          run?.is_demonstration_data
            ? 'Includes Documented Demonstration Sample'
            : 'Authoritative PostGIS & Evidence Report'
        }
        onBack={() => navigation.goBack()}
        rightElement={
          <Pressable onPress={handleReanalyze} style={styles.reanalyzeBtn} disabled={polling}>
            <RefreshCw size={16} color={colors.primary} />
          </Pressable>
        }
      />

      {loading ? (
        <LoadingState message="Calculating spatial geometry & querying providers..." />
      ) : error ? (
        <ErrorState message={error} onRetry={handleReanalyze} />
      ) : !run ? (
        <ErrorState message="No analysis record found." />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {conditions && (
            <View style={styles.demoBanner}>
              <Text style={styles.demoBannerTitle}>Saved crop conditions</Text>
              <Text style={styles.demoBannerText}>
                {conditions.month} · {conditions.season} · {conditions.water} water · {conditions.hours} h sun
              </Text>
              <Text style={styles.demoBannerText}>
                Soil: {conditions.soil} · pH: {conditions.ph ?? 'Not entered'}
              </Text>
              <Text style={styles.demoBannerText}>Provider readings below are separate from your inputs. See crop details for applied rules.</Text>
            </View>
          )}
          {polling || ['queued', 'running'].includes(run.status) ? (
            <View style={styles.progressBanner}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.progressText}>
                Running background land-cover, soil & crop suitability analysis...
              </Text>
            </View>
          ) : null}

          {run.is_demonstration_data ? (
            <View style={styles.demoBanner}>
              <Text style={styles.demoBannerTitle}>Demonstration Reference Data Active</Text>
              <Text style={styles.demoBannerText}>
                Live external datasets were unavailable or unmapped for this area; displaying a
                documented ESA WorldCover / SoilGrids reference sample clearly separated from live feeds.
              </Text>
            </View>
          ) : null}

          {/* Prominent Constructed-Area Warning */}
          {run.constructed_area_detected ? (
            <View style={styles.warningCard}>
              <View style={styles.warningHead}>
                <AlertTriangle size={20} color={colors.error} />
                <Text style={styles.warningTitle}>
                  Constructed / Built-Up Area Detected ({Number(run.built_up_percentage || 0).toFixed(1)}%)
                </Text>
              </View>
              <Text style={styles.warningBody}>{run.constructed_warning_message}</Text>
            </View>
          ) : null}

          {/* Section A — Field Overview */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Section A — Field Overview</Text>
            {coords.length >= 3 ? (
              <View style={styles.miniMapWrap}>
                <InteractiveGisMap
                  style={styles.miniMap}
                  initialRegion={previewRegion}
                  layerMode="satellite"
                  fields={[
                    {
                      id: 'preview',
                      coords,
                      strokeColor: '#FFD166',
                      fillColor: '#218653',
                      fillOpacity: 0.38,
                    },
                  ]}
                  fitCoords={coords}
                  interactive={false}
                />
              </View>
            ) : null}

            <View style={styles.metricGrid}>
              <View style={styles.metricCell}>
                <Text style={styles.metricVal}>{Number(metrics.area_acres || 0).toFixed(3)}</Text>
                <Text style={styles.metricLbl}>Acres</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricVal}>{Number(metrics.area_hectares || 0).toFixed(3)}</Text>
                <Text style={styles.metricLbl}>Hectares</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricVal}>{Number(metrics.area_kanals || 0).toFixed(2)}</Text>
                <Text style={styles.metricLbl}>Kanals</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricVal}>{Number(metrics.area_marlas || 0).toFixed(1)}</Text>
                <Text style={styles.metricLbl}>Marlas</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricVal}>{Math.round(metrics.area_sqm || 0).toLocaleString()}</Text>
                <Text style={styles.metricLbl}>Sq. Meters (m²)</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricVal}>{Math.round(metrics.perimeter_m || 0).toLocaleString()} m</Text>
                <Text style={styles.metricLbl}>
                  Perimeter ({Number(metrics.perimeter_km || 0).toFixed(2)} km)
                </Text>
              </View>
            </View>

            <Text style={styles.metaText}>
              Centroid: {metrics.centroid?.latitude}, {metrics.centroid?.longitude} · Vertices:{' '}
              {metrics.vertex_count} · Engine: {metrics.calculation_engine}
            </Text>
            <Text style={styles.disclaimerSmall}>{metrics.unit_conversion_convention}</Text>

            <Pressable onPress={() => setShowCoords(prev => !prev)} style={styles.expandRow}>
              <Text style={styles.expandText}>
                {showCoords ? 'Hide' : 'Show'} Vertex Coordinates & Segment Lengths
              </Text>
              {showCoords ? (
                <ChevronUp size={16} color={colors.primary} />
              ) : (
                <ChevronDown size={16} color={colors.primary} />
              )}
            </Pressable>

            {showCoords ? (
              <View style={styles.coordBox}>
                {(metrics.vertices || []).map((v, i) => (
                  <Text key={i} style={styles.coordLine}>
                    V{v.index}: {v.latitude}, {v.longitude}
                    {metrics.segment_lengths_m?.[i] != null
                      ? `  (Edge ${i + 1}: ${metrics.segment_lengths_m[i]} m)`
                      : ''}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>

          {/* Section B — Land Composition */}
          <Card style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.sectionTitle}>Section B — Land Composition</Text>
              <Pressable
                onPress={() => navigation.navigate(ROUTES.LAND_ANALYSIS, { analysis: run })}>
                <Text style={styles.linkText}>Full Report</Text>
              </Pressable>
            </View>
            <LandCompositionChart items={run.land_cover || []} />
            {dataQuality.resolution_warning ? (
              <Text style={styles.warnNote}>{dataQuality.resolution_warning}</Text>
            ) : null}
          </Card>

          {/* Section C — Environmental Properties */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Section C — Environmental & Soil Evidence</Text>
            {(run.environmental_observations || []).map((obs, idx) => (
              <View key={`${obs.parameter_key}-${idx}`} style={styles.envRow}>
                <View style={styles.flex}>
                  <Text style={styles.envLabel}>{obs.label}</Text>
                  <Text style={styles.envSource}>
                    {obs.source_name}
                    {obs.depth_interval ? ` · ${obs.depth_interval}` : ''}
                  </Text>
                </View>
                <View style={styles.envRight}>
                  <Text style={styles.envVal}>
                    {obs.value_numeric != null
                      ? `${obs.value_numeric}${obs.unit ? ` ${obs.unit}` : ''}`
                      : obs.value_text || 'Unavailable'}
                  </Text>
                  <StatusBadge
                    label={formatCategoryLabel(obs.observation_type)}
                    tone={obs.is_available ? 'info' : 'neutral'}
                  />
                </View>
              </View>
            ))}
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Explore another plan</Text>
            {run.crop_conditions && ['completed','partial'].includes(run.status) ? (
              <Button title="Try What-If" onPress={() => navigation.push(ROUTES.WHAT_IF, {
                analysisId: run.id, baseline: run.crop_conditions, demo: run.is_demonstration_data,
              })} />
            ) : (
              <Text style={styles.demoBannerText}>Use Crop Conditions on the map and wait for a completed or partial report.</Text>
            )}
            <Button title="Saved scenarios" variant="ghost" onPress={() => navigation.push(ROUTES.SCENARIO_HISTORY)} />
          </Card>

          {/* Section D — Preliminary Crop Suitability */}
          <Card style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.sectionTitle}>Section D — Preliminary Crop Suitability</Text>
              <Pressable
                onPress={() => navigation.navigate(ROUTES.CROP_SUITABILITY, { analysis: run })}>
                <Text style={styles.linkText}>All {run.crop_suitability?.length || 0}</Text>
              </Pressable>
            </View>
            {(run.crop_suitability || []).slice(0, 6).map(item => (
              <View key={item.crop_id} style={styles.cropRow}>
                <View style={styles.cropHeader}>
                  <Text style={styles.cropName}>{item.crop_name}</Text>
                  <View style={styles.cropBadges}>
                    {item.preliminary_score != null ? (
                      <Text style={styles.scoreText}>{Math.round(item.preliminary_score)}/100</Text>
                    ) : null}
                    <StatusBadge
                      label={item.suitability_category}
                      tone={suitabilityTone(item.suitability_category)}
                    />
                  </View>
                </View>
                <Text style={styles.cropReason}>{item.reasoning}</Text>
                {item.limiting_factors?.length > 0 ? (
                  <Text style={styles.limitText}>Limiting: {item.limiting_factors[0]}</Text>
                ) : null}
              </View>
            ))}
          </Card>

          {/* Section E — Data Quality & Limitations */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Section E — Data Quality & Provenance</Text>
            <Text style={styles.metaText}>
              Analysis Status: {run.status.toUpperCase()} · Completed:{' '}
              {formatDateShort(run.completed_at || run.created_at)}
            </Text>
            {dataQuality.sources?.length > 0 ? (
              <Text style={styles.metaText}>Sources: {dataQuality.sources.join('; ')}</Text>
            ) : null}
            {dataQuality.uncertainty_note ? (
              <Text style={styles.metaText}>{dataQuality.uncertainty_note}</Text>
            ) : null}
            <Text style={styles.disclaimerSmall}>
              {dataQuality.disclaimer ||
                'Preliminary agricultural planning guidance only. Modelled soil estimates are not equivalent to laboratory testing.'}
            </Text>
          </Card>

          {/* Section F — Actions */}
          <View style={styles.actionStack}>
            {!run.parcel_id ? (
              <Button
                title="Save Field to PostgreSQL"
                onPress={() =>
                  navigation.navigate(ROUTES.SAVE_FIELD, {
                    geometry: metrics.geojson || geometry,
                    metrics,
                    analysisId: run.id,
                  })
                }
              />
            ) : null}
            <Button
              title="Return to Map"
              variant="outline"
              onPress={() => navigation.goBack()}
              style={styles.mtMd}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  reanalyzeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.softGreen,
    padding: spacing.md,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  progressText: { ...typography.captionBold, color: colors.primary, marginLeft: spacing.sm, flex: 1 },
  demoBanner: {
    backgroundColor: colors.infoBg,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#C5DCEF',
  },
  demoBannerTitle: { ...typography.captionBold, color: colors.info },
  demoBannerText: { ...typography.caption, color: colors.textPrimary, marginTop: 2 },
  warningCard: {
    backgroundColor: colors.errorBg,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.error,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  warningHead: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  warningTitle: { ...typography.subtitle, color: colors.error, marginLeft: spacing.sm, flex: 1 },
  warningBody: { ...typography.caption, color: colors.textPrimary },
  sectionCard: { marginBottom: spacing.lg },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  linkText: { ...typography.captionBold, color: colors.secondary },
  miniMapWrap: {
    height: 150,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniMap: { flex: 1 },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  metricCell: {
    width: '48.5%',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
    marginBottom: spacing.sm,
  },
  metricVal: { ...typography.h3, color: colors.textPrimary },
  metricLbl: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  metaText: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  disclaimerSmall: { ...typography.micro, color: colors.textSecondary, fontStyle: 'italic', marginTop: 4 },
  expandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  expandText: { ...typography.captionBold, color: colors.primary },
  coordBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: radii.sm,
  },
  coordLine: { ...typography.micro, color: colors.textPrimary, marginBottom: 2 },
  warnNote: { ...typography.caption, color: '#8B5E13', marginTop: spacing.sm },
  envRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  flex: { flex: 1, marginRight: spacing.sm },
  envLabel: { ...typography.bodyMedium, color: colors.textPrimary },
  envSource: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  envRight: { alignItems: 'flex-end' },
  envVal: { ...typography.subtitle, color: colors.primary, marginBottom: 4 },
  cropRow: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cropHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cropName: { ...typography.subtitle, color: colors.textPrimary },
  cropBadges: { flexDirection: 'row', alignItems: 'center' },
  scoreText: { ...typography.captionBold, color: colors.primary, marginRight: spacing.xs },
  cropReason: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  limitText: { ...typography.micro, color: colors.error, marginTop: 4 },
  actionStack: { marginTop: spacing.xs },
  mtMd: { marginTop: spacing.md },
});

export default PolygonAnalyticsScreen;
