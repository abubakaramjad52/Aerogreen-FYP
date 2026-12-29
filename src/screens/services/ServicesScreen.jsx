// AeroGreen AdminMarket 01
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Calendar,
  CheckSquare,
  CloudSun,
  Compass,
  Droplets,
  Leaf,
  MessageSquare,
  ScanLine,
  ShoppingBag,
  Sprout,
  Tractor,
} from 'lucide-react-native';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { colors, radii, spacing, typography } from '../../theme';

const SERVICES = [
  {
    id: 'ai_crop_doctor',
    title: 'AI Crop Doctor',
    desc: 'Capture or upload plant photos for disease & nutrient deficiency reference analysis and PostgreSQL scan history.',
    status: 'Available',
    icon: ScanLine,
    action: nav => nav.getParent()?.getParent()?.navigate(ROUTES.CROP_DOCTOR_STACK),
  },
  {
    id: 'land_suitability',
    title: 'Land Suitability & GIS',
    desc: 'Draw parcels, calculate PostGIS metrics, detect built-up cover, and evaluate crop suitability.',
    status: 'Available',
    icon: Compass,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: ROUTES.MAP_TAB}),
  },
  {
    id: 'weather_forecast',
    title: 'Weather Forecast',
    desc: 'Live 7-day agricultural weather outlook powered by Open-Meteo (CC-BY-4.0).',
    status: 'Available',
    icon: CloudSun,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: ROUTES.HOME_TAB, params: { screen: ROUTES.WEATHER }}),
  },
  {
    id: 'soil_assessment',
    title: 'Soil Assessment',
    desc: 'Modelled soil pH, USDA texture, sand/clay/silt, and organic carbon via ISRIC SoilGrids.',
    status: 'Available',
    icon: Sprout,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: ROUTES.MAP_TAB}),
  },
  {
    id: 'crop_planning',
    title: 'Crop Planning & Seasons',
    desc: 'Track sowing dates, expected harvest windows, and Pakistani crop requirement thresholds.',
    status: 'Available',
    icon: Calendar,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: ROUTES.FIELDS_TAB, params: { screen: ROUTES.ADD_SEASON }}),
  },
  {
    id: 'farm_operations',
    title: 'Farm Operations & Tasks',
    desc: 'Schedule and manage irrigation, fertilization, scouting, and harvesting operations.',
    status: 'Available',
    icon: CheckSquare,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: ROUTES.TASKS_TAB}),
  },
  {
    id: 'crop_monitoring',
    title: 'Crop Health Monitoring (NDVI)',
    desc: 'Satellite Sentinel-2 NDVI/NDRE canopy stress monitoring over mapped parcels.',
    status: 'Pending Integration',
    icon: Leaf,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: ROUTES.HOME_TAB, params: { screen: ROUTES.CROP_HEALTH }}),
  },
  {
    id: 'irrigation_advisory',
    title: 'Irrigation Advisory',
    desc: 'Evapotranspiration-based water scheduling integrated with canal & sensor feeds.',
    status: 'Planned',
    icon: Droplets,
    action: null,
  },
  {
    id: 'marketplace',
    title: 'Smart Market',
    desc: 'Sell my crop, edit offers and mark produce as sold.',
    status: 'Available',
    icon: ShoppingBag,
    action: nav => nav.getParent().navigate(ROUTES.MAIN_TABS, {screen: 'FarmerMarketTab'}),
  },
  {
    id: 'machinery',
    title: 'Machinery Services',
    desc: 'Tractor, laser-leveler, and harvester booking with local service providers.',
    status: 'Planned',
    icon: Tractor,
    action: null,
  },
  {
    id: 'advisory',
    title: 'Agronomist Advisory',
    desc: 'Direct consultation with certified agricultural extension officers.',
    status: 'Planned',
    icon: MessageSquare,
    action: null,
  },
];

export function ServicesScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Agricultural Services"
        subtitle="AeroGreen modular platform catalog"
        onMenu={() => navigation.getParent()?.openDrawer?.()}
        dark
      />
      <ScrollView style={styles.scrollWrap} contentContainerStyle={styles.scroll}>
        <Text style={styles.intro}>
          Services implemented for the 40% FYP evaluation milestone open directly. Partner-dependent
          modules are transparently marked as Planned or Pending Integration.
        </Text>

        {SERVICES.map(svc => {
          const Icon = svc.icon;
          const isReady = svc.status === 'Available';
          return (
            <Pressable
              key={svc.id}
              onPress={() => {
                if (svc.action) {
                  svc.action(navigation);
                } else {
                  navigation.navigate(ROUTES.SERVICE_DETAILS, { service: svc });
                }
              }}>
              <Card style={styles.card}>
                <View style={styles.row}>
                  <View style={[styles.iconWrap, !isReady && styles.iconWrapMuted]}>
                    <Icon size={20} color={isReady ? colors.primary : colors.textSecondary} />
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.titleRow}>
                      <Text style={styles.title}>{svc.title}</Text>
                      <StatusBadge
                        label={svc.status}
                        tone={isReady ? 'success' : svc.status === 'Pending Integration' ? 'info' : 'neutral'}
                      />
                    </View>
                    <Text style={styles.desc}>{svc.desc}</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  scrollWrap: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: 100 },
  intro: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  card: { marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconWrapMuted: { backgroundColor: colors.background },
  flex: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: { ...typography.subtitle, color: colors.textPrimary, flex: 1, marginRight: spacing.xs },
  desc: { ...typography.caption, color: colors.textSecondary },
});

export default ServicesScreen;
