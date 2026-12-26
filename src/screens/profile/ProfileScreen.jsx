import {currentRole, roleNames} from '../../constants/accountTypes';
import React, { useCallback } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Mail, MapPin, Phone, Shield, Sprout } from 'lucide-react-native';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ScreenHeader } from '../../components/common/ScreenHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { colors, spacing, typography } from '../../theme';
import { formatDateShort, getInitials } from '../../utils/formatters';

export function ProfileScreen({ navigation }) {
  const { user, refreshUser } = useAuth();

  useFocusEffect(
    useCallback(() => {
      refreshUser().catch(() => {});
    }, [refreshUser]),
  );

  const profile = user?.profile || {};
  const locationText = [
    profile.village_or_locality,
    profile.tehsil_or_city,
    profile.district,
    profile.province,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="My Profile" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user?.full_name)}</Text>
          </View>
          <Text style={styles.name}>{user?.full_name || 'Account'}</Text>
          <View style={styles.badgeRow}>
            <StatusBadge label={(roleNames[currentRole(user)] || 'Account').toUpperCase()} tone="success" />
            <StatusBadge
              label={user?.is_verified ? 'Verified Account' : 'Unverified'}
              tone={user?.is_verified ? 'info' : 'warning'}
              style={styles.badgeSpace}
            />
          </View>
          <Text style={styles.memberSince}>Member since {formatDateShort(user?.created_at)}</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Contact & Location</Text>
          <View style={styles.infoRow}>
            <Mail size={16} color={colors.primary} />
            <Text style={styles.infoText}>{user?.email || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Phone size={16} color={colors.primary} />
            <Text style={styles.infoText}>{user?.phone || '—'}</Text>
          </View>
          <View style={styles.infoRow}>
            <MapPin size={16} color={colors.primary} />
            <Text style={styles.infoText}>{locationText || 'Location not set'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Shield size={16} color={colors.textSecondary} />
            <Text style={styles.hintText}>
              Verified email & mobile changes require re-verification for account security.
            </Text>
          </View>
        </Card>

        {currentRole(user) === 'farmer' && <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Farming Preferences</Text>
          <View style={styles.detailPair}>
            <Text style={styles.detailLabel}>Management Type</Text>
            <Text style={styles.detailValue}>{profile.farm_management_type || 'Not specified'}</Text>
          </View>
          <View style={styles.detailPair}>
            <Text style={styles.detailLabel}>Experience</Text>
            <Text style={styles.detailValue}>
              {profile.farming_experience_years != null
                ? `${profile.farming_experience_years} years`
                : 'Not specified'}
            </Text>
          </View>
          <View style={styles.detailPair}>
            <Text style={styles.detailLabel}>Preferred Language</Text>
            <Text style={styles.detailValue}>
              {user?.preferred_language === 'ur' ? 'Urdu (اردو)' : 'English'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Sprout size={16} color={colors.secondary} />
            <Text style={styles.infoText}>
              Crops: {(profile.primary_crop_interests || []).join(', ') || 'None selected'}
            </Text>
          </View>
        </Card>}

        <Button
          title="Edit Profile"
          onPress={() => navigation.navigate(ROUTES.EDIT_PROFILE)}
        />
        <Button
          title="Application Settings"
          variant="outline"
          onPress={() => navigation.navigate(ROUTES.SETTINGS)}
          style={styles.mtMd}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  heroCard: { alignItems: 'center', marginBottom: spacing.lg },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: { ...typography.h1, color: colors.white },
  name: { ...typography.h2, color: colors.textPrimary },
  badgeRow: { flexDirection: 'row', marginTop: spacing.sm },
  badgeSpace: { marginLeft: spacing.sm },
  memberSince: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  card: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.subtitle, color: colors.primary, marginBottom: spacing.md },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  infoText: { ...typography.body, color: colors.textPrimary, marginLeft: spacing.sm, flex: 1 },
  hintText: { ...typography.caption, color: colors.textSecondary, marginLeft: spacing.sm, flex: 1 },
  detailPair: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  detailLabel: { ...typography.body, color: colors.textSecondary },
  detailValue: { ...typography.bodyMedium, color: colors.textPrimary },
  mtMd: { marginTop: spacing.md },
});

export default ProfileScreen;
