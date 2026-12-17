import React, { useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  ArrowLeft,
  ArrowRight,
  CloudSun,
  Compass,
  Globe,
  MapPin,
  ScanSearch,
  UserPlus,
} from 'lucide-react-native';
import AppImages from '../../AppImages';
import {
  AuthOutlineButton,
  AuthPrimaryButton,
} from '../../components/auth/AuthButtons';
import { AeroGreenLeafMark } from '../../components/auth/AuthShell';
import { ROUTES } from '../../constants/routes';
import { useLanguage } from '../../context/LanguageContext';
import { radii } from '../../theme';

export const ONBOARDING_SEEN_KEY = '@aerogreen_onboarding_seen';

const CANVAS_BG = '#FAFBF9';

const SLIDES = [
  {
    key: 'gis',
    image: AppImages.banners.gisSuitability,
    icon: MapPin,
    eyebrow: 'GIS FIELD MAPPING',
    title: 'Map Your Land with Precision',
    description:
      'Trace field polygons directly over satellite and hybrid maps to calculate verified PostGIS area in Acres, Hectares, Kanals, and Marlas.',
    chips: ['Satellite & Hybrid Maps', 'Kanal & Marla Units', 'Boundary History'],
  },
  {
    key: 'suitability',
    image: AppImages.auth.headerFarm,
    icon: Compass,
    eyebrow: 'LAND INTELLIGENCE',
    title: 'Evidence-Based Crop Suitability',
    description:
      'Review land-cover composition, constructed-area warnings, slope, modelled soil properties, and PARC/FAO guidance for 12 Pakistani crops.',
    chips: ['Built-Up Detection', 'Soil & Elevation', '12 Regional Crops'],
  },
  {
    key: 'crop_doctor',
    image: AppImages.banners.cropDoctorHero,
    icon: ScanSearch,
    eyebrow: 'AI CROP DOCTOR',
    title: 'Inspect Leaves & Plant Health',
    description:
      'Capture or upload a plant photo to explore possible diseases and nutrient deficiencies with structured reports saved to your account.',
    chips: ['Camera & Gallery', 'Diseases & Deficiencies', 'Saved Scan History'],
  },
  {
    key: 'companion',
    image: AppImages.banners.mandiRates,
    icon: CloudSun,
    eyebrow: 'COMPLETE FARM PLATFORM',
    title: 'Weather, Tasks & Mandi Rates',
    description:
      'Stay ahead with live district weather, crop season tracking, daily farm tasks, kitchen gardening guidance, and bilingual English & Urdu support.',
    chips: ['Live Weather', 'Seasons & Tasks', 'EN · اردو Support'],
  },
];

