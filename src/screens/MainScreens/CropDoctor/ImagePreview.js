import {feedback} from '../../../utils/feedback';
import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Image as ImageIcon, Sparkles, Sun, Trash2 } from 'lucide-react-native';
import { AnalysisLoader } from '../../../components/AnalysisLoader';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { TextInputField } from '../../../components/common/TextInputField';
import { ROUTES } from '../../../constants/routes';
import { cropDoctorService } from '../../../services/cropDoctorService';
import { colors, radii, spacing, typography } from '../../../theme';
import { extractApiError } from '../../../utils/formatters';
import { validateSelectedPlantImage } from '../../../utils/imageValidation';
import {
  capturePlantPhotoFromCamera,
  pickPlantPhotoFromGallery,
} from '../../../utils/plantImagePicker';

const CROP_OPTIONS = ['Wheat', 'Rice', 'Cotton', 'Tomato', 'Potato', 'Maize', 'Chili', 'Okra', 'Other'];
const PLANT_PARTS = ['Leaf', 'Stem', 'Fruit', 'Flower', 'Whole Plant'];
const DEV_SCENARIOS = [
  { key: '', label: 'Auto (Inconclusive for arbitrary photo)' },
  { key: 'nitrogen_deficiency', label: 'Scenario A · Nitrogen Deficiency' },
  { key: 'magnesium_deficiency', label: 'Scenario B · Magnesium Deficiency' },
  { key: 'early_blight', label: 'Scenario C · Early Blight' },
  { key: 'healthy_plant', label: 'Scenario D · Healthy Plant' },
  { key: 'unknown_condition', label: 'Scenario E · Unknown Condition' },
];

