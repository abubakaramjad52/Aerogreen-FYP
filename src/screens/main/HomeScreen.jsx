// AeroGreen FarmerDesk v1
import React, { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckSquare,
  CloudSun,
  Compass,
  Droplets,
  Layers,
  MapPin,
  Menu,
  Ruler,
  ScanLine,
  Sprout,
  Store,
  Wind,
} from 'lucide-react-native';
import { AppImages } from '../../AppImages';
import { AeroGreenLeafMark } from '../../components/auth/AuthShell';
import { Card } from '../../components/common/Card';
import { ErrorState, SkeletonCard } from '../../components/common/StateViews';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/userService';
import { colors, radii, shadows, spacing, typography } from '../../theme';
import {
  extractApiError,
  formatDateShort,
  getInitials,
} from '../../utils/formatters';

export function HomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await userService.getDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load dashboard summary.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard(false);
    }, [loadDashboard]),
  );

  const stats = summary?.stats || {
    total_fields: 0,
    total_area_acres: 0,
    active_seasons: 0,
    pending_tasks: 0,
    unread_notifications: 0,
  };
  const weather = summary?.weather;
  const displayName = summary?.user?.full_name || user?.full_name || 'Farmer';
  const locationLabel =
    summary?.user?.location_label || user?.profile?.district || 'Pakistan';

  // Exactly four primary AeroGreen Home modules per updated specification.
  const primaryModules = [
    {
      id: 'suitability',
      title: 'Location-Based Suitability',
      subtitle: 'GIS Mapping & Crop Suitability',
      image: AppImages.banners.gisSuitability,
      icon: MapPin,
      badge: 'PostGIS',
      onPress: () => navigation.navigate(ROUTES.MAP_TAB),
    },
    {
      id: 'kitchen_gardening',
      title: 'Kitchen Gardening',
      subtitle: 'Plant Discovery & Growing Guide',
      image: AppImages.banners.kitchenGardening,
      icon: Sprout,
      badge: 'Home Guide',
      onPress: () =>
        navigation.getParent()?.getParent()?.navigate(ROUTES.KITCHEN_GARDENING),
    },
    {
      id: 'mandi_rates',
      title: 'Mandi Rates',
      subtitle: 'Agricultural Market Prices',
      image: AppImages.banners.mandiRates,
      icon: Store,
      badge: 'Markets',
      onPress: () =>
        navigation.getParent()?.getParent()?.navigate(ROUTES.MANDI_RATES),
    },
    {
      id: 'crop_doctor',
      title: 'AI Crop Doctor',
      subtitle: 'Disease & Deficiency Detection',
      image: AppImages.banners.cropDoctorHero,
      icon: ScanLine,
      badge: 'Scan Plant',
      onPress: () =>
        navigation.getParent()?.getParent()?.navigate(ROUTES.CROP_DOCTOR_STACK),
    },
  ];

  const kpiCards = [
    {
      label: t('home.totalFields'),
      value: String(stats.total_fields),
      sub: 'My AgriEstate',
      icon: Layers,
      tint: '#E4F0E5',
      color: colors.primary,
      onPress: () => navigation.navigate(ROUTES.FIELDS_TAB),
    },
    {
      label: t('home.mappedArea'),
      value: `${Number(stats.total_area_acres || 0).toFixed(1)} ac`,
      sub: 'PostGIS Total',
      icon: Ruler,
      tint: '#EBF3F9',
      color: colors.info,
      onPress: () => navigation.navigate(ROUTES.FIELDS_TAB),
    },
    {
      label: t('home.activeSeasons'),
      value: String(stats.active_seasons),
      sub: 'In Progress',
      icon: Calendar,
      tint: '#FDF6E7',
      color: '#B7791F',
      onPress: () =>
        navigation.navigate(ROUTES.FIELDS_TAB, { screen: ROUTES.ADD_SEASON }),
    },
    {
      label: t('home.pendingTasks'),
      value: String(stats.pending_tasks),
      sub: 'Due / Open',
      icon: CheckSquare,
      tint: '#FCECEC',
      color: colors.error,
      onPress: () => navigation.navigate(ROUTES.TASKS_TAB),
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}>
        {/* Sunrise Emerald Agricultural Wave Header */}
        <View
          style={[
            styles.heroHeader,
            { height: 216 + insets.top },
          ]}>
          <Image
            source={AppImages.auth.headerFarm}
            style={styles.heroPhoto}
            resizeMode="cover"
          />
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            viewBox="0 0 400 280"
            preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="homeHeroScrim" x1="0" y1="0" x2="1" y2="0.5">
                <Stop offset="0" stopColor="#073A1F" stopOpacity="0.88" />
                <Stop offset="0.55" stopColor="#0E562F" stopOpacity="0.62" />
                <Stop offset="1" stopColor="#14582F" stopOpacity="0.22" />
              </LinearGradient>
              <LinearGradient id="homeHeroDepth" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#052614" stopOpacity="0.42" />
                <Stop offset="0.55" stopColor="#0A3B20" stopOpacity="0.10" />
                <Stop offset="1" stopColor="#09361E" stopOpacity="0.46" />
              </LinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="400"
              height="280"
              fill="url(#homeHeroScrim)"
            />
            <Rect
              x="0"
              y="0"
              width="400"
              height="280"
              fill="url(#homeHeroDepth)"
            />
          </Svg>

          <View style={[styles.heroInner, { paddingTop: insets.top + 10 }]}>
            {/* Top Navigation Bar */}
            <View style={styles.topBar}>
            <Pressable
              onPress={() => navigation.getParent()?.openDrawer?.()}
              style={styles.headerIconBtn}
              hitSlop={8}>
              <Menu size={20} color={colors.white} />
            </Pressable>

            <View style={styles.brandCenter}>
              <AeroGreenLeafMark width={28} height={21} />
              <Text style={styles.brandWordmark}>
                <Text style={styles.brandAero}>Aero</Text>
                <Text style={styles.brandGreen}>Green</Text>
              </Text>
            </View>

            <View style={styles.topRight}>
              <Pressable
                onPress={() => navigation.navigate(ROUTES.NOTIFICATIONS)}
                style={styles.headerIconBtn}
                hitSlop={8}>
                <Bell size={19} color={colors.white} />
                {stats.unread_notifications > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {stats.unread_notifications > 9
                        ? '9+'
                        : stats.unread_notifications}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
              <Pressable
                onPress={() =>
                  navigation.getParent()?.getParent()?.navigate(ROUTES.PROFILE)
                }
                style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getInitials(displayName)}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Greeting & Live Context Pills */}
          <View style={styles.greetingBlock}>
            <Text style={styles.greetingSub}>{t('home.greeting')},</Text>
            <Text style={styles.greetingName} numberOfLines={1}>
              {displayName}
            </Text>

            <View style={styles.heroPillRow}>
              <View style={styles.locPill}>
                <MapPin size={12} color="#8CD447" />
                <Text style={styles.locPillText}>{locationLabel}</Text>
              </View>
              <View style={styles.summaryPill}>
                <Sprout size={12} color="#8CD447" />
                <Text style={styles.summaryPillText}>
                  {stats.total_fields} Field{stats.total_fields === 1 ? '' : 's'}
                  {' · '}
                  {Number(stats.total_area_acres || 0).toFixed(1)} ac
                </Text>
              </View>
            </View>
          </View>
          </View>

          {/* Organic S-Curve Wave Transition */}
          <Svg
            width="100%"
            height="54"
            viewBox="0 0 400 54"
            preserveAspectRatio="none"
            style={styles.waveSvg}>
            <Path
              d="M0 24 C80 2 162 36 258 38 C326 40 370 22 400 6 L400 54 L0 54 Z"
              fill="#74B05B"
              fillOpacity="0.52"
            />
            <Path
              d="M0 36 C68 12 150 40 246 42 C318 44 366 26 400 4 L400 54 L0 54 Z"
              fill={colors.background}
            />
          </Svg>
        </View>

        <View style={styles.body}>
          {loading && !summary ? (
            <>
              <SkeletonCard lines={3} />
              <SkeletonCard lines={4} />
            </>
          ) : error && !summary ? (
            <ErrorState message={error} onRetry={() => loadDashboard(false)} />
          ) : (
            <>
              {/* Weather Summary Card */}
              <Card style={styles.weatherCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.rowCenter}>
                    <View style={styles.weatherIconBadge}>
                      <CloudSun size={18} color={colors.info} />
                    </View>
                    <Text style={styles.cardTitle}>
                      {t('home.weatherSummary')}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => navigation.navigate(ROUTES.WEATHER)}>
                    <Text style={styles.linkText}>
                      {t('home.viewForecast')} →
                    </Text>
                  </Pressable>
                </View>

                {weather?.available ? (
                  <>
                    <View style={styles.weatherMainRow}>
                      <View>
                        <Text style={styles.tempValue}>
                          {weather.temperature_c != null
                            ? `${Math.round(weather.temperature_c)}°C`
                            : '—'}
                        </Text>
                        <Text style={styles.weatherCond}>
                          {weather.condition}
                        </Text>
                        <Text style={styles.weatherLoc} numberOfLines={1}>
                          {weather.location_name}
                        </Text>
                      </View>
                      <View style={styles.weatherPillGrid}>
                        <View style={styles.weatherPill}>
                          <Droplets size={13} color={colors.info} />
                          <Text style={styles.weatherPillVal}>
                            {weather.humidity_pct ?? '—'}%
                          </Text>
                          <Text style={styles.weatherPillLbl}>Humidity</Text>
                        </View>
                        <View style={styles.weatherPill}>
                          <Wind size={13} color={colors.primary} />
                          <Text style={styles.weatherPillVal}>
                            {weather.wind_speed_kmh ?? '—'}
                          </Text>
                          <Text style={styles.weatherPillLbl}>km/h</Text>
                        </View>
                        <View style={styles.weatherPill}>
                          <CloudSun size={13} color={colors.warning} />
                          <Text style={styles.weatherPillVal}>
                            {weather.rain_probability_pct ?? '—'}%
                          </Text>
                          <Text style={styles.weatherPillLbl}>Rain</Text>
                        </View>
                      </View>
                    </View>
                    <Text style={styles.sourceCaption}>
                      Live · {weather.source} ·{' '}
                      {formatDateShort(weather.observed_at)}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.mutedText}>
                    {weather?.message ||
                      'Weather observations are currently unavailable.'}
                  </Text>
                )}
              </Card>

              {/* Exactly Four Primary AeroGreen Module Cards */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>AeroGreen Core Modules</Text>
                <Text style={styles.sectionCounter}>4 Modules</Text>
              </View>
              <View style={styles.modulesGrid}>
                {primaryModules.map(mod => {
                  const Icon = mod.icon;
                  return (
                    <Pressable
                      key={mod.id}
                      onPress={mod.onPress}
                      style={({ pressed }) => [
                        styles.moduleCard,
                        pressed && styles.pressed,
                      ]}>
                      <View style={styles.moduleImgWrap}>
                        <Image
                          source={mod.image}
                          style={styles.moduleImg}
                          resizeMode="cover"
                        />
                        <View style={styles.moduleBadge}>
                          <Text style={styles.moduleBadgeText}>
                            {mod.badge}
                          </Text>
                        </View>
                        <View style={styles.moduleIconCircle}>
                          <Icon size={16} color={colors.white} />
                        </View>
                      </View>
                      <View style={styles.moduleBody}>
                        <Text style={styles.moduleTitle} numberOfLines={2}>
                          {mod.title}
                        </Text>
                        <Text style={styles.moduleSub} numberOfLines={2}>
                          {mod.subtitle}
                        </Text>
                        <View style={styles.moduleFoot}>
                          <Text style={styles.moduleOpen}>Open</Text>
                          <ArrowRight size={13} color={colors.primary} />
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Farm Statistics 2x2 KPI Grid (Database-Driven) */}
              <Text style={styles.sectionTitle}>My AgriEstate Overview</Text>
              <View style={styles.statsGrid}>
                {kpiCards.map(kpi => {
                  const Icon = kpi.icon;
                  return (
                    <Pressable
                      key={kpi.label}
                      style={styles.statTile}
                      onPress={kpi.onPress}>
                      <View style={styles.statTileTop}>
                        <View
                          style={[
                            styles.statIconWrap,
                            { backgroundColor: kpi.tint },
                          ]}>
                          <Icon size={18} color={kpi.color} />
                        </View>
                        <Text style={styles.statSub}>{kpi.sub}</Text>
                      </View>
                      <Text style={styles.statValue}>{kpi.value}</Text>
                      <Text style={styles.statLabel}>{kpi.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Upcoming Tasks */}
              <Card style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>{t('home.todaysTasks')}</Text>
                  <Pressable
                    onPress={() => navigation.navigate(ROUTES.TASKS_TAB)}>
                    <Text style={styles.linkText}>View All</Text>
                  </Pressable>
                </View>
                {(summary?.todays_tasks || []).length === 0 ? (
                  <Text style={styles.mutedText}>
                    No pending tasks scheduled. Open Tasks to plan irrigation or
                    fertilization.
                  </Text>
                ) : (
                  summary.todays_tasks.map(task => (
                    <Pressable
                      key={task.id}
                      style={styles.listItem}
                      onPress={() =>
                        navigation.navigate(ROUTES.TASKS_TAB, {
                          screen: ROUTES.TASK_DETAILS,
                          params: { taskId: task.id },
                        })
                      }>
                      <View style={styles.flex}>
                        <Text style={styles.listTitle}>{task.title}</Text>
                        <Text style={styles.listMeta}>
                          {task.parcel_name || 'General Farm'} ·{' '}
                          {task.category.replace('_', ' ')}
                        </Text>
                      </View>
                      <StatusBadge
                        label={task.priority.toUpperCase()}
                        tone={
                          task.priority === 'high'
                            ? 'error'
                            : task.priority === 'medium'
                            ? 'warning'
                            : 'neutral'
                        }
                      />
                    </Pressable>
                  ))
                )}
              </Card>

              {/* Recently Mapped Fields (My AgriEstate) */}
              <Card style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>{t('home.recentFields')}</Text>
                  <Pressable
                    onPress={() => navigation.navigate(ROUTES.FIELDS_TAB)}>
                    <Text style={styles.linkText}>My AgriEstate</Text>
                  </Pressable>
                </View>
                {(summary?.recent_fields || []).length === 0 ? (
                  <Text style={styles.mutedText}>
                    No fields mapped yet. Open Location-Based Suitability or the
                    central Map button to trace your first parcel.
                  </Text>
                ) : (
                  summary.recent_fields.map(field => (
                    <Pressable
                      key={field.id}
                      style={styles.listItem}
                      onPress={() =>
                        navigation.navigate(ROUTES.FIELDS_TAB, {
                          screen: ROUTES.FIELD_DETAILS,
                          params: { fieldId: field.id },
                        })
                      }>
                      <View style={styles.fieldIconBox}>
                        <Sprout size={18} color={colors.primary} />
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.listTitle}>{field.name}</Text>
                        <Text style={styles.listMeta}>
                          {field.latest_boundary
                            ? `${Number(field.latest_boundary.area_acres).toFixed(2)} acres`
                            : '—'}{' '}
                          · {field.current_crop || 'Crop not set'}
                        </Text>
                      </View>
                      <StatusBadge
                        label={field.analysis_status}
                        tone={
                          field.analysis_status === 'completed'
                            ? 'success'
                            : 'neutral'
                        }
                      />
                    </Pressable>
                  ))
                )}
              </Card>

              {/* Recent Land Analyses */}
              {(summary?.recent_analyses || []).length > 0 ? (
                <Card style={styles.sectionCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.rowCenter}>
                      <Compass size={18} color={colors.primary} />
                      <Text style={styles.cardTitle}>
                        {t('home.recentAnalyses')}
                      </Text>
                    </View>
                  </View>
                  {summary.recent_analyses.slice(0, 3).map(item => (
                    <Pressable
                      key={item.id}
                      style={styles.listItem}
                      onPress={() =>
                        navigation.navigate(ROUTES.MAP_TAB, {
                          screen: ROUTES.POLYGON_ANALYTICS,
                          params: { runId: item.id },
                        })
                      }>
                      <View style={styles.flex}>
                        <Text style={styles.listTitle}>{item.parcel_name}</Text>
                        <Text style={styles.listMeta}>
                          {item.area_acres
                            ? `${Number(item.area_acres).toFixed(2)} acres`
                            : ''}{' '}
                          · {formatDateShort(item.created_at)}
                        </Text>
                      </View>
                      <StatusBadge
                        label={
                          item.constructed_area_detected
                            ? 'Built-Up Alert'
                            : item.status
                        }
                        tone={
                          item.constructed_area_detected ? 'error' : 'success'
                        }
                      />
                    </Pressable>
                  ))}
                </Card>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: 108 },
  heroHeader: {
    position: 'relative',
    width: '100%',
    backgroundColor: '#0A3E23',
    overflow: 'hidden',
  },
  heroInner: {
    paddingHorizontal: spacing.lg,
  },
  heroPhoto: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },
  waveSvg: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md + 2,
  },
  brandCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandWordmark: {
    fontSize: 19,
    fontWeight: '800',
    marginLeft: 6,
    letterSpacing: -0.3,
  },
  brandAero: { color: '#FFFFFF' },
  brandGreen: { color: '#8CD447' },
  topRight: { flexDirection: 'row', alignItems: 'center' },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(8, 42, 22, 0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#0A3E23',
  },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#197942',
    borderWidth: 2,
    borderColor: '#8CD447',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...typography.captionBold, color: colors.white },
  greetingBlock: {
    marginTop: 2,
  },
  greetingSub: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(225, 244, 228, 0.9)',
  },
  greetingName: {
    fontSize: 25,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 1,
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  locPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(7, 38, 20, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: radii.round,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginRight: 8,
  },
  locPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 5,
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(140, 212, 71, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(140, 212, 71, 0.36)',
    borderRadius: radii.round,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  summaryPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#E9F8EA',
    marginLeft: 5,
  },
  body: { paddingHorizontal: spacing.lg },
  weatherCard: { marginTop: -12, marginBottom: spacing.lg },
  weatherIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.infoBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: {
    ...typography.subtitle,
    color: colors.textPrimary,
    marginLeft: spacing.xs,
  },
  linkText: { ...typography.captionBold, color: colors.primary },
  weatherMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  tempValue: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.primary,
    lineHeight: 40,
  },
  weatherCond: { ...typography.bodyMedium, color: colors.textPrimary },
  weatherLoc: {
    ...typography.micro,
    color: colors.textSecondary,
    maxWidth: 135,
    marginTop: 2,
  },
  weatherPillGrid: { flexDirection: 'row' },
  weatherPill: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    alignItems: 'center',
    marginLeft: 6,
    minWidth: 56,
  },
  weatherPillVal: {
    ...typography.captionBold,
    color: colors.textPrimary,
    marginTop: 3,
  },
  weatherPillLbl: { fontSize: 9, color: colors.textSecondary },
  sourceCaption: {
    ...typography.micro,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  sectionCounter: {
    ...typography.micro,
    color: colors.primary,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  modulesGrid: { alignItems:'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  moduleCard: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#E3ECE4',
    overflow: 'hidden',
    marginBottom: spacing.md,
    ...shadows.card,
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  moduleImgWrap: {
    position: 'relative',
    height: 96,
    backgroundColor: colors.deepPine,
  },
  moduleImg: { width: '100%', height: '100%' },
  moduleBadge: {
    position: 'absolute',
    top: spacing.xs + 2,
    left: spacing.xs + 2,
    backgroundColor: 'rgba(18, 55, 42, 0.84)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.round,
  },
  moduleBadgeText: { fontSize: 10, fontWeight: '700', color: colors.white },
  moduleIconCircle: {
    position: 'absolute',
    bottom: -14,
    right: spacing.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleBody: { flexGrow:1,
    padding: spacing.md,
    paddingTop: spacing.md,
  },
  moduleTitle: {
    ...typography.subtitle,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 19,
  },
  moduleSub: {
    ...typography.micro,
    color: colors.textSecondary,
    marginTop: 3,
    minHeight: 30,
  },
  moduleFoot: {
    flexDirection:'row',alignItems:'center',marginTop:'auto',paddingTop:8,
  },
  moduleOpen: {
    ...typography.micro,
    fontWeight: '700',
    color: colors.primary,
    marginRight: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  statTile: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#E5ECE6',
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
    ...shadows.card,
  },
  statTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statSub: { fontSize: 10, color: colors.textSecondary, fontWeight: '500' },
  statValue: { ...typography.h2, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  sectionCard: { marginBottom: spacing.lg },
  mutedText: { ...typography.caption, color: colors.textSecondary },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  fieldIconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  flex: { flex: 1, marginRight: spacing.sm },
  listTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  listMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

export default HomeScreen;
