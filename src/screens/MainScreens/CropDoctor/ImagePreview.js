// AeroGreen B0 opt-in v1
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

import {TestPanel} from './AGPhase3Panel';
const CROP_OPTIONS = ['Tomato','Potato'];

const TEST_CROPS = [
  'Apple', 'Blueberry', 'Cherry', 'Corn', 'Grape', 'Orange', 'Peach',
  'Bell pepper', 'Potato', 'Raspberry', 'Soybean', 'Squash', 'Strawberry', 'Tomato',
];

export function ImagePreview({ navigation, route }) {
  const [imageAsset, setImageAsset] = useState(route?.params?.imageAsset || null);
  const [plantType, setPlantType] = useState(route?.params?.presetPlantType || '');
  
  const [symptomDescription, setSymptomDescription] = useState('');
  const [demoScenario, setDemoScenario] = useState(route?.params?.presetScenario || '');

  const [analyzing, setAnalyzing] = useState(false);
  const [statusText, setStatusText] = useState('Uploading plant image...');
  const [uploadProgress, setUploadProgress] = useState(0);

  const affectedPart = demoScenario ? route?.params?.presetPart || 'Leaf' : 'Leaf';
  const [candidate, setCandidate] = useState(false);
  const crops = candidate ? TEST_CROPS : CROP_OPTIONS;
  const ready=Boolean(__DEV__ && demoScenario)||crops.includes(plantType);
  const validation = validateSelectedPlantImage(imageAsset);

  async function handleRetake() {
    const next = await capturePlantPhotoFromCamera();
    if (next) {
      setCandidate(false); setPlantType(''); setDemoScenario(''); setImageAsset(next);
    }
  }

  async function handleChangeImage() {
    const next = await pickPlantPhotoFromGallery();
    if (next) {
      setCandidate(false); setPlantType(''); setDemoScenario(''); setImageAsset(next);
    }
  }

  function handleRemoveImage() {
    setCandidate(false); setPlantType(''); setDemoScenario(''); setImageAsset(null);
  }

  async function handleAnalyze() {
    if(!ready || analyzing)return;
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
        candidate,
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
        retryAsset:demoScenario?null:imageAsset,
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
        title="Leaf check"
        subtitle="Choose your crop and check the photo"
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
          <TestPanel asset={imageAsset} navigation={navigation} retake={handleRetake}
            gallery={handleChangeImage} initialCrop={route?.params?.b0Crop} demo={demoScenario} locked={analyzing}>
          {demoScenario ? <Card style={styles.card}><Text style={styles.sectionTitle}>Reference example</Text><Text style={styles.label}>This uses a saved answer. Choose a new photo to run the model.</Text></Card> :
          <Card style={styles.card}>
            {__DEV__ && (
              <Pressable accessibilityRole="switch" accessibilityState={{checked:candidate}}
                disabled={analyzing}
                onPress={() => { setCandidate(!candidate); setPlantType(''); }}
                style={{backgroundColor:colors.softGreen,padding:14,borderRadius:12,marginBottom:12}}>
                <Text style={{color:colors.primary,fontWeight:'700'}}>
                  Experimental candidate 01 · {candidate ? 'On' : 'Off'}
                </Text>
                <Text style={{color:colors.textSecondary,marginTop:4}}>
                  {candidate ? 'Testing only · not field validated. Confirm the crop below. Scores are uncalibrated across all 38 classes.' : 'Pilot selected. Tap to test the candidate for this photo.'}
                </Text>
              </Pressable>
            )}
            <Text style={styles.sectionTitle}>1 · Which plant is this?</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
              {crops.map(crop=><Pressable key={crop} accessibilityRole="radio" accessibilityState={{checked:plantType===crop}} onPress={()=>setPlantType(crop)}
                 style={{flex:1,minWidth:candidate?112:0,minHeight:48,borderRadius:14,justifyContent:'center',alignItems:'center',backgroundColor:plantType===crop?colors.primary:colors.softGreen}}>
                  <Text style={{fontWeight:'700',fontSize:16,color:plantType===crop?'white':colors.primary}}>{plantType===crop?'✓ ':''}{crop}</Text>
              </Pressable>)}
            </View>
            <Text accessibilityLiveRegion="polite" style={{fontSize:14,lineHeight:20,color:colors.textSecondary,marginTop:10}}>{plantType?'Selected · '+plantType+' leaf':'Select a crop to enable the scan. Other plants are not supported yet.'}</Text>
          </Card>}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>{demoScenario?'Sample photo':'2 · Check the whole leaf'}</Text>
            {imageAsset?.uri?<View style={styles.previewWrap}>
              <Image source={{uri:imageAsset.uri}} style={styles.previewImage} resizeMode="contain"/>
              <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={6} onPress={handleRemoveImage} style={styles.removeBtn}><Trash2 size={17} color="white"/></Pressable>
            </View>:null}
            <View style={{flexDirection:'row',gap:10,marginBottom:12}}>
              {[[Camera,'Camera',handleRetake],[ImageIcon,'Gallery',handleChangeImage]].map(([Icon,name,fn])=>
                <Pressable accessibilityRole="button" key={name} onPress={fn} style={{flex:1,minHeight:44,borderWidth:1,borderColor:colors.border,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:6,borderRadius:12}}>
                  <Icon size={17} color={colors.primary}/><Text style={{color:colors.primary,fontWeight:'600'}}>{name}</Text></Pressable>)}
            </View>
            <View style={styles.tipBox}><Sun size={17} color={colors.primary}/><Text style={styles.tipText}>{validation.valid?'One leaf, in focus, with all edges visible. Use even daylight and a plain background.':validation.error}</Text></View>
          </Card>
          <Button title={demoScenario?'View sample':plantType?'Check '+plantType.toLowerCase()+' leaf':'Select a crop first'}
            onPress={handleAnalyze} disabled={!validation.valid || !ready || analyzing} icon={<Sparkles size={17} color="white"/>}/>
          {!candidate&&!demoScenario&&<Text style={{marginVertical:12,fontSize:13,lineHeight:19,color:colors.textSecondary}}>Checks healthy appearance, early blight and late blight only. Notes do not affect the model score.</Text>}
          <TextInputField label="Notes (optional)" value={symptomDescription} onChangeText={setSymptomDescription} multiline placeholder="When did you notice the change?"/>
          </TestPanel>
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