export function ImagePreview({ navigation, route }) {
  const [imageAsset, setImageAsset] = useState(route?.params?.imageAsset || null);
  const [plantType, setPlantType] = useState(route?.params?.presetPlantType || '');
  const [affectedPart, setAffectedPart] = useState(route?.params?.presetPart || 'Leaf');
  const [symptomDescription, setSymptomDescription] = useState('');
  const [demoScenario, setDemoScenario] = useState(route?.params?.presetScenario || '');

  const [analyzing, setAnalyzing] = useState(false);
  const [statusText, setStatusText] = useState('Uploading plant image...');
  const [uploadProgress, setUploadProgress] = useState(0);

  const validation = validateSelectedPlantImage(imageAsset);

  async function handleRetake() {
    const next = await capturePlantPhotoFromCamera();
    if (next) {
      setImageAsset(next);
    }
  }

  async function handleChangeImage() {
    const next = await pickPlantPhotoFromGallery();
    if (next) {
      setImageAsset(next);
    }
  }

  function handleRemoveImage() {
    setImageAsset(null);
  }

  async function handleAnalyze() {
    if (!validation.valid) {
      feedback.warning('Invalid Image', validation.error);
      return;
    }

    setAnalyzing(true);
    setUploadProgress(0);
    setStatusText('Uploading plant image...');

    try {
      const report = await cropDoctorService.analyzePlantImage({
        imageAsset,
        plantType: plantType || null,
        affectedPart: affectedPart || null,
        symptomDescription: symptomDescription || null,
        demoScenario: __DEV__ && demoScenario ? demoScenario : null,
        onUploadProgress: pct => {
          setUploadProgress(pct);
          if (pct < 85) {
            setStatusText('Uploading plant image...');
          } else {
            setStatusText('Validating & processing analysis request...');
          }
        },
      });

      setStatusText('Preparing plant health report...');
      setAnalyzing(false);
      navigation.replace(ROUTES.CROP_DOCTOR_RESULT, {
        report,
        localImageUri: imageAsset.uri,
      });
    } catch (err) {
      setAnalyzing(false);
      feedback.error(
        'Analysis Failed',
        extractApiError(err, 'Could not analyze plant image. Check your backend connection and try again.'),
      );
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Image Preview"
        subtitle="Confirm image clarity before analysis"
        onBack={() => navigation.goBack()}
        dark
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <Card style={styles.card}>
            {imageAsset?.uri ? (
              <View style={styles.previewWrap}>
                <Image
                  source={{ uri: imageAsset.uri }}
                  style={styles.previewImage}
                  resizeMode="cover"
                />
                <Pressable onPress={handleRemoveImage} style={styles.removeBtn}>
                  <Trash2 size={16} color={colors.white} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.emptyPreview}>
                <Text style={styles.emptyTitle}>No Image Selected</Text>
                <Text style={styles.emptySub}>
                  Take a photo or choose a JPEG/PNG image from your gallery to enable analysis.
                </Text>
              </View>
            )}

            <View style={styles.actionRow}>
              <Button
                title="Retake Photo"
                variant="outline"
                onPress={handleRetake}
                icon={<Camera size={15} color={colors.primary} />}
                style={styles.halfLeft}
              />
              <Button
                title="Change Image"
                variant="outline"
                onPress={handleChangeImage}
                icon={<ImageIcon size={15} color={colors.primary} />}
                style={styles.halfRight}
              />
            </View>

            <View style={styles.tipBox}>
              <Sun size={15} color={colors.secondary} />
              <Text style={styles.tipText}>
                For best results, photograph the affected leaf or fruit closely in natural daylight
                without harsh shadows or blur.
              </Text>
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Optional Plant Context</Text>

            <Text style={styles.label}>Crop / Plant Type (Optional)</Text>
            <View style={styles.chipRow}>
              {CROP_OPTIONS.map(crop => (
                <Pressable
                  key={crop}
                  onPress={() => setPlantType(plantType === crop ? '' : crop)}
                  style={[styles.chip, plantType === crop && styles.chipActive]}>
                  <Text style={[styles.chipText, plantType === crop && styles.chipTextActive]}>
                    {crop}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Affected Plant Part (Optional)</Text>
            <View style={styles.chipRow}>
              {PLANT_PARTS.map(part => (
                <Pressable
                  key={part}
                  onPress={() => setAffectedPart(part)}
                  style={[styles.chip, affectedPart === part && styles.chipActive]}>
                  <Text style={[styles.chipText, affectedPart === part && styles.chipTextActive]}>
                    {part}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInputField
              label="Symptom Description (Optional)"
              value={symptomDescription}
              onChangeText={setSymptomDescription}
              multiline
              placeholder="e.g. Yellowing started on lower leaves after recent irrigation..."
            />
          </Card>

          {__DEV__ ? (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>FYP Evaluation Scenario Selector (Dev Only)</Text>
              <Text style={styles.devHint}>
                In production, this selector is hidden and arbitrary photos return an inconclusive
                result until a validated ML model is deployed.
              </Text>
              <View style={styles.chipRow}>
                {DEV_SCENARIOS.map(sc => (
                  <Pressable
                    key={sc.key || 'auto'}
                    onPress={() => setDemoScenario(sc.key)}
                    style={[styles.chip, demoScenario === sc.key && styles.chipActive]}>
                    <Text
                      style={[styles.chipText, demoScenario === sc.key && styles.chipTextActive]}>
                      {sc.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}

          <Button
            title="Analyze Plant"
            onPress={handleAnalyze}
            disabled={!validation.valid || analyzing}
            icon={<Sparkles size={17} color={colors.white} />}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <AnalysisLoader
        visible={analyzing}
        imageUri={imageAsset?.uri}
        statusText={statusText}
        uploadProgress={uploadProgress}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  flex: { flex: 1 },
  bodyScroll: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  previewWrap: {
    position: 'relative',
    width: '100%',
    height: 230,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.deepPine,
    marginBottom: spacing.md,
  },
  previewImage: { width: '100%', height: '100%' },
  removeBtn: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(201, 75, 75, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPreview: {
    height: 160,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  emptyTitle: { ...typography.subtitle, color: colors.textPrimary },
  emptySub: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: 4 },
  actionRow: { flexDirection: 'row', marginBottom: spacing.md },
  halfLeft: { flex: 1, marginRight: spacing.xs },
  halfRight: { flex: 1, marginLeft: spacing.xs },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.softGreen,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  tipText: { ...typography.caption, color: colors.primary, flex: 1, marginLeft: spacing.sm },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  devHint: { ...typography.micro, color: colors.textSecondary, marginBottom: spacing.sm },
  label: { ...typography.captionBold, color: colors.textPrimary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.round,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary },
  chipTextActive: { color: colors.white, fontWeight: '600' },
});

export default ImagePreview;
