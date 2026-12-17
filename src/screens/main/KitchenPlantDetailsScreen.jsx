import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Droplets,
  Layers,
  Leaf,
  Ruler,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Sprout,
  Sun,
  Thermometer,
} from 'lucide-react-native';
import { AppImages } from '../../AppImages';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ROUTES } from '../../constants/routes';
import { getKitchenPlantById } from '../../data/kitchenGardeningData';
import { colors, radii, shadows, spacing, typography } from '../../theme';

export function KitchenPlantDetailsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const plant =
    route?.params?.plant || getKitchenPlantById(route?.params?.plantId);

  if (!plant) {
    return (
      <View style={styles.emptyRoot}>
        <Text style={styles.emptyText}>Plant details not found.</Text>
        <Button title="Go Back" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  const quickSpecs = [
    {
      label: 'Germination',
      value: plant.germinationDays,
      icon: Clock,
      tint: '#E6F3E8',
      color: '#146B3A',
    },
    {
      label: 'Harvest In',
      value: plant.harvestDays,
      icon: Calendar,
      tint: '#FDF6E7',
      color: '#B7791F',
    },
    {
      label: 'Ideal Temp',
      value: plant.idealTemp,
      icon: Thermometer,
      tint: '#EBF3F9',
      color: '#2B6E9B',
    },
    {
      label: 'Sowing Depth',
      value: plant.sowingDepth,
      icon: Ruler,
      tint: '#F2ECFA',
      color: '#6C47A3',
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
        showsVerticalScrollIndicator={false}>
        {/* Botanical Hero Wave Header */}
        <View
          style={[
            styles.heroWrap,
            { height: 224 + insets.top },
          ]}>
          <Image
            source={AppImages.banners.kitchenGardening}
            style={styles.heroImg}
            resizeMode="cover"
          />
          <Svg
            style={StyleSheet.absoluteFill}
            width="100%"
            height="100%"
            viewBox="0 0 400 280"
            preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="plantHeroScrim" x1="0" y1="0" x2="1" y2="0.8">
                <Stop offset="0" stopColor="#083A20" stopOpacity="0.90" />
                <Stop offset="0.58" stopColor="#125C34" stopOpacity="0.68" />
                <Stop offset="1" stopColor="#0A3A1E" stopOpacity="0.45" />
              </LinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="400"
              height="280"
              fill="url(#plantHeroScrim)"
            />
          </Svg>

          <View style={[styles.heroInner, { paddingTop: insets.top + 12 }]}>
            <View style={styles.heroTopRow}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
              hitSlop={10}>
              <ArrowLeft size={20} color="#FFFFFF" />
            </Pressable>
            <View style={styles.topPills}>
              <View style={styles.tagPill}>
                <Sprout size={12} color="#8CD447" />
                <Text style={styles.tagPillText}>{plant.propagation}</Text>
              </View>
              <View style={[styles.tagPill, styles.catPill]}>
                <Text style={styles.tagPillText}>{plant.category}</Text>
              </View>
            </View>
          </View>

          <View style={styles.heroBody}>
            <Text style={styles.heroName}>
              {plant.name} ({plant.urduName})
            </Text>
            <Text style={styles.scientific}>{plant.scientificName}</Text>
            <View style={styles.metaPillsRow}>
              <View style={styles.infoChip}>
                <Calendar size={12} color="#C7E8C9" />
                <Text style={styles.infoChipText}>{plant.season}</Text>
              </View>
              <View style={styles.infoChip}>
                <Sparkles size={12} color="#F5D378" />
                <Text style={styles.infoChipText}>{plant.difficulty}</Text>
              </View>
            </View>
          </View>
          </View>

          <Svg
            width="100%"
            height="48"
            viewBox="0 0 400 48"
            preserveAspectRatio="none"
            style={styles.waveSvg}>
            <Path
              d="M0 24 C85 4 165 34 260 36 C328 38 370 22 400 6 L400 48 L0 48 Z"
              fill="#74B05B"
              fillOpacity="0.52"
            />
            <Path
              d="M0 34 C72 12 152 38 248 40 C320 42 368 24 400 4 L400 48 L0 48 Z"
              fill={colors.background}
            />
          </Svg>
        </View>

        <View style={styles.body}>
          {/* Quick 2x2 Seed & Growth Metrics */}
          <View style={styles.specGrid}>
            {quickSpecs.map(spec => {
              const Icon = spec.icon;
              return (
                <View key={spec.label} style={styles.specCard}>
                  <View
                    style={[styles.specIcon, { backgroundColor: spec.tint }]}>
                    <Icon size={17} color={spec.color} />
                  </View>
                  <Text style={styles.specLabel}>{spec.label}</Text>
                  <Text style={styles.specValue}>{spec.value}</Text>
                </View>
              );
            })}
          </View>

          {/* Sunlight, Watering & Spacing */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Sunlight, Water &amp; Spacing</Text>
            <View style={styles.detailRow}>
              <View style={[styles.rowIcon, { backgroundColor: '#FDF6E7' }]}>
                <Sun size={16} color={colors.warning} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>Daily Sunlight</Text>
                <Text style={styles.rowVal}>{plant.sunlight}</Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={[styles.rowIcon, { backgroundColor: '#EBF3F9' }]}>
                <Droplets size={16} color={colors.info} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>Watering Schedule</Text>
                <Text style={styles.rowVal}>{plant.watering}</Text>
              </View>
            </View>

            <View style={[styles.detailRow, styles.lastDetailRow]}>
              <View style={[styles.rowIcon, { backgroundColor: '#E6F3E8' }]}>
                <Ruler size={16} color="#146B3A" />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>Plant Spacing</Text>
                <Text style={styles.rowVal}>{plant.spacing}</Text>
              </View>
            </View>
          </Card>

          {/* Container & Soil Mix */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Container &amp; Soil Mix</Text>
            <View style={styles.detailRow}>
              <View style={[styles.rowIcon, { backgroundColor: '#E6F3E8' }]}>
                <Layers size={16} color="#146B3A" />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>Recommended Container</Text>
                <Text style={styles.rowVal}>{plant.potDepth}</Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <View style={[styles.rowIcon, { backgroundColor: '#FDF6E7' }]}>
                <Leaf size={16} color="#B7791F" />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>Soil Mix (pH {plant.soilPh})</Text>
                <Text style={styles.rowVal}>{plant.soilMix}</Text>
              </View>
            </View>

            <View style={[styles.detailRow, styles.lastDetailRow]}>
              <View style={[styles.rowIcon, { backgroundColor: '#EBF3F9' }]}>
                <Sprout size={16} color="#2B6E9B" />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowLabel}>Organic Feeding</Text>
                <Text style={styles.rowVal}>{plant.fertilizer}</Text>
              </View>
            </View>
          </Card>

          {/* Step-by-Step Seed Sowing & Growing Guide */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>
              Step-by-Step Sowing &amp; Care
            </Text>
            {plant.steps.map((step, idx) => (
              <View
                key={idx}
                style={[
                  styles.stepRow,
                  idx === plant.steps.length - 1 && styles.lastStepRow,
                ]}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{idx + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </Card>

          {/* Pest & Disease Watch */}
          <Card style={styles.card}>
            <View style={styles.cardTitleRow}>
              <ShieldAlert size={18} color={colors.warning} />
              <Text style={[styles.sectionTitle, styles.titleWithIcon]}>
                Pest &amp; Health Watch
              </Text>
            </View>
            <Text style={styles.bodyText}>{plant.pestsAndCare}</Text>

            <View style={styles.tipBox}>
              <Text style={styles.tipTitle}>Gardener&apos;s Pro Tip</Text>
              <Text style={styles.tipText}>{plant.tip}</Text>
            </View>
          </Card>

          {/* Companion Plants */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Companion Plants</Text>
            <View style={styles.companionRow}>
              {plant.companions.map(comp => (
                <View key={comp} style={styles.companionChip}>
                  <Text style={styles.companionText}>{comp}</Text>
                </View>
              ))}
            </View>
          </Card>

          <Button
            title="Check Leaf Health in AI Crop Doctor"
            onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_STACK)}
            icon={<ScanLine size={17} color={colors.white} />}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  emptyRoot: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  scroll: {
    paddingBottom: spacing.xxxl + 16,
  },
  heroWrap: {
    position: 'relative',
    width: '100%',
    backgroundColor: '#0A3E23',
    overflow: 'hidden',
  },
  heroInner: {
    paddingHorizontal: spacing.lg,
  },
  heroImg: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(8, 42, 22, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topPills: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 42, 22, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(140, 212, 71, 0.35)',
    borderRadius: radii.round,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  catPill: {
    marginLeft: 6,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  tagPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 5,
  },
  heroBody: {
    paddingHorizontal: 2,
  },
  heroName: {
    fontSize: 25,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  scientific: {
    fontSize: 13.5,
    fontStyle: 'italic',
    color: '#C7E8C9',
    marginTop: 2,
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
  },
  infoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: radii.round,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 8,
    marginBottom: 4,
  },
  infoChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 5,
  },
  waveSvg: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
  },
  body: {
    paddingHorizontal: spacing.lg,
    marginTop: 4,
  },
  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  specCard: {
    width: '48.4%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#E3ECE4',
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
    ...shadows.card,
  },
  specIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs + 2,
  },
  specLabel: {
    fontSize: 11.5,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  specValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#113B26',
    marginTop: 2,
  },
  card: {
    marginBottom: spacing.md,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: '#113B26',
    marginBottom: spacing.md,
  },
  titleWithIcon: {
    marginBottom: 0,
    marginLeft: spacing.xs + 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingBottom: spacing.md,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#ECF1ED',
  },
  lastDetailRow: {
    paddingBottom: 0,
    marginBottom: 0,
    borderBottomWidth: 0,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#146B3A',
    marginBottom: 2,
  },
  rowVal: {
    fontSize: 13.5,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  lastStepRow: {
    marginBottom: 0,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#146B3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stepText: {
    flex: 1,
    fontSize: 13.5,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  bodyText: {
    fontSize: 13.5,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  tipBox: {
    marginTop: spacing.md,
    backgroundColor: '#EEF7EF',
    borderLeftWidth: 3.5,
    borderLeftColor: '#146B3A',
    borderRadius: radii.md,
    padding: spacing.md,
  },
  tipTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#146B3A',
    marginBottom: 3,
  },
  tipText: {
    fontSize: 13,
    color: '#1B3828',
    lineHeight: 19,
  },
  companionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  companionChip: {
    backgroundColor: '#EEF7EF',
    borderWidth: 1,
    borderColor: '#CBE0CD',
    borderRadius: radii.round,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  companionText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#146B3A',
  },
});

export default KitchenPlantDetailsScreen;
