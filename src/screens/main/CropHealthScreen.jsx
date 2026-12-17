import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Leaf, Satellite } from 'lucide-react-native';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { colors, spacing, typography } from '../../theme';

export function CropHealthScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Crop Health Monitoring"
        subtitle="Evidence-based remote sensing status"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <View style={styles.iconBox}>
            <Satellite size={28} color={colors.primary} />
          </View>
          <StatusBadge label="Pending Sentinel-2 Integration" tone="info" style={styles.badge} />
          <Text style={styles.title}>No Satellite NDVI Observations Yet</Text>
          <Text style={styles.body}>
            Vegetation indices (NDVI, NDRE, EVI) require time-series Sentinel-2 multispectral band
            processing (B4/B8) over saved field boundaries. This module is planned for the post-40%
            evaluation milestone.
          </Text>
          <Text style={styles.body}>
            In line with AeroGreen&apos;s data-transparency standard, synthetic or hard-coded crop
            health percentages are never displayed.
          </Text>
          <Button
            title="Open GIS Map & Land Analysis"
            onPress={() => navigation.navigate(ROUTES.MAP_TAB)}
            style={styles.btn}
          />
        </Card>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Leaf size={18} color={colors.secondary} />
            <Text style={styles.subTitle}>Available Now in This Milestone</Text>
          </View>
          <Text style={styles.bullet}>• Interactive polygon boundary mapping on satellite imagery</Text>
          <Text style={styles.bullet}>• Authoritative PostGIS area & perimeter metrics</Text>
          <Text style={styles.bullet}>• Evidence-based land-cover & constructed-area detection</Text>
          <Text style={styles.bullet}>• Modelled soil properties & preliminary crop suitability</Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg },
  card: { marginBottom: spacing.lg },
  iconBox: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  badge: { marginBottom: spacing.sm },
  title: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.sm },
  body: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
  btn: { marginTop: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  subTitle: { ...typography.subtitle, color: colors.primary, marginLeft: spacing.xs },
  bullet: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.xs },
});

export default CropHealthScreen;
