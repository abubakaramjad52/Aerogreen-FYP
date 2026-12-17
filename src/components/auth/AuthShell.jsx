import React from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { ArrowLeft } from 'lucide-react-native';
import AppImages from '../../AppImages';

const CANVAS_BG = '#FAFBF9';

export function AeroGreenLeafMark({ width = 62, height = 46 }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 88 64">
      {/* Left smaller lime-green leaf */}
      <Path
        d="M41 56 C27 49 18 35 20 19 C32 21 41 31 42 46 Z"
        fill="#8CD447"
      />
      <Path
        d="M39 54 C33 44 28 34 25 25"
        stroke="#0F4C2B"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* Right larger white leaf */}
      <Path
        d="M43 56 C41 34 52 14 75 7 C77 29 66 47 46 56 Z"
        fill="#FFFFFF"
      />
      <Path
        d="M45 53 C52 38 60 26 70 15"
        stroke="#0F4C2B"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

export function AeroGreenWordmark({ compact = false }) {
  const fontSize = compact ? 30 : 34;
  return (
    <View style={styles.brandBlock}>
      <AeroGreenLeafMark width={compact ? 54 : 64} height={compact ? 40 : 48} />
      <Text style={[styles.wordmark, { fontSize }]}>
        <Text style={styles.wordmarkAero}>Aero</Text>
        <Text style={styles.wordmarkGreen}>Green</Text>
      </Text>
      <Text style={styles.tagline}>Smart Agriculture, Smarter Decisions</Text>
      <Svg width="144" height="14" viewBox="0 0 144 14" style={styles.swoosh}>
        <Path
          d="M12 11 C46 2 92 2 132 6 C96 5 52 6 12 11 Z"
          fill="#8CD447"
        />
      </Svg>
    </View>
  );
}

export function AuthFarmFooter({ bottomInset = 0 }) {
  return (
    <View style={[styles.footerWrap, { paddingBottom: Math.max(bottomInset, 34) }]}>
      <Svg
        width="100%"
        height="76"
        viewBox="0 0 400 76"
        preserveAspectRatio="none"
        style={styles.farmSvg}>
        {/* Distant soft sage hills */}
        <Path
          d="M0 52 Q85 32 175 46 T400 42 L400 76 L0 76 Z"
          fill="#E5EFE5"
        />
        {/* Left tree cluster */}
        <G fill="#C7DEC9">
          <Circle cx="24" cy="36" r="10" />
          <Circle cx="35" cy="38" r="8" />
          <Circle cx="15" cy="40" r="7" />
          <Rect x="23" y="42" width="3" height="12" fill="#B2CEB5" />
          <Circle cx="52" cy="44" r="6" />
          <Circle cx="60" cy="46" r="5" />
        </G>
        {/* Right barn, silo & windmill */}
        <G>
          {/* Small bushes behind barn */}
          <Circle cx="288" cy="45" r="5" fill="#CFE2D1" />
          <Circle cx="295" cy="46" r="4" fill="#CFE2D1" />
          {/* Farmhouse barn */}
          <Path
            d="M300 49 L300 35 L314 27 L328 35 L328 49 Z"
            fill="#C7DEC9"
          />
          <Path
            d="M298 36 L314 25 L330 36"
            stroke="#B2CEB5"
            strokeWidth="2"
            fill="none"
          />
          {/* Barn windows and door */}
          <Rect x="309" y="39" width="10" height="10" rx="1" fill="#FAFBF9" />
          <Rect x="311" y="31" width="6" height="4" rx="0.5" fill="#FAFBF9" />
          {/* Silo */}
          <Path
            d="M332 49 L332 23 A5 5 0 0 1 342 23 L342 49 Z"
            fill="#C0D9C2"
          />
          <Line x1="332" y1="30" x2="342" y2="30" stroke="#FAFBF9" strokeWidth="1" />
          <Line x1="332" y1="37" x2="342" y2="37" stroke="#FAFBF9" strokeWidth="1" />
          {/* Windmill */}
          <Path
            d="M356 49 L360 22 L363 22 L367 49"
            stroke="#B7D2BA"
            strokeWidth="1.8"
            fill="none"
          />
          <Line x1="358" y1="35" x2="365" y2="35" stroke="#B7D2BA" strokeWidth="1.2" />
          <Line x1="357" y1="42" x2="366" y2="42" stroke="#B7D2BA" strokeWidth="1.2" />
          <Circle cx="361.5" cy="21" r="2.2" fill="#A9C7AD" />
          <Line x1="361.5" y1="21" x2="352" y2="14" stroke="#B7D2BA" strokeWidth="2" strokeLinecap="round" />
          <Line x1="361.5" y1="21" x2="371" y2="14" stroke="#B7D2BA" strokeWidth="2" strokeLinecap="round" />
          <Line x1="361.5" y1="21" x2="354" y2="30" stroke="#B7D2BA" strokeWidth="2" strokeLinecap="round" />
          <Line x1="361.5" y1="21" x2="369" y2="30" stroke="#B7D2BA" strokeWidth="2" strokeLinecap="round" />
          {/* Far-right trees */}
          <Circle cx="381" cy="43" r="8" fill="#CBE0CD" />
          <Circle cx="392" cy="45" r="7" fill="#CBE0CD" />
        </G>
        {/* Foreground rolling crop hills */}
        <Path
          d="M0 54 Q110 38 225 56 T400 50 L400 76 L0 76 Z"
          fill="#CEE2CF"
        />
        <Path
          d="M0 64 Q140 46 270 63 T400 59 L400 76 L0 76 Z"
          fill="#DFECE0"
        />
        {/* Sweeping white furrow lines across hills */}
        <Path
          d="M-5 61 Q95 45 215 62 T405 56"
          stroke="#FAFBF9"
          strokeWidth="2.2"
          fill="none"
        />
        <Path
          d="M-5 69 Q105 53 230 69 T405 64"
          stroke="#FAFBF9"
          strokeWidth="2.2"
          fill="none"
        />
        <Path
          d="M35 76 Q140 60 265 75"
          stroke="#FAFBF9"
          strokeWidth="1.8"
          fill="none"
        />
      </Svg>
      <Text style={styles.poweredBy}>
        Powered by{' '}
        <Text style={styles.poweredByBold}>Arrow Tech Solution and Engineering</Text>
      </Text>
    </View>
  );
}

