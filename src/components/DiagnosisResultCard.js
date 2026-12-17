import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2, HelpCircle, Leaf } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../theme';
import { Card } from './common/Card';
import { StatusBadge } from './common/StatusBadge';

function categoryPalette(category = '') {
  const lower = category.toLowerCase();
  if (lower.includes('healthy')) {
    return { tone: 'success', icon: CheckCircle2, color: colors.secondary, bg: colors.softGreen };
  }
  if (lower.includes('disease') || lower.includes('fungal') || lower.includes('bacterial') || lower.includes('viral')) {
    return { tone: 'error', icon: AlertTriangle, color: colors.error, bg: colors.errorBg };
  }
  if (lower.includes('deficiency')) {
    return { tone: 'warning', icon: Leaf, color: '#9C6514', bg: colors.warningBg };
  }
  return { tone: 'info', icon: HelpCircle, color: colors.info, bg: colors.infoBg };
}

export function DiagnosisResultCard({ report }) {
  const visual = categoryPalette(report.condition_category);
  const Icon = visual.icon;

  return (
    <Card style={styles.card}>
      {/* Mandatory Transparent Demonstration Disclaimer */}
      <View style={styles.demoBanner}>
        <Text style={styles.demoTitle}>Demonstration Analysis — Not a verified AI diagnosis.</Text>
        <Text style={styles.demoSub}>
          Always verify plant health findings with a laboratory test or agricultural specialist.
        </Text>
      </View>

      <View style={styles.headerRow}>
        <View style={[styles.iconWrap, { backgroundColor: visual.bg }]}>
          <Icon size={24} color={visual.color} />
        </View>
        <View style={styles.flex}>
          <StatusBadge label={report.condition_category} tone={visual.tone} />
          <Text style={styles.conditionName}>{report.condition_name}</Text>
        </View>
      </View>

      <View style={styles.metaGrid}>
        {report.plant_type ? (
          <View style={styles.metaPill}>
            <Text style={styles.metaLbl}>Plant / Crop</Text>
            <Text style={styles.metaVal}>{report.plant_type}</Text>
          </View>
        ) : null}
        {report.affected_part ? (
          <View style={styles.metaPill}>
            <Text style={styles.metaLbl}>Affected Part</Text>
            <Text style={styles.metaVal}>{report.affected_part}</Text>
          </View>
        ) : null}
        {report.severity ? (
          <View style={styles.metaPill}>
            <Text style={styles.metaLbl}>Severity</Text>
            <Text style={styles.metaVal}>{report.severity}</Text>
          </View>
        ) : null}
        {report.confidence_score != null ? (
          <View style={styles.metaPill}>
            <Text style={styles.metaLbl}>
              {report.is_illustrative_score ? 'Illustrative Demo Score' : 'Model Score'}
            </Text>
            <Text style={styles.metaVal}>{Math.round(report.confidence_score)}%</Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  demoBanner: {
    backgroundColor: colors.warningBg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#EAD09B',
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  demoTitle: {
    ...typography.captionBold,
    color: '#8B5E13',
  },
  demoSub: {
    ...typography.micro,
    color: '#7A5618',
    marginTop: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  flex: { flex: 1 },
  conditionName: {
    ...typography.h2,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  metaPill: {
    width: '48%',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
    margin: '1%',
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaLbl: {
    ...typography.micro,
    color: colors.textSecondary,
  },
  metaVal: {
    ...typography.captionBold,
    color: colors.primary,
    marginTop: 2,
  },
});

export default DiagnosisResultCard;
