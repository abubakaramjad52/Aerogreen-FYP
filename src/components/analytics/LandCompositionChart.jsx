import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { colors, radii, spacing, typography } from '../../theme';
import { formatCategoryLabel } from '../../utils/formatters';

const CATEGORY_COLORS = {
  cropland: '#218653',
  built_up: '#C94B4B',
  tree_cover: '#104B36',
  grassland: '#74A96C',
  bare_sparse_vegetation: '#D99A35',
  water_bodies: '#397BA9',
  unknown_unmapped: '#9BA8A1',
};

export function LandCompositionChart({ items = [] }) {
  if (!Array.isArray(items) || items.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyTitle}>Land-Cover Composition Unavailable</Text>
        <Text style={styles.emptyText}>
          No land-cover evidence was returned for this polygon. AeroGreen does not fabricate chart values.
        </Text>
      </View>
    );
  }

  const size = 142;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const totalPct = items.reduce((acc, item) => acc + Number(item.percentage || 0), 0) || 100;
  let cumulative = 0;
  const dominant = items[0];

  return (
    <View style={styles.wrapper}>
      <View style={styles.chartRow}>
        <View style={styles.donutContainer}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
              {items.map((item, index) => {
                const frac = Math.max(0, Number(item.percentage || 0)) / totalPct;
                const dashLength = frac * circumference;
                const dashOffset = -cumulative * circumference;
                cumulative += frac;
                return (
                  <Circle
                    key={`${item.category}-${index}`}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={CATEGORY_COLORS[item.category] || colors.sage}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    fill="transparent"
                  />
                );
              })}
            </G>
          </Svg>
          <View style={styles.donutCenter}>
            <Text style={styles.donutValue}>{Math.round(dominant?.percentage || 0)}%</Text>
            <Text style={styles.donutLabel} numberOfLines={1}>
              {formatCategoryLabel(dominant?.category).split(' ')[0]}
            </Text>
          </View>
        </View>

        <View style={styles.legend}>
          {items.map((item, idx) => {
            const swatch = CATEGORY_COLORS[item.category] || colors.sage;
            const pct = Math.min(100, Math.max(0, Number(item.percentage || 0)));
            return (
              <View key={`${item.category}-${idx}`} style={styles.legendItem}>
                <View style={styles.legendTop}>
                  <View style={styles.legendNameRow}>
                    <View style={[styles.dot, { backgroundColor: swatch }]} />
                    <Text style={styles.legendName} numberOfLines={1}>
                      {formatCategoryLabel(item.category)}
                    </Text>
                  </View>
                  <Text style={styles.legendPct}>{pct.toFixed(1)}%</Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: swatch }]} />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginTop: spacing.xs },
  chartRow: { flexDirection: 'row', alignItems: 'center' },
  donutContainer: {
    width: 142,
    height: 142,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.lg,
  },
  donutCenter: { position: 'absolute', alignItems: 'center', maxWidth: 82 },
  donutValue: { ...typography.h2, color: colors.textPrimary },
  donutLabel: { ...typography.micro, color: colors.textSecondary },
  legend: { flex: 1 },
  legendItem: { marginBottom: spacing.sm },
  legendTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  legendNameRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: spacing.xs },
  dot: { width: 9, height: 9, borderRadius: 5, marginRight: 6 },
  legendName: { ...typography.captionBold, color: colors.textPrimary, flex: 1 },
  legendPct: { ...typography.captionBold, color: colors.primary },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: 3 },
  emptyBox: {
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { ...typography.subtitle, color: colors.textPrimary },
  emptyText: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
});

export default LandCompositionChart;
