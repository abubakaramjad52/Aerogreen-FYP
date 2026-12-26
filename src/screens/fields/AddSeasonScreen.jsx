import {feedback} from '../../utils/feedback';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { TextInputField } from '../../components/common/TextInputField';
import { fieldService } from '../../services/fieldService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';

export function AddSeasonScreen({ navigation, route }) {
  const preselectedParcelId = route?.params?.parcelId || null;
  const [fields, setFields] = useState([]);
  const [crops, setCrops] = useState([]);
  const [seasons, setSeasons] = useState([]);

  const [selectedParcelId, setSelectedParcelId] = useState(preselectedParcelId);
  const [selectedCrop, setSelectedCrop] = useState(null);
  const [seasonName, setSeasonName] = useState('Rabi 2026-27');
  const [sowingDate, setSowingDate] = useState(new Date().toISOString().slice(0, 10));
  const [harvestDate, setHarvestDate] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadInitial = useCallback(async () => {
    try {
      const [fList, cList, sList] = await Promise.all([
        fieldService.listFields(),
        fieldService.listCrops(),
        fieldService.listSeasons(),
      ]);
      setFields(fList);
      setCrops(cList);
      setSeasons(sList);
      setSelectedParcelId(prev => prev || (fList.length > 0 ? fList[0].id : null));
      setSelectedCrop(prev => prev || (cList.length > 0 ? cList[0] : null));
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  async function handleCreate() {
    if (!selectedParcelId) {
      feedback.warning('Select a Field', 'Save at least one field on the GIS Map before adding a crop season.');
      return;
    }
    if (!selectedCrop || !seasonName.trim()) {
      feedback.warning('Missing Details', 'Select a crop and enter a season name.');
      return;
    }
    setSaving(true);
    try {
      await fieldService.createSeason({
        parcel_id: selectedParcelId,
        crop_id: selectedCrop.id,
        crop_name: selectedCrop.name_en,
        season_name: seasonName.trim(),
        sowing_date: sowingDate.trim(),
        expected_harvest_date: harvestDate.trim() || null,
        notes: notes.trim() || null,
        status: 'active',
      });
      feedback.success('Crop season saved');
      setNotes('');
      await loadInitial();
    } catch (err) {
      feedback.error('Could Not Save Season', extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkCompleted(season) {
    try {
      await fieldService.updateSeason(season.id, { status: 'completed' });
      feedback.success('Crop season completed');
      await loadInitial();
    } catch (err) {
      feedback.error('Update Failed', extractApiError(err));
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Crop Seasons"
        subtitle="Record sowing & expected harvest schedules"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Start New Crop Season</Text>

          <Text style={styles.label}>Select Saved Field *</Text>
          {fields.length === 0 ? (
            <Text style={styles.muted}>No saved fields yet. Map and save a field first.</Text>
          ) : (
            <View style={styles.chipRow}>
              {fields.map(f => (
                <Pressable
                  key={f.id}
                  onPress={() => setSelectedParcelId(f.id)}
                  style={[styles.chip, selectedParcelId === f.id && styles.chipActive]}>
                  <Text style={[styles.chipText, selectedParcelId === f.id && styles.chipTextActive]}>
                    {f.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.label}>Select Crop *</Text>
          <View style={styles.chipRow}>
            {crops.map(c => (
              <Pressable
                key={c.id}
                onPress={() => setSelectedCrop(c)}
                style={[styles.chip, selectedCrop?.id === c.id && styles.chipActive]}>
                <Text style={[styles.chipText, selectedCrop?.id === c.id && styles.chipTextActive]}>
                  {c.name_en}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInputField
            label="Season Name"
            required
            value={seasonName}
            onChangeText={setSeasonName}
            placeholder="e.g. Rabi 2026-27 or Kharif 2026"
          />
          <TextInputField
            label="Sowing Date (YYYY-MM-DD)"
            required
            value={sowingDate}
            onChangeText={setSowingDate}
            placeholder="2026-11-15"
          />
          <TextInputField
            label="Expected Harvest Date (YYYY-MM-DD, Optional)"
            value={harvestDate}
            onChangeText={setHarvestDate}
            placeholder="2027-04-20"
          />
          <TextInputField
            label="Field Notes (Optional)"
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Seed variety, basal fertilizer, irrigation plan..."
          />

          <Button title="Save Crop Season" onPress={handleCreate} loading={saving} />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Recorded Seasons ({seasons.length})</Text>
          {seasons.length === 0 ? (
            <Text style={styles.muted}>No crop seasons saved yet.</Text>
          ) : (
            seasons.map(s => (
              <View key={s.id} style={styles.seasonRow}>
                <View style={styles.flex}>
                  <Text style={styles.seasonTitle}>
                    {s.crop_name} · {s.season_name}
                  </Text>
                  <Text style={styles.seasonSub}>
                    Field: {s.parcel_name || 'Parcel'} · Sown {s.sowing_date}
                  </Text>
                </View>
                <View style={styles.rightCol}>
                  <StatusBadge
                    label={s.status}
                    tone={s.status === 'active' ? 'success' : 'neutral'}
                  />
                  {s.status === 'active' ? (
                    <Pressable onPress={() => handleMarkCompleted(s)} style={styles.completeLink}>
                      <Text style={styles.completeLinkText}>Mark Done</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.h3, color: colors.primary, marginBottom: spacing.md },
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
  muted: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  seasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  flex: { flex: 1, marginRight: spacing.sm },
  seasonTitle: { ...typography.subtitle, color: colors.textPrimary },
  seasonSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rightCol: { alignItems: 'flex-end' },
  completeLink: { marginTop: 4 },
  completeLinkText: { ...typography.captionBold, color: colors.primary },
});

export default AddSeasonScreen;
