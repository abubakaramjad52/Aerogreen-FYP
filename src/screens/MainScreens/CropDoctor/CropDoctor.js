// AeroGreen Hybrid5E 01
// AeroGreen Doctor4 integration
import {Shortcuts} from '../../../components/doctor4/Care';
// AeroGreen B0 opt-in v1
import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { ChevronRight, History, Sparkles } from 'lucide-react-native';
import { AppImages } from '../../../AppImages';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { Card } from '../../../components/common/Card';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { DeficiencyCard } from '../../../components/DeficiencyCard';
import { DiseaseCard } from '../../../components/DiseaseCard';
import { ImageUploadCard } from '../../../components/ImageUploadCard';
import { ROUTES } from '../../../constants/routes';
import { cropDoctorService } from '../../../services/cropDoctorService';
import { colors, radii, shadows, spacing, typography } from '../../../theme';
import { formatDateShort } from '../../../utils/formatters';
import {
  capturePlantPhotoFromCamera,
  pickPlantPhotoFromGallery,
} from '../../../utils/plantImagePicker';

const DEMO_SAMPLES = [
  {
    key: 'nitrogen_deficiency',
    label: 'Scenario A · Nitrogen Deficiency',
    plantType: 'Maize',
    affectedPart: 'Leaf',
    image: AppImages.deficiencies.nitrogen_deficiency,
    fileName: 'demo_nitrogen_deficiency.jpg',
  },
  {
    key: 'magnesium_deficiency',
    label: 'Scenario B · Magnesium Deficiency',
    plantType: 'Tomato',
    affectedPart: 'Leaf',
    image: AppImages.deficiencies.magnesium_deficiency,
    fileName: 'demo_magnesium_deficiency.jpg',
  },
  {
    key: 'early_blight',
    label: 'Scenario C · Early Blight',
    plantType: 'Tomato',
    affectedPart: 'Leaf',
    image: AppImages.diseases.early_blight,
    fileName: 'demo_early_blight.jpg',
  },
  {
    key: 'healthy_plant',
    label: 'Scenario D · Healthy Plant',
    plantType: 'Tomato',
    affectedPart: 'Leaf',
    image: AppImages.healthy.healthy_leaf,
    fileName: 'demo_healthy_leaf.jpg',
  },
];

