import {feedback} from '../../utils/feedback';
import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { TextInputField } from '../../components/common/TextInputField';
import { fieldService } from '../../services/fieldService';
import { colors, spacing } from '../../theme';
import { extractApiError } from '../../utils/formatters';

export function EditFieldScreen({ navigation, route }) {
  const { field } = route.params;
  const [name, setName] = useState(field.name || '');
  const [farmName, setFarmName] = useState(field.farm_name || '');
  const [province, setProvince] = useState(field.province || '');
  const [district, setDistrict] = useState(field.district || '');
  const [currentCrop, setCurrentCrop] = useState(field.current_crop || '');
  const [irrigation, setIrrigation] = useState(field.irrigation_method || '');
  const [management, setManagement] = useState(field.land_management_type || '');
  const [description, setDescription] = useState(field.description || '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (name.trim().length < 2) {
      feedback.warning('Check your details', 'Field name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await fieldService.updateField(field.id, {
        name: name.trim(),
        farm_name: farmName.trim() || null,
        province: province.trim() || null,
        district: district.trim() || null,
        current_crop: currentCrop.trim() || null,
        irrigation_method: irrigation.trim() || null,
        land_management_type: management.trim() || null,
        description: description.trim() || null,
      });
      feedback.success('Field details updated');
      navigation.goBack();
    } catch (err) {
      feedback.error('Update Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Edit Field Information" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card>
          <TextInputField label="Field Name" required value={name} onChangeText={setName} autoCapitalize="words" />
          <TextInputField label="Farm Name" value={farmName} onChangeText={setFarmName} autoCapitalize="words" />
          <TextInputField label="Province" value={province} onChangeText={setProvince} autoCapitalize="words" />
          <TextInputField label="District" value={district} onChangeText={setDistrict} autoCapitalize="words" />
          <TextInputField label="Current Crop" value={currentCrop} onChangeText={setCurrentCrop} autoCapitalize="words" />
          <TextInputField label="Irrigation Method" value={irrigation} onChangeText={setIrrigation} />
          <TextInputField label="Land Management Type" value={management} onChangeText={setManagement} />
          <TextInputField label="Notes" value={description} onChangeText={setDescription} multiline />
          <Button title="Save Changes" onPress={handleSave} loading={saving} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
});

export default EditFieldScreen;
