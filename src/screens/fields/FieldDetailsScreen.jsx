import {feedback} from '../../utils/feedback';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { InteractiveGisMap } from '../../components/maps/InteractiveGisMap';
import { CalendarPlus, Compass, Edit3, History, MapPin, Trash2 } from 'lucide-react-native';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ErrorState, LoadingState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { analyticsService } from '../../services/analyticsService';
import { fieldService } from '../../services/fieldService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError, formatDateShort } from '../../utils/formatters';
import { geoJsonPolygonToCoords, getRegionForCoords } from '../../utils/geometry';

export function FieldDetailsScreen({ navigation, route }) {
  const { fieldId } = route.params;
  const [field, setField] = useState(null);
  const [versions, setVersions] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [seasons, setSeasons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [f, v, a, s] = await Promise.all([
        fieldService.getField(fieldId),
        fieldService.listBoundaryVersions(fieldId),
        fieldService.listFieldAnalyses(fieldId),
        fieldService.listSeasons({ parcel_id: fieldId }),
      ]);
      setField(f);
      setVersions(v);
      setAnalyses(a);
      setSeasons(s);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load field details.'));
    } finally {
      setLoading(false);
    }
  }, [fieldId]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll]),
  );

  async function handleRunAnalysis() {
    const geom = field?.latest_boundary?.geometry;
    if (!geom) return;
    setAnalyzing(true);
    try {
      const run = await analyticsService.startAnalysisRun({
        geometry: geom,
        parcel_id: field.id,
        parcel_version_id: field.latest_boundary.id,
        allow_demo_fallback: true,
      });
      navigation.navigate(ROUTES.MAP_TAB, {
        screen: ROUTES.POLYGON_ANALYTICS,
        params: { runId: run.id, initialRun: run, geometry: geom },
      });
    } catch (err) {
      feedback.error('Analysis Failed', extractApiError(err));
    } finally {
      setAnalyzing(false);
    }
  }

  function handleArchiveOrDelete() {
    feedback.confirm(
      'Archive or Delete Field',
      `Choose how to remove "${field?.name}". Archiving preserves history; deleting removes the parcel permanently.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: async () => {
            try {
              await fieldService.deleteField(fieldId, false);
              feedback.success('Field archived');
              navigation.goBack();
            } catch (err) {
              feedback.error('Could not update field', extractApiError(err));
            }
          },
        },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            try {
              await fieldService.deleteField(fieldId, true);
              feedback.success('Field deleted');
              navigation.goBack();
            } catch (err) {
              feedback.error('Could not update field', extractApiError(err));
            }
          },
        },
      ],
    );
  }

  const coords = geoJsonPolygonToCoords(field?.latest_boundary?.geometry);
  const region = getRegionForCoords(coords, 1.8);

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title={field?.name || 'Field Details'}
        subtitle={field?.farm_name || field?.district || 'PostGIS Parcel'}
        onBack={() => navigation.goBack()}
        rightElement={
          field ? (
            <Pressable
              onPress={() => navigation.navigate(ROUTES.EDIT_FIELD, { field })}
              style={styles.iconBtn}>
              <Edit3 size={17} color={colors.primary} />
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <LoadingState message="Loading parcel geometry & history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : field ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Satellite Map Preview */}
          {coords.length >= 3 ? (
            <View style={styles.mapWrap}>
              <InteractiveGisMap
                style={styles.map}
                initialRegion={region}
                layerMode="satellite"
                fields={[
                  {
                    id: field.id,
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

          {/* Geometry Metrics Summary */}
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Current Boundary (v{field.current_version_number})</Text>
              <StatusBadge label={field.analysis_status} tone="success" />
            </View>
            {field.latest_boundary ? (
              <View style={styles.grid}>
                <View style={styles.cell}>
                  <Text style={styles.val}>{Number(field.latest_boundary.area_acres).toFixed(2)} ac</Text>
                  <Text style={styles.lbl}>Acres</Text>
                </View>
                <View style={styles.cell}>
                  <Text style={styles.val}>{Number(field.latest_boundary.area_kanals).toFixed(1)} k</Text>
                  <Text style={styles.lbl}>Kanals ({Number(field.latest_boundary.area_marlas).toFixed(0)} m)</Text>
                </View>
                <View style={styles.cell}>
                  <Text style={styles.val}>{Number(field.latest_boundary.area_hectares).toFixed(2)} ha</Text>
                  <Text style={styles.lbl}>Hectares</Text>
                </View>
                <View style={styles.cell}>
                  <Text style={styles.val}>{Math.round(field.latest_boundary.perimeter_m)} m</Text>
                  <Text style={styles.lbl}>Perimeter</Text>
                </View>
              </View>
            ) : null}
            <Text style={styles.meta}>Crop: {field.current_crop || 'Not set'} · Irrigation: {field.irrigation_method || 'Not set'}</Text>
            <Text style={styles.meta}>Location: {[field.district, field.province].filter(Boolean).join(', ') || '—'}</Text>
            {field.description ? <Text style={styles.desc}>{field.description}</Text> : null}
          </Card>

          {/* Action Buttons */}
          <View style={styles.actionGrid}>
            <Button
              title="Run Land Analysis"
              onPress={handleRunAnalysis}
              loading={analyzing}
              icon={<Compass size={16} color={colors.white} />}
              style={styles.mbSm}
            />
            <View style={styles.twoCol}>
              <Button
                title="View on Map"
                variant="outline"
                onPress={() =>
                  navigation.navigate(ROUTES.MAP_TAB, {
                    screen: ROUTES.MAP_SCREEN,
                    params: { focusField: field },
                  })
                }
                icon={<MapPin size={15} color={colors.primary} />}
                style={styles.halfLeft}
              />
              <Button
                title="Edit Boundary"
                variant="outline"
                onPress={() =>
                  navigation.navigate(ROUTES.MAP_TAB, {
                    screen: ROUTES.MAP_SCREEN,
                    params: { editField: field },
                  })
                }
                style={styles.halfRight}
              />
            </View>
          </View>

          {/* Crop Seasons */}
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Crop Seasons ({seasons.length})</Text>
              <Pressable
                onPress={() => navigation.navigate(ROUTES.ADD_SEASON, { parcelId: field.id })}
                style={styles.smallLink}>
                <CalendarPlus size={14} color={colors.primary} />
                <Text style={styles.smallLinkText}>Add Season</Text>
              </Pressable>
            </View>
            {seasons.length === 0 ? (
              <Text style={styles.muted}>No crop seasons recorded for this field yet.</Text>
            ) : (
              seasons.map(s => (
                <View key={s.id} style={styles.histRow}>
                  <View style={styles.flex}>
                    <Text style={styles.histTitle}>
                      {s.crop_name} — {s.season_name}
                    </Text>
                    <Text style={styles.histSub}>
                      Sown: {s.sowing_date}
                      {s.expected_harvest_date ? ` · Harvest: ${s.expected_harvest_date}` : ''}
                    </Text>
                  </View>
                  <StatusBadge label={s.status} tone={s.status === 'active' ? 'success' : 'neutral'} />
                </View>
              ))
            )}
          </Card>

          {/* Boundary Version History */}
          <Card style={styles.card}>
            <View style={styles.rowCenter}>
              <History size={16} color={colors.primary} />
              <Text style={[styles.sectionTitle, { marginLeft: 6, marginBottom: 0 }]}>
                Boundary Version History ({versions.length})
              </Text>
            </View>
            <Text style={styles.mutedSm}>
              Historical boundaries are never overwritten; each edit stores a new PostGIS version.
            </Text>
            {versions.map(v => (
              <View key={v.id} style={styles.histRow}>
                <View style={styles.flex}>
                  <Text style={styles.histTitle}>
                    Version {v.version_number} {v.is_current ? '(Active)' : ''}
                  </Text>
                  <Text style={styles.histSub}>
                    {Number(v.area_acres).toFixed(2)} ac · {v.vertex_count} vertices ·{' '}
                    {formatDateShort(v.created_at)}
                  </Text>
                  {v.change_note ? <Text style={styles.histSub}>{v.change_note}</Text> : null}
                </View>
              </View>
            ))}
          </Card>

          {/* Past Analyses */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Saved Land Analyses ({analyses.length})</Text>
            {analyses.length === 0 ? (
              <Text style={styles.muted}>No saved analyses linked to this field yet.</Text>
            ) : (
              analyses.map(a => (
                <Pressable
                  key={a.id}
                  style={styles.histRow}
                  onPress={() =>
                    navigation.navigate(ROUTES.MAP_TAB, {
                      screen: ROUTES.POLYGON_ANALYTICS,
                      params: { runId: a.id, initialRun: a },
                    })
                  }>
                  <View style={styles.flex}>
                    <Text style={styles.histTitle}>Analysis · {formatDateShort(a.created_at)}</Text>
                    <Text style={styles.histSub}>
                      {a.constructed_area_detected
                        ? `Built-up alert (${Number(a.built_up_percentage || 0).toFixed(1)}%)`
                        : `${a.crop_suitability?.length || 0} crops evaluated`}
                    </Text>
                  </View>
                  <StatusBadge
                    label={a.status}
                    tone={a.constructed_area_detected ? 'error' : 'success'}
                  />
                </Pressable>
              ))
            )}
          </Card>

          <Button
            title="Archive or Delete Field"
            variant="danger"
            onPress={handleArchiveOrDelete}
            icon={<Trash2 size={16} color={colors.white} />}
          />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapWrap: {
    height: 180,
    borderRadius: radii.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  map: { flex: 1 },
  card: { marginBottom: spacing.lg },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  rowCenter: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  sectionTitle: { ...typography.subtitle, color: colors.primary, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: spacing.sm },
  cell: {
    width: '48.5%',
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: radii.md,
    marginBottom: spacing.xs,
  },
  val: { ...typography.h3, color: colors.textPrimary },
  lbl: { ...typography.micro, color: colors.textSecondary },
  meta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  desc: { ...typography.body, color: colors.textPrimary, marginTop: spacing.sm },
  actionGrid: { marginBottom: spacing.lg },
  mbSm: { marginBottom: spacing.sm },
  twoCol: { flexDirection: 'row' },
  halfLeft: { flex: 1, marginRight: spacing.xs },
  halfRight: { flex: 1, marginLeft: spacing.xs },
  smallLink: { flexDirection: 'row', alignItems: 'center' },
  smallLinkText: { ...typography.captionBold, color: colors.primary, marginLeft: 4 },
  muted: { ...typography.caption, color: colors.textSecondary },
  mutedSm: { ...typography.micro, color: colors.textSecondary, marginBottom: spacing.sm },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  flex: { flex: 1, marginRight: spacing.sm },
  histTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  histSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

export default FieldDetailsScreen;
