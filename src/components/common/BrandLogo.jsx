import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { colors, spacing, typography } from '../../theme';

// Temporary geometric brand emblem combining a mapped field polygon with a leaf mark.
export function BrandLogo({ size = 48, showWordmark = true, light = false }) {
  const strokeColor = light ? colors.white : colors.primary;
  const fillBg = light ? 'rgba(255,255,255,0.14)' : colors.softGreen;
  const accent = light ? '#A8C5A0' : colors.secondary;

  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Rect x="2" y="2" width="44" height="44" rx="13" fill={fillBg} stroke={strokeColor} strokeWidth="1.8" />
        <Polygon
          points="10,33 21,15 37,23 30,36"
          fill={accent}
          fillOpacity="0.28"
          stroke={accent}
          strokeWidth="1.8"
        />
        <Circle cx="21" cy="15" r="2.2" fill={light ? '#FFD166' : colors.warning} />
        <Circle cx="37" cy="23" r="2.2" fill={light ? '#FFD166' : colors.warning} />
        <Path
          d="M15 31 C17 20, 26 13, 34 13 C34 23, 27 31, 15 31 Z"
          fill={strokeColor}
        />
        <Path d="M16 30 L27 20" stroke={light ? colors.primary : colors.softGreen} strokeWidth="1.6" />
      </Svg>
      {showWordmark ? (
        <View style={styles.wordWrap}>
          <Text style={[styles.name, light && styles.lightText]}>AeroGreen</Text>
          <Text style={[styles.sub, light && styles.lightSub]}>Smart Agriculture Platform</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordWrap: {
    marginLeft: spacing.md,
  },
  name: {
    ...typography.h2,
    color: colors.primary,
    letterSpacing: 0.4,
  },
  sub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  lightText: {
    color: colors.white,
  },
  lightSub: {
    color: colors.sage,
  },
});

export default BrandLogo;