export function CropDoctor({ navigation }) {
  const [diseases, setDiseases] = useState([]);
  const [deficiencies, setDeficiencies] = useState([]);
  const [history, setHistory] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const [dList, nList, hList] = await Promise.all([
        cropDoctorService.getDiseases(),
        cropDoctorService.getDeficiencies(),
        cropDoctorService.getHistory(false),
      ]);
      setDiseases(dList);
      setDeficiencies(nList);
      setHistory(hList);
    } catch {
      // Non-blocking: upload and reference UI remain usable
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData(false);
    }, [loadData]),
  );

  async function handleTakePhoto() {
    const asset = await capturePlantPhotoFromCamera();
    if (asset) {
      navigation.navigate(ROUTES.CROP_DOCTOR_PREVIEW, { imageAsset: asset });
    }
  }

  async function handlePickGallery() {
    const asset = await pickPlantPhotoFromGallery();
    if (asset) {
      navigation.navigate(ROUTES.CROP_DOCTOR_PREVIEW, { imageAsset: asset });
    }
  }

  function handleOpenDemoSample(sample) {
    const resolved = Image.resolveAssetSource(sample.image);
    navigation.navigate(ROUTES.CROP_DOCTOR_PREVIEW, {
      imageAsset: {
        uri: resolved?.uri,
        type: 'image/jpeg',
        fileName: sample.fileName,
        width: resolved?.width || 640,
        height: resolved?.height || 640,
      },
      presetPlantType: sample.plantType,
      presetPart: sample.affectedPart,
      presetScenario: sample.key,
    });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="AI Crop Doctor"
        subtitle="Plant Disease & Nutrient Deficiency Guide"
        onBack={() => navigation.goBack()}
        dark
        rightElement={
          <Pressable
            onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_HISTORY)}
            style={styles.historyBtn}
            accessibilityLabel="Open Scan History">
            <History size={18} color={colors.white} />
          </Pressable>
        }
      />

      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}>
        {/* Agricultural Diagnostic Hero Banner */}
        <View style={styles.heroCard}>
          <Image
            source={AppImages.banners.cropDoctorHero}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroOverlay}>
            <View style={styles.demoTag}>
              <Text style={styles.demoTagText}>EXPERIMENTAL · LEAF CHECK</Text>
            </View>
            <Text style={styles.heroTitle}>Check a leaf</Text>
            <Text style={styles.heroSub}>
              Photograph one whole leaf. Pilot supports tomato and potato.
            </Text>
          </View>
        </View>

        <Shortcuts navigation={navigation}/>
        {/* Native Camera & Gallery Upload Section */}
        <View style={styles.sectionWrap}>
          <ImageUploadCard onTakePhoto={handleTakePhoto} onPickGallery={handlePickGallery} />
        </View>

        {/* FYP Evaluation Reference Samples */}
        {__DEV__ ? (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHead}>
              <View style={styles.rowCenter}>
                <Sparkles size={16} color={colors.primary} />
                <Text style={styles.sectionTitle}>Evaluation Reference Samples (Dev)</Text>
              </View>
            </View>
            <Text style={styles.sectionHint}>
              These examples use saved answers. Use the camera or gallery for the test model.
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {DEMO_SAMPLES.map(sample => (
                <Pressable
                  key={sample.key}
                  onPress={() => handleOpenDemoSample(sample)}
                  style={styles.sampleCard}>
                  <Image source={sample.image} style={styles.sampleThumb} resizeMode="cover" />
                  <Text style={styles.sampleLabel} numberOfLines={2}>
                    {sample.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Educational Reference: Common Plant Diseases */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Common Plant Diseases ({diseases.length})</Text>
            <StatusBadge label="Infectious Pathogens" tone="error" />
          </View>
          <FlatList
            horizontal
            data={diseases}
            keyExtractor={item => item.id}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <DiseaseCard
                disease={item}
                onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_DISEASE, { disease: item })}
              />
            )}
          />
        </View>

        {/* Educational Reference: Nutrient Deficiencies */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Nutrient Deficiencies ({deficiencies.length})</Text>
            <StatusBadge label="Abiotic Nutrition" tone="warning" />
          </View>
          <FlatList
            horizontal
            data={deficiencies}
            keyExtractor={item => item.id}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <DeficiencyCard
                deficiency={item}
                onPress={() =>
                  navigation.navigate(ROUTES.CROP_DOCTOR_DEFICIENCY, { deficiency: item })
                }
              />
            )}
          />
        </View>

        {/* Authenticated User Recent Scan History */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Recent Scans</Text>
            <Pressable onPress={() => navigation.navigate(ROUTES.CROP_DOCTOR_HISTORY)}>
              <Text style={styles.linkText}>View All ({history.length}) →</Text>
            </Pressable>
          </View>

          {history.length === 0 ? (
            <Card>
              <Text style={styles.emptyText}>
                No plant scans yet. Capture or upload a plant photo above to create your first
                PostgreSQL-backed health report.
              </Text>
            </Card>
          ) : (
            history.slice(0, 3).map(item => (
              <Pressable
                key={item.id}
                onPress={() =>
                  navigation.navigate(ROUTES.CROP_DOCTOR_REPORT_DETAILS, { reportId: item.id })
                }>
                <Card style={styles.historyCard}>
                  <View style={styles.historyRow}>
                    <Image
                      source={cropDoctorService.getPrivateImageSource(item.image_endpoint)}
                      style={styles.historyThumb}
                      resizeMode="cover"
                    />
                    <View style={styles.flex}>
                      <Text style={styles.historyTitle} numberOfLines={1}>
                        {item.condition_name}
                      </Text>
                      <Text style={styles.historyMeta}>
                        {item.condition_category} · {formatDateShort(item.created_at)}
                      </Text>
                      <StatusBadge
                        label={item.is_saved ? 'Saved Report' : item.analysis_mode==='ml_model'?(item.model_version?.startsWith('hybrid-5e-') ? 'Hybrid test' : item.model_version?.startsWith('b0-test-')?'B0 test':'Pilot'):'Demo Scan'}
                        tone={item.is_saved ? 'success' : 'neutral'}
                        style={styles.mtXs}
                      />
                    </View>
                    <ChevronRight size={18} color={colors.textSecondary} />
                  </View>
                </Card>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  historyBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  heroCard: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.deepPine,
    marginBottom: spacing.lg,
    ...shadows.floating,
  },
  heroImage: {
    width: '100%',
    height: 170,
  },
  heroOverlay: {
    padding: spacing.lg,
    backgroundColor: colors.deepPine,
  },
  demoTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(217, 154, 53, 0.22)',
    borderRadius: radii.round,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    marginBottom: spacing.xs,
  },
  demoTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F3C978',
    letterSpacing: 0.8,
  },
  heroTitle: {
    ...typography.h2,
    color: colors.white,
    marginBottom: spacing.xs,
  },
  heroSub: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.84)',
  },
  sectionWrap: { marginBottom: spacing.xl },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginLeft: 4,
  },
  sectionHint: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  sampleCard: {
    width: 144,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginRight: spacing.sm,
    ...shadows.card,
  },
  sampleThumb: { width: '100%', height: 84, backgroundColor: colors.softGreen },
  sampleLabel: {
    ...typography.micro,
    color: colors.primary,
    fontWeight: '600',
    padding: spacing.sm,
  },
  linkText: { ...typography.captionBold, color: colors.primary },
  emptyText: { ...typography.caption, color: colors.textSecondary },
  historyCard: { marginBottom: spacing.sm, padding: spacing.md },
  historyRow: { flexDirection: 'row', alignItems: 'center' },
  historyThumb: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    backgroundColor: colors.softGreen,
    marginRight: spacing.md,
  },
  flex: { flex: 1, marginRight: spacing.sm },
  historyTitle: { ...typography.subtitle, color: colors.textPrimary },
  historyMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  mtXs: { marginTop: 4 },
});

export default CropDoctor;