export function OnboardingScreen({ navigation }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { language, setLanguage } = useLanguage();
  const listRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const heroHeight = Math.min(Math.max(height * 0.36, 240), 305);
  const isLastSlide = activeIndex === SLIDES.length - 1;

  async function finishOnboarding(targetRoute = ROUTES.LOGIN) {
    try {
      await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, 'true');
    } catch {
      // Proceed even if storage write fails
    }
    navigation.replace(targetRoute);
  }

  function goToSlide(index) {
    if (index < 0 || index >= SLIDES.length) {
      return;
    }
    listRef.current?.scrollToIndex({ index, animated: true });
    setActiveIndex(index);
  }

  function handleScrollEnd(event) {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / width);
    if (nextIndex >= 0 && nextIndex < SLIDES.length && nextIndex !== activeIndex) {
      setActiveIndex(nextIndex);
    }
  }

  function renderSlide({ item }) {
    const Icon = item.icon;

    return (
      <View style={[styles.slide, { width }]}>
        <View style={[styles.heroContainer, { height: heroHeight }]}>
          <View style={styles.heroImage}>
            <Image
              source={item.image}
              style={styles.heroPhoto}
              resizeMode="cover"
            />
            <Svg
              style={StyleSheet.absoluteFill}
              width="100%"
              height="100%"
              viewBox="0 0 400 380"
              preserveAspectRatio="none">
              <Defs>
                <LinearGradient id={`scrim_${item.key}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#072D19" stopOpacity="0.72" />
                  <Stop offset="0.48" stopColor="#0C4225" stopOpacity="0.22" />
                  <Stop offset="1" stopColor="#093B20" stopOpacity="0.58" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="400"
                height="380"
                fill={`url(#scrim_${item.key})`}
              />
            </Svg>

            {/* Organic S-curve wave matching AuthShell */}
            <Svg
              width="100%"
              height="66"
              viewBox="0 0 400 66"
              preserveAspectRatio="none"
              style={styles.waveSvg}>
              <Path
                d="M0 32 C78 6 156 44 252 48 C322 50 368 28 400 8 L400 66 L0 66 Z"
                fill="#74B05B"
                fillOpacity="0.55"
              />
              <Path
                d="M0 46 C62 16 140 50 236 52 C314 54 366 30 400 6 L400 66 L0 66 Z"
                fill={CANVAS_BG}
              />
            </Svg>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.eyebrowPill}>
            <Icon size={14} color="#146B3A" strokeWidth={2.2} />
            <Text style={styles.eyebrowText}>{item.eyebrow}</Text>
          </View>

          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.description}>{item.description}</Text>

          <View style={styles.chipsRow}>
            {item.chips.map(chip => (
              <View key={chip} style={styles.chip}>
                <Text style={styles.chipText}>{chip}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      <FlatList
        ref={listRef}
        data={SLIDES}
        extraData={heroHeight}
        keyExtractor={item => item.key}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        style={styles.flex}
      />

      {/* Floating top overlay bar (AeroGreen badge + Language toggle + Skip) */}
      <View
        style={[styles.topBar, { top: insets.top + 10 }]}
        pointerEvents="box-none">
        <View style={styles.brandChip}>
          <AeroGreenLeafMark width={28} height={21} />
          <Text style={styles.brandChipText}>
            <Text style={styles.brandAero}>Aero</Text>
            <Text style={styles.brandGreen}>Green</Text>
          </Text>
        </View>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => setLanguage(language === 'en' ? 'ur' : 'en')}
            style={styles.pillBtn}
            hitSlop={8}>
            <Globe size={13} color="#FFFFFF" />
            <Text style={styles.pillBtnText}>
              {language === 'en' ? 'اردو' : 'EN'}
            </Text>
          </Pressable>

          {!isLastSlide ? (
            <Pressable
              onPress={() => finishOnboarding(ROUTES.LOGIN)}
              style={[styles.pillBtn, styles.skipBtn]}
              hitSlop={8}>
              <Text style={styles.pillBtnText}>Skip</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Bottom controls & pagination */}
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 34) },
        ]}>
        <View style={styles.dotsRow}>
          {SLIDES.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <Pressable
                key={slide.key}
                onPress={() => goToSlide(idx)}
                hitSlop={8}
                accessibilityLabel={`Slide ${idx + 1}`}>
                <View style={[styles.dot, active && styles.dotActive]} />
              </Pressable>
            );
          })}
        </View>

        {isLastSlide ? (
          <View style={styles.finalActions}>
            <AuthPrimaryButton
              title="Get Started"
              onPress={() => finishOnboarding(ROUTES.LOGIN)}
              rightIcon={<ArrowRight size={19} color="#FFFFFF" strokeWidth={2.2} />}
            />
            <AuthOutlineButton
              title="Create New Account"
              onPress={() => finishOnboarding(ROUTES.SIGNUP)}
              icon={<UserPlus size={19} color="#146B3A" strokeWidth={1.9} />}
              style={styles.createBtn}
            />
          </View>
        ) : (
          <View style={styles.stepRow}>
            {activeIndex > 0 ? (
              <Pressable
                onPress={() => goToSlide(activeIndex - 1)}
                style={styles.backTextBtn}
                hitSlop={10}>
                <ArrowLeft size={18} color="#146B3A" />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            ) : (
              <View style={styles.stepCounterWrap}>
                <Text style={styles.stepCounter}>
                  {activeIndex + 1} / {SLIDES.length}
                </Text>
              </View>
            )}

            <AuthPrimaryButton
              title="Next"
              onPress={() => goToSlide(activeIndex + 1)}
              rightIcon={<ArrowRight size={18} color="#FFFFFF" strokeWidth={2.2} />}
              style={styles.nextBtn}
            />
          </View>
        )}

        <Text style={styles.poweredBy}>
          Powered by{' '}
          <Text style={styles.poweredByBold}>
            Arrow Tech Solution and Engineering
          </Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: CANVAS_BG,
  },
  flex: {
    flex: 1,
  },
  slide: {
    flex: 1,
    backgroundColor: CANVAS_BG,
  },
  heroContainer: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#0B4326',
  },
  heroImage: {
    flex: 1,
    width: '100%',
  },
  heroPhoto: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  waveSvg: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
  },
  topBar: {
    position: 'absolute',
    left: 18,
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
    elevation: 20,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 42, 22, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.round,
  },
  brandChipText: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 6,
    letterSpacing: -0.2,
  },
  brandAero: {
    color: '#FFFFFF',
  },
  brandGreen: {
    color: '#8CD447',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8, 42, 22, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.26)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.round,
  },
  skipBtn: {
    marginLeft: 8,
  },
  pillBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 5,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F3E8',
    borderRadius: radii.round,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginBottom: 12,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#146B3A',
    letterSpacing: 0.8,
    marginLeft: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#113B26',
    letterSpacing: -0.35,
    lineHeight: 32,
  },
  description: {
    fontSize: 14.5,
    color: '#5B6D62',
    marginTop: 10,
    lineHeight: 22,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 16,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.1,
    borderColor: '#D6E2D9',
    borderRadius: radii.round,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E4631',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    backgroundColor: CANVAS_BG,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#C8D6CC',
    marginHorizontal: 4,
  },
  dotActive: {
    width: 26,
    backgroundColor: '#146B3A',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#146B3A',
    marginLeft: 6,
  },
  stepCounterWrap: {
    paddingHorizontal: 6,
  },
  stepCounter: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#6C7C72',
  },
  nextBtn: {
    minWidth: 148,
  },
  finalActions: {
    width: '100%',
  },
  createBtn: {
    marginTop: 10,
  },
  poweredBy: {
    textAlign: 'center',
    fontSize: 12,
    color: '#6B7A71',
    marginTop: 14,
  },
  poweredByBold: {
    fontWeight: '700',
    color: '#153324',
  },
});

export default OnboardingScreen;
