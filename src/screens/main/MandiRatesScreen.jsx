import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Store } from 'lucide-react-native';
import { AppImages } from '../../AppImages';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { colors, radii, spacing, typography } from '../../theme';

const PLANNED_MARKETS = [
  { region: 'Punjab (AMIS Market Committees)', commodities: 'Wheat, Rice (Basmati/IRRI), Cotton, Potato, Onion, Tomato, Maize' },
  { region: 'Sindh Agricultural Markets', commodities: 'Wheat, Cotton, Sugarcane, Onion, Chili, Mango, Banana' },
  { region: 'Khyber Pakhtunkhwa Markets', commodities: 'Maize, Tobacco, Tomato, Peach, Plum, Potato' },
  { region: 'Balochistan Markets', commodities: 'Onion, Apple, Grapes, Cumin, Wheat' },
];

export function MandiRatesScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        title="Mandi Rates"
        subtitle="Agricultural Market Prices"
        onBack={() => navigation.goBack()}
        dark
      />

      <ScrollView style={styles.body} contentContainerStyle={styles.scroll}>
        <View style={styles.heroWrap}>
          <Image source={AppImages.banners.mandiRates} style={styles.heroImg} resizeMode="cover" />
          <View style={styles.heroFooter}>
            <StatusBadge label="Live Feed Pending Official Integration" tone="warning" style={styles.mbXs} />
            <Text style={styles.heroTitle}>Provincial Wholesale Mandi Rates</Text>
            <Text style={styles.heroSub}>
              Verified daily min/max per-40kg wholesale rates require live provincial market-committee
              data integration. AeroGreen never displays fabricated commodity prices.
            </Text>
          </View>
        </View>

        <Card style={styles.card}>
          <View style={styles.rowCenter}>
            <Store size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Planned Regional Market Coverage</Text>
          </View>
          {PLANNED_MARKETS.map(m => (
            <View key={m.region} style={styles.itemRow}>
              <Text style={styles.itemTitle}>{m.region}</Text>
              <Text style={styles.itemSub}>{m.commodities}</Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primary },
  body: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  heroWrap: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.deepPine,
    marginBottom: spacing.lg,
  },
  heroImg: { width: '100%', height: 165 },
  heroFooter: { padding: spacing.md },
  mbXs: { marginBottom: spacing.xs },
  heroTitle: { ...typography.h3, color: colors.white },
  heroSub: { ...typography.caption, color: colors.sage, marginTop: 4 },
  card: { marginBottom: spacing.lg },
  rowCenter: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.primary, marginLeft: spacing.xs + 2 },
  itemRow: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  itemTitle: { ...typography.subtitle, color: colors.textPrimary },
  itemSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

export default MandiRatesScreen;
