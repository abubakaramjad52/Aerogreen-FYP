import {feedback} from '../../utils/feedback';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { TextInputField } from '../../components/common/TextInputField';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { usePolygon } from '../../hooks/usePolygon';
import { fieldService } from '../../services/fieldService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';

const IRRIGATION_OPTIONS = ['Canal', 'Tubewell', 'Canal + Tubewell', 'Drip / Sprinkler', 'Rainfed (Barani)'];
const MANAGEMENT_OPTIONS = ['Owner Operated', 'Leased / Tenant', 'Sharecropped', 'Cooperative'];

export function SaveFieldScreen({ navigation, route }) {
  const { user } = useAuth();
  const { clear } = usePolygon();
  const { geometry, metrics, analysisId = null } = route?.params || {};

  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [description, setDescription] = useState('');
  const [province, setProvince] = useState(user?.profile?.province || 'Punjab');
  const [district, setDistrict] = useState(user?.profile?.district || '');
  const [currentCrop, setCurrentCrop] = useState('');
  const [irrigation, setIrrigation] = useState('Canal + Tubewell');
  const [management, setManagement] = useState('Owner Operated');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (name.trim().length < 2) {
      feedback.warning('Field Name Required', 'Enter a recognizable name for this field (e.g. North Wheat Plot).');
      return;
    }
    if (!geometry) {
      feedback.warning('Missing Boundary', 'No valid polygon geometry was attached.');
      return;
    }
    setSaving(true);
    try {
      const saved = await fieldService.createField({
        name: name.trim(),
        farm_name: farmName.trim() || null,
        description: description.trim() || null,
        province: province.trim() || null,
        district: district.trim() || null,
        current_crop: currentCrop.trim() || null,
        irrigation_method: irrigation,
        land_management_type: management,
        geometry,
        analysis_id: analysisId,
      });

      clear();
      feedback.success(
        'Field saved',
        `"${saved.name}" (${Number(saved.latest_boundary?.area_acres || 0).toFixed(2)} acres) is ready to view.`,
        [
          {
            text: 'View Field',
            onPress: () =>
              navigation.navigate(ROUTES.FIELDS_TAB, {
                screen: ROUTES.FIELD_DETAILS,
                params: { fieldId: saved.id },
              }),
          },
        ],
      );
    } catch (err) {
      feedback.error('Save Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Save Agricultural Field" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {metrics ? (
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Validated PostGIS Boundary</Text>
            <Text style={styles.summaryVal}>
              {Number(metrics.area_acres || 0).toFixed(2)} acres ·{' '}
              {Number(metrics.area_kanals || 0).toFixed(1)} kanals ·{' '}
              {Number(metrics.area_hectares || 0).toFixed(2)} ha
            </Text>
            <Text style={styles.summarySub}>
              Perimeter: {Math.round(metrics.perimeter_m || 0)} m · Vertices: {metrics.vertex_count}
            </Text>
          </Card>
        ) : null}

        <Card>
          <TextInputField
            label="Field Name"
            required
            value={name}
            onChangeText={setName}
            placeholder="e.g. North Wheat Plot"
            autoCapitalize="words"
          />
          <TextInputField
            label="Farm Name"
            value={farmName}
            onChangeText={setFarmName}
            placeholder="e.g. Chak 109 Family Farm"
            autoCapitalize="words"
          />
          <TextInputField
            label="Province"
            value={province}
            onChangeText={setProvince}
            autoCapitalize="words"
          />
          <TextInputField
            label="District"
            value={district}
            onChangeText={setDistrict}
            autoCapitalize="words"
          />
          <TextInputField
            label="Current Crop (Optional)"
            value={currentCrop}
            onChangeText={setCurrentCrop}
            placeholder="e.g. Wheat, Rice, Cotton"
            autoCapitalize="words"
          />

          <Text style={styles.label}>Irrigation Method (Optional)</Text>
          <View style={styles.chipRow}>
            {IRRIGATION_OPTIONS.map(opt => (
              <Pressable
                key={opt}
                onPress={() => setIrrigation(opt)}
                style={[styles.chip, irrigation === opt && styles.chipActive]}>
                <Text style={[styles.chipText, irrigation === opt && styles.chipTextActive]}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Land Management Type (Optional)</Text>
          <View style={styles.chipRow}>
            {MANAGEMENT_OPTIONS.map(opt => (
              <Pressable
                key={opt}
                onPress={() => setManagement(opt)}
                style={[styles.chip, management === opt && styles.chipActive]}>
                <Text style={[styles.chipText, management === opt && styles.chipTextActive]}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInputField
            label="Description / Field Notes (Optional)"
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder="Soil observations, canal outlet, or boundary notes..."
          />

          <Button title="Save Field Permanently" onPress={handleSave} loading={saving} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  summaryCard: { backgroundColor: colors.softGreen, marginBottom: spacing.lg },
  summaryTitle: { ...typography.captionBold, color: colors.primary },
  summaryVal: { ...typography.h3, color: colors.textPrimary, marginTop: 4 },
  summarySub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  label: { ...typography.captionBold, color: colors.textPrimary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.round,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary },
  chipTextActive: { color: colors.white, fontWeight: '600' },
});

export default SaveFieldScreen;
