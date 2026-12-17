import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { ROUTES } from '../../constants/routes';
import { colors, spacing, typography } from '../../theme';

export function HelpScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Help & User Guide" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <Text style={styles.title}>How to Map a Field (Polygon Drawing)</Text>
          <Text style={styles.step}>1. Press the central green Map button on the bottom navigation bar.</Text>
          <Text style={styles.step}>2. Switch to Satellite or Hybrid view using the top-right layer icon.</Text>
          <Text style={styles.step}>3. Tap &quot;Draw Polygon&quot; and tap each corner of your agricultural parcel (at least 3 vertices).</Text>
          <Text style={styles.step}>4. Drag vertices to fine-tune corners, or use Undo/Redo/Clear as needed.</Text>
          <Text style={styles.step}>5. Tap &quot;Finish &amp; Analyze&quot; for PostGIS area metrics, land-cover evidence, and preliminary crop suitability, then save your field.</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.title}>Understanding Land Analysis & Crop Suitability</Text>
          <Text style={styles.body}>
            • Area &amp; Perimeter: Calculated authoritatively on the Python backend using PostgreSQL PostGIS WGS84 geography functions (1 Acre = 8 Kanals = 160 Marlas under the Pakistan revenue standard).
          </Text>
          <Text style={styles.body}>
            • Constructed Area Detection: Intersects OpenStreetMap building footprints &amp; land-use layers (or clearly labelled demonstration reference zones) to warn against cultivation on built-up parcels.
          </Text>
          <Text style={styles.body}>
            • Crop Suitability: Transparent rule-based scoring comparing observed temperature, Copernicus DEM slope, and SoilGrids modelled soil properties against FAO EcoCrop / PARC crop thresholds. Missing inputs are never fabricated.
          </Text>
        </Card>

        <Pressable onPress={() => navigation.navigate(ROUTES.FAQ)}>
          <Card style={styles.linkCard}>
            <Text style={styles.linkTitle}>Frequently Asked Questions (FAQ)</Text>
            <Text style={styles.linkSub}>Answers about units, soil tests, GPS, and privacy</Text>
          </Card>
        </Pressable>

        <Pressable onPress={() => navigation.navigate(ROUTES.CONTACT_SUPPORT)}>
          <Card style={styles.linkCard}>
            <Text style={styles.linkTitle}>Support Information</Text>
            <Text style={styles.linkSub}>Project team contact &amp; known integration limitations</Text>
          </Card>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  title: { ...typography.h3, color: colors.primary, marginBottom: spacing.sm },
  step: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.xs },
  body: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.sm },
  linkCard: { marginBottom: spacing.md },
  linkTitle: { ...typography.subtitle, color: colors.primary },
  linkSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

export default HelpScreen;
