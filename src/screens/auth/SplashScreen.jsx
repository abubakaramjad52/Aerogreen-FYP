import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import AppImages from '../../AppImages';
import { AeroGreenWordmark } from '../../components/auth/AuthShell';
import { radii, spacing } from '../../theme';

export function SplashScreen() {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, scale]);

  return (
    <View style={styles.container}>
      <Image
        source={AppImages.auth.headerFarm}
        style={styles.backdropPhoto}
        resizeMode="cover"
      />
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 400 800"
        preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="splashScrim" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor="#083B20" stopOpacity="0.92" />
            <Stop offset="0.55" stopColor="#0E502C" stopOpacity="0.82" />
            <Stop offset="1" stopColor="#072916" stopOpacity="0.95" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="800" fill="url(#splashScrim)" />
      </Svg>

      <Animated.View
        style={[styles.center, { opacity: fade, transform: [{ scale }] }]}>
        <AeroGreenWordmark />
      </Animated.View>

      <View style={styles.footer}>
        <View style={styles.statusPill}>
          <ActivityIndicator size="small" color="#8CD447" />
          <Text style={styles.statusText}>Restoring secure session...</Text>
        </View>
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
  container: {
    flex: 1,
    backgroundColor: '#0A3E23',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 54,
    paddingHorizontal: spacing.xl,
  },
  backdropPhoto: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radii.round,
    borderWidth: 1,
    borderColor: 'rgba(140, 212, 71, 0.28)',
    marginBottom: 20,
  },
  statusText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    marginLeft: 10,
    fontWeight: '500',
  },
  poweredBy: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
  },
  poweredByBold: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export default SplashScreen;
