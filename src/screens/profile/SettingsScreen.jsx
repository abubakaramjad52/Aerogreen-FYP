// AeroGreen Doctor4 integration
import {feedback} from '../../utils/feedback';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { TextInputField } from '../../components/common/TextInputField';
import { APP_VERSION, getConfiguredApiBaseUrl, setCustomApiBaseUrl } from '../../config/env';
import { ROUTES } from '../../constants/routes';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../hooks/useAuth';
import { setApiBaseUrlRuntime } from '../../services/apiClient';
import { userService } from '../../services/userService';
import { colors, radii, spacing, typography } from '../../theme';
import { extractApiError } from '../../utils/formatters';

const AREA_UNITS = ['acres', 'hectares', 'kanals', 'marlas', 'sqm'];

export function SettingsScreen({ navigation }) {
  const { logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [prefs, setPrefs] = useState({
    area_unit: 'acres',
    notify_field_events: true,
    notify_analysis_ready: true,
    notify_task_reminders: true,
    notify_weather_alerts: true,
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const [prefBusy,setPrefBusy] = useState(true);
  const [devApiUrl, setDevApiUrl] = useState('');

  useEffect(() => {
    userService
      .getPreferences()
      .then(data => setPrefs(data))
      .catch(() => feedback.error('Settings unavailable', 'Reopen Settings to load your preferences.'))
      .finally(() => setPrefBusy(false));
    getConfiguredApiBaseUrl().then(setDevApiUrl).catch(() => {});
  }, []);

  async function updatePref(patch) {
    if (prefBusy) return;
    setPrefBusy(true);
    try {
      const updated = await userService.updatePreferences(patch);
      setPrefs(updated);
      if (patch.language) await setLanguage(patch.language);
      feedback.success('Settings saved');
    } catch (err) {
      feedback.error('Could not update settings', extractApiError(err));
    } finally {
      setPrefBusy(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      feedback.warning('Missing Fields', 'Fill in current, new, and confirmation passwords.');
      return;
    }
    setChangingPass(true);
    try {
      await userService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      feedback.info('Password Changed', 'Your password was updated and other sessions were signed out.');
    } catch (err) {
      feedback.error('Password Change Failed', extractApiError(err));
    } finally {
      setChangingPass(false);
    }
  }

  async function handleSaveApiUrl() {
    const updated = await setCustomApiBaseUrl(devApiUrl);
    setApiBaseUrlRuntime(updated);
    setDevApiUrl(updated);
    feedback.info('Backend URL Updated', `API requests now target:\n${updated}`);
  }

  function handleLogout() {
    feedback.confirm('Log out?', 'Are you sure you want to log out of AeroGreen?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', onPress: () => logout() },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="Settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Language & Measurement Units</Text>
          <View style={styles.chipRow}>
            {[
              { code: 'en', label: 'English' },
              { code: 'ur', label: 'اردو (Urdu)' },
            ].map(l => (
              <Pressable
                key={l.code}
                disabled={prefBusy}
                onPress={() => {
                  updatePref({ language: l.code });
                }}
                style={[styles.chip, language === l.code && styles.chipActive]}>
                <Text style={[styles.chipText, language === l.code && styles.chipTextActive]}>
                  {l.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.subLabel}>Preferred Land Area Unit</Text>
          <View style={styles.chipRow}>
            {AREA_UNITS.map(unit => (
              <Pressable
                key={unit}
                disabled={prefBusy}
                onPress={() => updatePref({ area_unit: unit })}
                style={[styles.chip, prefs.area_unit === unit && styles.chipActive]}>
                <Text style={[styles.chipText, prefs.area_unit === unit && styles.chipTextActive]}>
                  {unit.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>In-App Notification Preferences</Text>
          {[
            { key: 'notify_field_events', label: 'Field saved & boundary version events' },
            { key: 'notify_analysis_ready', label: 'Land & suitability analysis completion' },
            { key: 'notify_task_reminders', label: 'Farm tasks & plant rechecks' },
            { key: 'notify_weather_alerts', label: 'Weather outlook updates' },
          ].map(item => (
            <View key={item.key} style={styles.switchRow}>
              <Text style={styles.switchLabel}>{item.label}</Text>
              <Switch
                disabled={prefBusy}
                value={Boolean(prefs[item.key])}
                onValueChange={val => updatePref({ [item.key]: val })}
                trackColor={{ false: colors.border, true: colors.sage }}
                thumbColor={prefs[item.key] ? colors.primary : colors.surface}
              />
            </View>
          ))}
          <Text style={styles.note}>
            Note: In-app database notifications are active. Native push notifications (FCM/APNs) are
            not configured in this 40% evaluation milestone.
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Change Password</Text>
          <TextInputField
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
          />
          <TextInputField
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
          />
          <TextInputField
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
          />
          <Button title="Update Password" onPress={handleChangePassword} loading={changingPass} />
        </Card>

        {__DEV__ ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Developer Backend Server URL</Text>
            <TextInputField
              label="FastAPI Base URL (Emulator: 10.0.2.2 · Device: LAN IP)"
              value={devApiUrl}
              onChangeText={setDevApiUrl}
              placeholder="http://10.0.2.2:8000/api/v1"
            />
            <Button title="Apply Server URL" variant="outline" onPress={handleSaveApiUrl} />
          </Card>
        ) : null}

        <Card style={styles.card}>
          <Pressable
            style={styles.linkRow}
            onPress={() => navigation.navigate(ROUTES.PRIVACY_POLICY)}>
            <Text style={styles.linkLabel}>Privacy Policy & Data Transparency</Text>
          </Pressable>
          <Pressable style={styles.linkRow} onPress={() => navigation.navigate(ROUTES.ABOUT)}>
            <Text style={styles.linkLabel}>About AeroGreen (v{APP_VERSION})</Text>
          </Pressable>
        </Card>

        <Button title="Log Out" variant="danger" onPress={handleLogout} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.subtitle, color: colors.primary, marginBottom: spacing.md },
  subLabel: { ...typography.captionBold, color: colors.textPrimary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: radii.round,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary },
  chipTextActive: { color: colors.white, fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  switchLabel: { ...typography.body, color: colors.textPrimary, flex: 1, marginRight: spacing.md },
  note: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  linkRow: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  linkLabel: { ...typography.bodyMedium, color: colors.primary },
});

export default SettingsScreen;
