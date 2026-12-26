import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { MapPin, Plus, Search, Sprout } from 'lucide-react-native';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { useFields } from '../../hooks/useFields';
import { colors, radii, spacing, typography } from '../../theme';
import { formatDateShort } from '../../utils/formatters';

const SORT_OPTIONS = [
  { key: 'created_at', label: 'Recent' },
  { key: 'name', label: 'Name' },
  { key: 'area', label: 'Area' },
];

export function MyFieldsScreen({ navigation }) {
  const { fields, loading, error, fetchFields } = useFields();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      await fetchFields({ search: search.trim() || undefined, sort_by: sortBy });
      if (isRefresh) setRefreshing(false);
    },
    [fetchFields, search, sortBy],
  );

  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="My Fields"
        subtitle={`${fields.length} registered parcel(s)`}
        onMenu={() => navigation.getParent()?.openDrawer?.()}
        dark
        rightElement={
          <Pressable
            onPress={() =>
              navigation.navigate(ROUTES.MAP_TAB, {
                screen: ROUTES.MAP_SCREEN,
                params: { autoDraw: true },
              })
            }
            style={styles.addBtn}>
            <Plus size={16} color={colors.primary} />
            <Text style={styles.addBtnText}>Map Field</Text>
          </Pressable>
        }
      />

      <View style={styles.bodyWrap}>
        <Pressable accessibilityRole="button" onPress={() => navigation.push(ROUTES.SCENARIO_HISTORY)}
          style={{ paddingVertical: 12, paddingHorizontal: 16 }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Saved scenarios →</Text>
        </Pressable>
        <View style={styles.filterBar}>
        <View style={styles.searchWrap}>
          <Search size={16} color={colors.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => load(false)}
            placeholder="Search by field name, farm, crop, district..."
            placeholderTextColor={colors.textSecondary}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.sortRow}>
          {SORT_OPTIONS.map(opt => (
            <Pressable
              key={opt.key}
              onPress={() => setSortBy(opt.key)}
              style={[styles.sortChip, sortBy === opt.key && styles.sortChipActive]}>
              <Text style={[styles.sortText, sortBy === opt.key && styles.sortTextActive]}>
                Sort: {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {loading && fields.length === 0 ? (
        <LoadingState message="Loading your PostGIS field records..." />
      ) : error && fields.length === 0 ? (
        <ErrorState message={error} onRetry={() => load(false)} />
      ) : (
        <FlatList
          data={fields}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />
          }
          ListEmptyComponent={
            <EmptyState
              icon={<MapPin size={28} color={colors.primary} />}
              title="No Fields Saved Yet"
              description="Tap Map Field or press the central green Map button to draw and save your first agricultural parcel."
              actionLabel="Draw First Field"
              onAction={() =>
                navigation.navigate(ROUTES.MAP_TAB, {
                  screen: ROUTES.MAP_SCREEN,
                  params: { autoDraw: true },
                })
              }
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => navigation.navigate(ROUTES.FIELD_DETAILS, { fieldId: item.id })}>
              <Card style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.iconBox}>
                    <Sprout size={20} color={colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.sub}>
                      {item.farm_name ? `${item.farm_name} · ` : ''}
                      {item.district || item.province || 'Pakistan'}
                    </Text>
                  </View>
                  <StatusBadge
                    label={`v${item.current_version_number}`}
                    tone="info"
                  />
                </View>

                <View style={styles.metricsRow}>
                  <View style={styles.metricPill}>
                    <Text style={styles.metricVal}>
                      {item.latest_boundary
                        ? `${Number(item.latest_boundary.area_acres).toFixed(2)} ac`
                        : '—'}
                    </Text>
                    <Text style={styles.metricLbl}>
                      {item.latest_boundary
                        ? `${Number(item.latest_boundary.area_kanals).toFixed(1)} kanals`
                        : 'Area'}
                    </Text>
                  </View>
                  <View style={styles.metricPill}>
                    <Text style={styles.metricVal}>{item.current_crop || 'Not Set'}</Text>
                    <Text style={styles.metricLbl}>Current Crop</Text>
                  </View>
                  <View style={styles.metricPill}>
                    <Text style={styles.metricVal} numberOfLines={1}>
                      {item.land_summary || item.analysis_status}
                    </Text>
                    <Text style={styles.metricLbl}>
                      {item.last_analysis_at ? formatDateShort(item.last_analysis_at) : 'Analysis'}
                    </Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          )}
        />
      )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  bodyWrap: { flex: 1, backgroundColor: colors.background },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.round,
  },
  addBtnText: { ...typography.captionBold, color: colors.primary, marginLeft: 4 },
  filterBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, ...typography.body, color: colors.textPrimary, marginLeft: spacing.sm },
  sortRow: { flexDirection: 'row', marginTop: spacing.sm },
  sortChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.round,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
  },
  sortChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortText: { ...typography.micro, color: colors.textPrimary },
  sortTextActive: { color: colors.white, fontWeight: '600' },
  list: { padding: spacing.lg, paddingBottom: 100, flexGrow: 1, backgroundColor: colors.background },
  card: { marginBottom: spacing.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  flex: { flex: 1, marginRight: spacing.sm },
  name: { ...typography.h3, color: colors.textPrimary },
  sub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  metricPill: { flex: 1, paddingRight: spacing.xs },
  metricVal: { ...typography.captionBold, color: colors.primary },
  metricLbl: { ...typography.micro, color: colors.textSecondary, marginTop: 1 },
});

export default MyFieldsScreen;
