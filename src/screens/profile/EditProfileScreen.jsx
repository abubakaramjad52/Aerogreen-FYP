import {feedback} from '../../utils/feedback';
import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { TextInputField } from '../../components/common/TextInputField';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/userService';
import { colors, spacing } from '../../theme';
import { extractApiError } from '../../utils/formatters';

export function EditProfileScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const profile = user?.profile || {};

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [province, setProvince] = useState(profile.province || '');
  const [district, setDistrict] = useState(profile.district || '');
  const [tehsil, setTehsil] = useState(profile.tehsil_or_city || '');
  const [village, setVillage] = useState(profile.village_or_locality || '');
  const [experience, setExperience] = useState(
    profile.farming_experience_years != null ? String(profile.farming_experience_years) : '',
  );
  const [managementType, setManagementType] = useState(profile.farm_management_type || '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (fullName.trim().length < 2) {
      feedback.warning('Check your details', 'Full name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const exp = experience.trim() ? parseInt(experience.trim(), 10) : null;
      await userService.updateProfile({
        full_name: fullName.trim(),
        province: province.trim() || null,
        district: district.trim() || null,
        tehsil_or_city: tehsil.trim() || null,
        village_or_locality: village.trim() || null,
        farming_experience_years: Number.isFinite(exp) ? exp : null,
        farm_management_type: managementType.trim() || null,
      });
      await refreshUser();
      feedback.success('Profile updated');
      navigation.goBack();
    } catch (err) {
      feedback.error('Update Failed', extractApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Edit Profile" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card>
          <TextInputField
            label="Full Name"
            required
            value={fullName}
            onChangeText={setFullName}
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
            label="Tehsil or City"
            value={tehsil}
            onChangeText={setTehsil}
            autoCapitalize="words"
          />
          <TextInputField
            label="Village or Locality"
            value={village}
            onChangeText={setVillage}
            autoCapitalize="words"
          />
          {user?.roles?.includes('farmer') && <>
          <TextInputField
            label="Farming Experience (Years)"
            value={experience}
            onChangeText={setExperience}
            keyboardType="numeric"
          />
          <TextInputField
            label="Farm Management Type"
            value={managementType}
            onChangeText={setManagementType}
            placeholder="Owner, Tenant, Farm Manager"
            autoCapitalize="words"
          />
          </>}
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

export default EditProfileScreen;
