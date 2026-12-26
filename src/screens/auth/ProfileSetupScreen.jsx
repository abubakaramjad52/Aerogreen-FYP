import {feedback} from '../../utils/feedback';
import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Building2, Home, MapPin } from 'lucide-react-native';
import { AuthPrimaryButton } from '../../components/auth/AuthButtons';
import { AuthInput } from '../../components/auth/AuthInput';
import { AuthShell } from '../../components/auth/AuthShell';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/userService';
import { extractApiError } from '../../utils/formatters';

export function ProfileSetupScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const [province, setProvince] = useState(user?.profile?.province || 'Punjab');
  const [district, setDistrict] = useState(user?.profile?.district || '');
  const [tehsil, setTehsil] = useState(user?.profile?.tehsil_or_city || '');
  const [village, setVillage] = useState(
    user?.profile?.village_or_locality || '',
  );
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await userService.updateProfile({
        province,
        district,
        tehsil_or_city: tehsil || null,
        village_or_locality: village || null,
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
    <AuthShell compactHeader onBack={() => navigation.goBack()}>
      <Text style={styles.heading}>Farmer Profile</Text>
      <Text style={styles.subheading}>
        Your district and province personalize local weather summaries and
        regional crop references.
      </Text>

      <AuthInput
        value={province}
        onChangeText={setProvince}
        placeholder="Province"
        autoCapitalize="words"
        leftIcon={<MapPin size={19} color="#2C3E34" strokeWidth={1.8} />}
      />
      <AuthInput
        value={district}
        onChangeText={setDistrict}
        placeholder="District"
        autoCapitalize="words"
        leftIcon={<MapPin size={19} color="#2C3E34" strokeWidth={1.8} />}
      />
      <AuthInput
        value={tehsil}
        onChangeText={setTehsil}
        placeholder="Tehsil / City (Optional)"
        autoCapitalize="words"
        leftIcon={<Building2 size={19} color="#6F7D75" strokeWidth={1.8} />}
      />
      <AuthInput
        value={village}
        onChangeText={setVillage}
        placeholder="Village / Locality (Optional)"
        autoCapitalize="words"
        leftIcon={<Home size={19} color="#6F7D75" strokeWidth={1.8} />}
      />

      <AuthPrimaryButton
        title="Save Profile"
        onPress={handleSave}
        loading={saving}
        style={styles.submitBtn}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: '#113B26',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 14.5,
    color: '#5B6D62',
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 20,
  },
  submitBtn: {
    marginTop: 8,
  },
});

export default ProfileSetupScreen;
