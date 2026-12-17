import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { colors, radii } from '../../theme';

// Purpose-built vector illustration combining terraced agricultural fields with a GIS parcel overlay.
export function AgriHeroIllustration({ height = 190 }) {
  return (
    <View style={[styles.wrap, { height }]}>
      <Svg width="100%" height={height} viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#12372A" />
            <Stop offset="1" stopColor="#104B36" />
          </LinearGradient>
          <LinearGradient id="hillBack" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1A6546" />
            <Stop offset="1" stopColor="#12372A" />
          </LinearGradient>
          <LinearGradient id="hillFront" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#218653" />
            <Stop offset="1" stopColor="#165C3F" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="360" height="190" fill="url(#sky)" />

        {/* Subtle GIS coordinate grid */}
        <Line x1="0" y1="45" x2="360" y2="45" stroke="#A8C5A0" strokeOpacity="0.1" strokeWidth="1" />
        <Line x1="0" y1="90" x2="360" y2="90" stroke="#A8C5A0" strokeOpacity="0.1" strokeWidth="1" />
        <Line x1="90" y1="0" x2="90" y2="190" stroke="#A8C5A0" strokeOpacity="0.1" strokeWidth="1" />
        <Line x1="180" y1="0" x2="180" y2="190" stroke="#A8C5A0" strokeOpacity="0.1" strokeWidth="1" />
        <Line x1="270" y1="0" x2="270" y2="190" stroke="#A8C5A0" strokeOpacity="0.1" strokeWidth="1" />

        {/* Warm harvest sun accent */}
        <Circle cx="300" cy="42" r="24" fill="#D99A35" fillOpacity="0.18" />
        <Circle cx="300" cy="42" r="13" fill="#D99A35" fillOpacity="0.88" />

        {/* Distant hills */}
        <Path d="M0 128 Q90 88 185 118 T360 102 L360 190 L0 190 Z" fill="url(#hillBack)" />

        {/* Foreground cultivated fields with crop furrows */}
        <Path d="M0 148 Q115 112 225 142 T360 132 L360 190 L0 190 Z" fill="url(#hillFront)" />
        <Path d="M18 188 Q125 140 245 168" stroke="#A8C5A0" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
        <Path d="M68 190 Q175 152 310 176" stroke="#A8C5A0" strokeOpacity="0.28" strokeWidth="1.5" fill="none" />
        <Path d="M-10 172 Q95 130 210 156" stroke="#E4F0E5" strokeOpacity="0.25" strokeWidth="1.2" fill="none" />

        {/* Interactive GIS parcel polygon overlay */}
        <Polygon
          points="94,116 208,98 256,144 136,164"
          fill="#E4F0E5"
          fillOpacity="0.2"
          stroke="#FFD166"
          strokeWidth="2.2"
          strokeDasharray="6 4"
        />
        <Circle cx="94" cy="116" r="5" fill="#104B36" stroke="#FFFFFF" strokeWidth="2" />
        <Circle cx="208" cy="98" r="5" fill="#104B36" stroke="#FFFFFF" strokeWidth="2" />
        <Circle cx="256" cy="144" r="5" fill="#D99A35" stroke="#FFFFFF" strokeWidth="2" />
        <Circle cx="136" cy="164" r="5" fill="#104B36" stroke="#FFFFFF" strokeWidth="2" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.deepPine,
  },
});

export default AgriHeroIllustration;
