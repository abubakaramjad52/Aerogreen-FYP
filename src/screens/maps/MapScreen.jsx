import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  Compass,
  Crosshair,
  Layers,
  Minus,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react-native';
import { InteractiveGisMap } from '../../components/maps/InteractiveGisMap';
import { ROUTES } from '../../constants/routes';
import { useFields } from '../../hooks/useFields';
import { useLocation } from '../../hooks/useLocation';
import { usePolygon } from '../../hooks/usePolygon';
import { analyticsService } from '../../services/analyticsService';
import { fieldService } from '../../services/fieldService';
import { mapService } from '../../services/mapService';
import { colors, radii, shadows, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';
import { geoJsonPolygonToCoords, getRegionForCoords } from '../../utils/geometry';

const INITIAL_PAKISTAN_REGION = {
  latitude: 31.402,
  longitude: 73.042,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

const MAP_LAYERS = [
  { key: 'satellite', label: 'Satellite' },
  { key: 'hybrid', label: 'Hybrid' },
  { key: 'standard', label: 'Standard' },
  { key: 'terrain', label: 'Terrain' },
];

export function MapScreen({ navigation, route }) {
  const mapRef = useRef(null);
  const {
    vertices,
    isDrawing,
    selectedIndex,
    setSelectedIndex,
    editingFieldId,
    editingFieldName,
    canUndo,
    canRedo,
    canFinish,
    previewMetrics,
    geoJson,
    startDrawing,
    stopDrawing,
    addVertex,
    updateVertex,
    removeVertex,
    undo,
    redo,
    clear,
  } = usePolygon();

  const { location, loading: gpsLoading, error: gpsError, fetchCurrentLocation } = useLocation();
  const { fields, fetchFields } = useFields();

  const [layerMode, setLayerMode] = useState('satellite');
  const [showDemoJumps, setShowDemoJumps] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchFields();
    }, [fetchFields]),
  );

  useEffect(() => {
    const params = route?.params;
    if (!params) return;

    if (params.editField) {
      const coords = geoJsonPolygonToCoords(params.editField.latest_boundary?.geometry);
      startDrawing(params.editField.id, params.editField.name, coords);
      if (coords.length > 0) {
        const nextReg = getRegionForCoords(coords);
        mapRef.current?.animateToRegion(nextReg, 500);
      }
      navigation.setParams({ editField: undefined });
    } else if (params.focusField) {
      const coords = geoJsonPolygonToCoords(params.focusField.latest_boundary?.geometry);
      if (coords.length > 0) {
        const nextReg = getRegionForCoords(coords);
        mapRef.current?.animateToRegion(nextReg, 500);
      }
      navigation.setParams({ focusField: undefined });
    } else if (params.autoDraw) {
      startDrawing();
      navigation.setParams({ autoDraw: undefined });
    }
  }, [navigation, route?.params, startDrawing]);

  function handleMapPress(coordinate) {
    if (!isDrawing) {
      setShowDemoJumps(false);
      setSearchResults([]);
      return;
    }
    if (coordinate) {
      addVertex(coordinate);
    }
  }

  function handleFieldPress(fieldId) {
    const field = fields.find(f => f.id === fieldId);
    if (!field) return;
    Alert.alert(
      field.name,
      `Area: ${Number(field.latest_boundary?.area_acres || 0).toFixed(2)} acres\nCrop: ${
        field.current_crop || 'Not set'
      }`,
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Open Details',
          onPress: () =>
            navigation.navigate(ROUTES.FIELDS_TAB, {
              screen: ROUTES.FIELD_DETAILS,
              params: { fieldId: field.id },
            }),
        },
      ],
    );
  }

  function zoomBy(factor) {
    if (factor < 1) {
      mapRef.current?.zoomIn();
    } else {
      mapRef.current?.zoomOut();
    }
  }

  async function handleLocateMe() {
    const pos = await fetchCurrentLocation();
    if (pos) {
      const next = {
        latitude: pos.latitude,
        longitude: pos.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      };
      mapRef.current?.animateToRegion(next, 600);
    }
  }

  function handleRecenter() {
    if (vertices.length > 0) {
      mapRef.current?.fitCoords(vertices);
      return;
    }
    if (fields.length > 0 && fields[0].latest_boundary?.geometry) {
      const coords = geoJsonPolygonToCoords(fields[0].latest_boundary.geometry);
      mapRef.current?.fitCoords(coords);
      return;
    }
    mapRef.current?.animateToRegion(INITIAL_PAKISTAN_REGION, 450);
  }

  async function handleSearch() {
    if (searchQuery.trim().length < 2) {
      return;
    }
    setSearching(true);
    try {
      const data = await mapService.searchLocation(searchQuery.trim());
      setSearchResults(data.results || []);
      if (!data.results || data.results.length === 0) {
        Alert.alert('No Matches', data.message || 'No matching location found in Pakistan.');
      }
    } catch (err) {
      Alert.alert('Search Unavailable', extractApiError(err));
    } finally {
      setSearching(false);
    }
  }

  function jumpToCoordinate(lat, lng, label) {
    const next = {
      latitude: lat,
      longitude: lng,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
    setSearchResults([]);
    setSearchQuery(label || '');
    mapRef.current?.animateToRegion(next, 600);
  }

  function handleCancelDrawing() {
    if (vertices.length === 0) {
      stopDrawing();
      return;
    }
    Alert.alert(
      'Discard Draft Polygon?',
      `You have ${vertices.length} unsaved vertex point(s). Do you want to clear them or keep the draft?`,
      [
        { text: 'Keep Editing', style: 'cancel' },
        { text: 'Pause Drawing', onPress: () => stopDrawing() },
        {
          text: 'Clear Draft',
          style: 'destructive',
          onPress: () => {
            clear();
            stopDrawing();
          },
        },
      ],
    );
  }

  async function handleFinishAndAnalyze() {
    if (!canFinish || !geoJson) {
      Alert.alert('Incomplete Polygon', 'Tap at least 3 distinct points on the map to form a field boundary.');
      return;
    }
    setSubmitting(true);
    try {
      const validation = await mapService.validatePolygon(geoJson);
      if (!validation.is_valid) {
        Alert.alert(
          'Invalid Polygon Boundary',
          validation.issues?.join('\n') || validation.message || 'Polygon cannot self-intersect.',
        );
        return;
      }

      const run = await analyticsService.startAnalysisRun({
        geometry: validation.geojson || geoJson,
        parcel_id: editingFieldId || null,
        allow_demo_fallback: true,
      });

      stopDrawing();
      navigation.navigate(ROUTES.POLYGON_ANALYTICS, {
        runId: run.id,
        initialRun: run,
        geometry: validation.geojson || geoJson,
        editingFieldId,
        editingFieldName,
      });
    } catch (err) {
      Alert.alert('Analysis Error', extractApiError(err, 'Could not validate or analyze polygon.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickSaveBoundary() {
    if (!canFinish || !geoJson) {
      Alert.alert('Incomplete Polygon', 'Add at least 3 distinct vertices first.');
      return;
    }
    setSubmitting(true);
    try {
      const metrics = await mapService.calculatePolygonMetrics(geoJson);
      if (editingFieldId) {
        await fieldService.addBoundaryVersion(editingFieldId, {
          geometry: metrics.geojson,
          change_note: 'Updated boundary from GIS Map',
        });
        Alert.alert(
          'New Boundary Version Saved',
          `A new boundary version was created for "${editingFieldName}" while preserving historical versions.`,
        );
        clear();
        stopDrawing();
        fetchFields();
        return;
      }

      stopDrawing();
      navigation.navigate(ROUTES.SAVE_FIELD, {
        geometry: metrics.geojson,
        metrics,
      });
    } catch (err) {
      Alert.alert('Validation Error', extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const mapFields = useMemo(
    () =>
      fields
        .filter(f => f.id !== editingFieldId)
        .map(f => ({
          id: f.id,
          coords: geoJsonPolygonToCoords(f.latest_boundary?.geometry),
        }))
        .filter(f => f.coords.length >= 3),
    [fields, editingFieldId],
  );

  return (
    <View style={styles.container}>
      <InteractiveGisMap
        ref={mapRef}
        style={styles.map}
        initialRegion={INITIAL_PAKISTAN_REGION}
        layerMode={layerMode}
        fields={mapFields}
        vertices={vertices}
        selectedIndex={selectedIndex}
        isDrawing={isDrawing}
        location={location}
        onMapPress={handleMapPress}
        onSelectVertex={setSelectedIndex}
        onDragVertex={updateVertex}
        onFieldPress={handleFieldPress}
      />

      {/* Top Floating Search & Quick 1-Tap Layer Strip */}
      <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.topOverlay}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={16} color={colors.primary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              placeholder="Search city, tehsil, district..."
              placeholderTextColor={colors.textSecondary}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searching ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : searchQuery ? (
              <Pressable
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}>
                <X size={16} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            style={[styles.layerToggleBtn, showDemoJumps && styles.layerToggleActive]}
            onPress={() => setShowDemoJumps(prev => !prev)}>
            <Layers size={18} color={showDemoJumps ? colors.white : colors.primary} />
          </Pressable>
        </View>

        {/* 1-Tap Layer Pill Bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.layerBar}>
          {MAP_LAYERS.map(layer => {
            const active = layerMode === layer.key;
            return (
              <Pressable
                key={layer.key}
                onPress={() => setLayerMode(layer.key)}
                style={[styles.layerPill, active && styles.layerPillActive]}>
                <Text style={[styles.layerPillText, active && styles.layerPillTextActive]}>
                  {layer.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {searchResults.length > 0 ? (
          <View style={styles.searchDropdown}>
            <ScrollView style={styles.searchScroll} keyboardShouldPersistTaps="handled">
              {searchResults.map((res, i) => (
                <Pressable
                  key={i}
                  style={styles.searchItem}
                  onPress={() => jumpToCoordinate(res.latitude, res.longitude, res.display_name)}>
                  <Text style={styles.searchItemText} numberOfLines={2}>
                    {res.display_name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {showDemoJumps ? (
          <View style={styles.layerPopover}>
            <Text style={styles.popoverTitle}>Quick FYP Evaluation Areas</Text>
            <View style={styles.evalRow}>
              <Pressable
                style={styles.evalBtn}
                onPress={() => {
                  setShowDemoJumps(false);
                  jumpToCoordinate(31.4015, 73.0416, 'Faisalabad Agricultural Plains');
                }}>
                <Text style={styles.evalBtnText}>Faisalabad Cropland</Text>
              </Pressable>
              <Pressable
                style={styles.evalBtnWarn}
                onPress={() => {
                  setShowDemoJumps(false);
                  jumpToCoordinate(31.5209, 74.331, 'Lahore Built-Up Zone');
                }}>
                <Text style={styles.evalBtnWarnText}>Lahore Built-Up</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {gpsError ? (
          <View style={styles.gpsBanner}>
            <Text style={styles.gpsBannerText}>{gpsError}</Text>
          </View>
        ) : null}
      </SafeAreaView>

      {/* Right-Side Compact Control Stack */}
      <View style={styles.rightControls}>
        <View style={styles.ctrlGroup}>
          <Pressable style={styles.ctrlBtn} onPress={() => zoomBy(0.5)}>
            <Plus size={18} color={colors.primary} />
          </Pressable>
          <View style={styles.ctrlDivider} />
          <Pressable style={styles.ctrlBtn} onPress={() => zoomBy(2)}>
            <Minus size={18} color={colors.primary} />
          </Pressable>
        </View>
        <View style={[styles.ctrlGroup, styles.mtSm]}>
          <Pressable style={styles.ctrlBtn} onPress={handleLocateMe} disabled={gpsLoading}>
            {gpsLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Crosshair size={18} color={colors.primary} />
            )}
          </Pressable>
          <View style={styles.ctrlDivider} />
          <Pressable style={styles.ctrlBtn} onPress={handleRecenter}>
            <Compass size={18} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      {/* Bottom Floating GIS Panel */}
      <View style={styles.bottomPanel}>
        {!isDrawing ? (
          <View style={styles.idleBar}>
            <View style={styles.idleInfo}>
              <Text style={styles.idleTitle}>
                {vertices.length > 0
                  ? `Draft Saved (${vertices.length} pts)`
                  : `${fields.length} Mapped Field(s)`}
              </Text>
              <Text style={styles.idleSub}>
                {layerMode.toUpperCase()} view · Tap Draw to mark parcel corners
              </Text>
            </View>
            <Pressable style={styles.drawPrimaryBtn} onPress={() => startDrawing()}>
              <Pencil size={15} color={colors.white} />
              <Text style={styles.drawPrimaryText}>
                {vertices.length > 0 ? 'Resume' : 'Draw Polygon'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.drawCard}>
            <View style={styles.drawHeader}>
              <View style={styles.flex}>
                <Text style={styles.drawTitle}>
                  {editingFieldId ? `Editing: ${editingFieldName}` : 'Drawing Field Boundary'}
                </Text>
                <Text style={styles.drawHint}>
                  {vertices.length < 3
                    ? `Tap map corners to add vertices (${vertices.length}/3 minimum)`
                    : 'Drag any numbered pin to refine corners'}
                </Text>
              </View>
              <Pressable onPress={handleCancelDrawing} style={styles.closeIconBtn}>
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Live 3-Column Metric HUD */}
            {vertices.length >= 3 ? (
              <View style={styles.hudStrip}>
                <View style={styles.hudCol}>
                  <Text style={styles.hudVal}>{previewMetrics.areaAcres.toFixed(2)}</Text>
                  <Text style={styles.hudLbl}>Acres</Text>
                </View>
                <View style={styles.hudDiv} />
                <View style={styles.hudCol}>
                  <Text style={styles.hudVal}>{previewMetrics.areaKanals.toFixed(1)}</Text>
                  <Text style={styles.hudLbl}>Kanals</Text>
                </View>
                <View style={styles.hudDiv} />
                <View style={styles.hudCol}>
                  <Text style={styles.hudVal}>{Math.round(previewMetrics.perimeterM)} m</Text>
                  <Text style={styles.hudLbl}>Perimeter</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.toolRow}>
              <Pressable
                style={[styles.toolBtn, !canUndo && styles.toolDisabled]}
                disabled={!canUndo}
                onPress={undo}>
                <Undo2 size={14} color={colors.primary} />
                <Text style={styles.toolText}>Undo</Text>
              </Pressable>
              <Pressable
                style={[styles.toolBtn, !canRedo && styles.toolDisabled]}
                disabled={!canRedo}
                onPress={redo}>
                <Redo2 size={14} color={colors.primary} />
                <Text style={styles.toolText}>Redo</Text>
              </Pressable>
              {selectedIndex != null ? (
                <Pressable style={styles.toolBtn} onPress={() => removeVertex(selectedIndex)}>
                  <Trash2 size={14} color={colors.error} />
                  <Text style={[styles.toolText, { color: colors.error }]}>
                    Del #{selectedIndex + 1}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                style={[styles.toolBtn, vertices.length === 0 && styles.toolDisabled]}
                disabled={vertices.length === 0}
                onPress={clear}>
                <RotateCcw size={14} color={colors.textSecondary} />
                <Text style={styles.toolText}>Clear</Text>
              </Pressable>
            </View>

            <View style={styles.actionRow}>
              <Pressable
                style={[styles.secondaryActionBtn, (!canFinish || submitting) && styles.toolDisabled]}
                disabled={!canFinish || submitting}
                onPress={handleQuickSaveBoundary}>
                <Save size={15} color={colors.primary} />
                <Text style={styles.secondaryActionText}>
                  {editingFieldId ? 'Save Version' : 'Save Field'}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.primaryActionBtn, (!canFinish || submitting) && styles.toolDisabled]}
                disabled={!canFinish || submitting}
                onPress={handleFinishAndAnalyze}>
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <Sparkles size={15} color={colors.white} />
                    <Text style={styles.primaryActionText}>Finish &amp; Analyze</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.deepPine },
  map: { ...StyleSheet.absoluteFillObject },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    height: 46,
    ...shadows.floating,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    marginHorizontal: spacing.sm,
  },
  layerToggleBtn: {
    width: 46,
    height: 46,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
    ...shadows.floating,
  },
  layerToggleActive: { backgroundColor: colors.primary },
  layerBar: { marginTop: spacing.sm },
  layerPill: {
    backgroundColor: 'rgba(255,255,255,0.93)',
    borderRadius: radii.round,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.xs + 2,
    ...shadows.card,
  },
  layerPillActive: { backgroundColor: colors.primary },
  layerPillText: { ...typography.captionBold, color: colors.textPrimary },
  layerPillTextActive: { color: colors.white },
  searchDropdown: {
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    maxHeight: 190,
    ...shadows.floating,
  },
  searchScroll: { padding: spacing.xs },
  searchItem: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchItemText: { ...typography.caption, color: colors.textPrimary },
  layerPopover: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    ...shadows.floating,
  },
  popoverTitle: { ...typography.captionBold, color: colors.textPrimary, marginBottom: spacing.sm },
  evalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  evalBtn: {
    flex: 1,
    backgroundColor: colors.softGreen,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    alignItems: 'center',
    marginRight: spacing.xs,
  },
  evalBtnText: { ...typography.captionBold, color: colors.primary },
  evalBtnWarn: {
    flex: 1,
    backgroundColor: colors.errorBg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  evalBtnWarnText: { ...typography.captionBold, color: colors.error },
  gpsBanner: {
    marginTop: spacing.xs,
    backgroundColor: colors.warningBg,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  gpsBannerText: { ...typography.caption, color: '#8B5E13' },
  rightControls: {
    position: 'absolute',
    right: spacing.md,
    top: '36%',
  },
  ctrlGroup: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: radii.lg,
    overflow: 'hidden',
    ...shadows.floating,
  },
  mtSm: { marginTop: spacing.sm },
  ctrlBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlDivider: { height: 1, backgroundColor: colors.border, marginHorizontal: 8 },
  vertexDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    borderWidth: 2.5,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vertexDotSelected: {
    backgroundColor: colors.warning,
    transform: [{ scale: 1.15 }],
  },
  vertexLabel: { color: colors.white, fontSize: 10, fontWeight: '700' },
  bottomPanel: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: 24,
  },
  idleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: radii.xl,
    padding: spacing.md,
    ...shadows.floating,
  },
  idleInfo: { flex: 1, marginRight: spacing.sm },
  idleTitle: { ...typography.subtitle, color: colors.textPrimary },
  idleSub: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  drawPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.md,
  },
  drawPrimaryText: { ...typography.captionBold, color: colors.white, marginLeft: 6 },
  drawCard: {
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderRadius: radii.xl,
    padding: spacing.md,
    ...shadows.floating,
  },
  drawHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.sm },
  flex: { flex: 1 },
  drawTitle: { ...typography.subtitle, color: colors.primary },
  drawHint: { ...typography.micro, color: colors.textSecondary, marginTop: 2 },
  closeIconBtn: { padding: 4 },
  hudStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.softGreen,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  hudCol: { flex: 1, alignItems: 'center' },
  hudVal: { ...typography.subtitle, color: colors.primary },
  hudLbl: { fontSize: 10, color: colors.textSecondary },
  hudDiv: { width: 1, height: 22, backgroundColor: colors.sage },
  toolRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.round,
    paddingHorizontal: spacing.sm + 3,
    paddingVertical: 6,
    marginRight: spacing.xs,
  },
  toolText: { ...typography.micro, color: colors.textPrimary, marginLeft: 4 },
  toolDisabled: { opacity: 0.45 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between' },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: spacing.sm + 3,
    marginRight: spacing.sm,
  },
  secondaryActionText: { ...typography.captionBold, color: colors.primary, marginLeft: 6 },
  primaryActionBtn: {
    flex: 1.25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: spacing.sm + 3,
  },
  primaryActionText: { ...typography.captionBold, color: colors.white, marginLeft: 6 },
});

export default MapScreen;