export function AuthShell({
  children,
  onBack = null,
  topRight = null,
  compactHeader = false,
  showFooter = true,
}) {
  const insets = useSafeAreaInsets();
  const headerHeight = (compactHeader ? 202 : 244) + insets.top;

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View>
            <View style={[styles.heroContainer, { height: headerHeight }]}>
              <View style={styles.heroImage}>
                <Image
                  source={AppImages.auth.headerFarm}
                  style={styles.heroPhoto}
                  resizeMode="cover"
                />
                {/* Directional emerald gradient scrim keeping sunrise glow on right */}
                <Svg
                  style={StyleSheet.absoluteFill}
                  width="100%"
                  height="100%"
                  viewBox="0 0 400 260"
                  preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient id="heroScrim" x1="0" y1="0" x2="1" y2="0.45">
                      <Stop offset="0" stopColor="#093E23" stopOpacity="0.90" />
                      <Stop offset="0.52" stopColor="#0E522E" stopOpacity="0.68" />
                      <Stop offset="1" stopColor="#144A29" stopOpacity="0.24" />
                    </LinearGradient>
                    <LinearGradient id="heroTopFade" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#072D19" stopOpacity="0.48" />
                      <Stop offset="0.55" stopColor="#0B3D22" stopOpacity="0.16" />
                      <Stop offset="1" stopColor="#0B3D22" stopOpacity="0.45" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="400" height="260" fill="url(#heroScrim)" />
                  <Rect x="0" y="0" width="400" height="260" fill="url(#heroTopFade)" />
                </Svg>

                {/* Centered AeroGreen Logo & Tagline */}
                <View
                  style={[
                    styles.heroContent,
                    { paddingTop: insets.top + (compactHeader ? 16 : 24) },
                  ]}>
                  <AeroGreenWordmark compact={compactHeader} />
                </View>

                {/* Top bar controls rendered above heroContent for reliable touch handling */}
                {(onBack || topRight) ? (
                  <View style={[styles.topControls, { top: insets.top + 8 }]}>
                    {onBack ? (
                      <Pressable
                        onPress={onBack}
                        style={styles.backBtn}
                        hitSlop={10}
                        accessibilityLabel="Go back">
                        <ArrowLeft size={20} color="#FFFFFF" />
                      </Pressable>
                    ) : (
                      <View style={styles.placeholderBtn} />
                    )}
                    {topRight || null}
                  </View>
                ) : null}

                {/* Organic S-curve wave transition into #FAFBF9 */}
                <Svg
                  width="100%"
                  height="64"
                  viewBox="0 0 400 64"
                  preserveAspectRatio="none"
                  style={styles.waveSvg}>
                  {/* Subtle sage accent ribbon peeking on the left curve */}
                  <Path
                    d="M0 30 C75 4 150 42 250 46 C320 49 368 28 400 8 L400 64 L0 64 Z"
                    fill="#74B05B"
                    fillOpacity="0.55"
                  />
                  {/* Main off-white canvas wave */}
                  <Path
                    d="M0 44 C58 14 135 48 232 50 C312 52 364 30 400 4 L400 64 L0 64 Z"
                    fill={CANVAS_BG}
                  />
                </Svg>
              </View>
            </View>

            <View style={styles.body}>{children}</View>
          </View>

          {showFooter ? <AuthFarmFooter bottomInset={insets.bottom} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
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
    justifyContent: 'center',
  },
  heroPhoto: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  topControls: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(9, 44, 24, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderBtn: {
    width: 38,
    height: 38,
  },
  heroContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 42,
    paddingHorizontal: 20,
  },
  brandBlock: {
    alignItems: 'center',
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  wordmarkAero: {
    color: '#FFFFFF',
  },
  wordmarkGreen: {
    color: '#8CD447',
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.95)',
    marginTop: 2,
    letterSpacing: 0.15,
    textShadowColor: 'rgba(0, 0, 0, 0.28)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  swoosh: {
    marginTop: 6,
  },
  waveSvg: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
  },
  body: {
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 16,
  },
  footerWrap: {
    width: '100%',
    backgroundColor: CANVAS_BG,
    paddingTop: 4,
  },
  farmSvg: {
    width: '100%',
  },
  poweredBy: {
    textAlign: 'center',
    fontSize: 12.5,
    color: '#6B7A71',
    marginTop: 4,
    paddingHorizontal: 16,
  },
  poweredByBold: {
    fontWeight: '700',
    color: '#153324',
  },
});

export default AuthShell;
