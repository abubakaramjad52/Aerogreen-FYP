// AeroGreen FarmerDesk v1
// AeroGreen AdminMarket 01
import {feedback} from '../../utils/feedback';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  Calendar,
  CheckSquare, ChevronRight, ShoppingBag,
  CloudSun,
  Compass,
  Globe,
  HelpCircle,
  Home,
  Info,
  Layers,
  Leaf,
  LogOut,
  MapPin,
  ScanLine,
  Settings,
  Shield,
  Sprout,
  Store,
  User,
  Wrench,
} from 'lucide-react-native';

import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../hooks/useAuth';
import { colors, radii, spacing, typography } from '../../theme';
import { getInitials } from '../../utils/formatters';

export function CustomDrawerContent({ navigation }) {
  const { user, logout } = useAuth();
  const roleLabel = (user?.roles?.[0] || 'farmer').toUpperCase();

  function goToTab(tabName, screen = null, params = undefined) {
    navigation.closeDrawer();
    if (screen) {
      navigation.navigate(ROUTES.MAIN_TABS, {
        screen: tabName,
        params: { screen, params },
      });
    } else {
      navigation.navigate(ROUTES.MAIN_TABS, { screen: tabName });
    }
  }

  function goToMainStack(screenName) {
    navigation.closeDrawer();
    navigation.getParent()?.navigate(screenName);
  }

  function confirmLogout() {
    feedback.confirm('Log out?', 'Are you sure you want to log out of AeroGreen?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        onPress: () => {
          navigation.closeDrawer();
          return logout();
        },
      },
    ]);
  }

  const sections = [
    {
      title: 'CORE MODULES',
      items: [
        { label: 'Home', icon: Home, onPress: () => goToTab(ROUTES.HOME_TAB, ROUTES.HOME) },
        { label: 'AI Crop Doctor', icon: ScanLine, onPress: () => goToMainStack(ROUTES.CROP_DOCTOR_STACK) },
        { label: 'Location-Based Suitability', icon: MapPin, onPress: () => goToTab(ROUTES.MAP_TAB, ROUTES.MAP_SCREEN) },
        { label: 'Kitchen Gardening', icon: Sprout, onPress: () => goToMainStack(ROUTES.KITCHEN_GARDENING) },
        { label: 'Smart Market', icon: ShoppingBag, onPress: () => { navigation.closeDrawer(); navigation.navigate(ROUTES.MAIN_TABS,{screen:'FarmerMarketTab'}); } },
        { label: 'Mandi Rates', icon: Store, onPress: () => goToMainStack(ROUTES.MANDI_RATES) },
      ],
    },
    {
      title: 'MY AGRIESTATE & OPERATIONS',
      items: [
        { label: 'My AgriEstate (Saved Fields)', icon: Layers, onPress: () => goToTab(ROUTES.FIELDS_TAB, ROUTES.MY_FIELDS) },
        { label: 'Crop Seasons', icon: Calendar, onPress: () => goToTab(ROUTES.FIELDS_TAB, ROUTES.ADD_SEASON) },
        { label: 'My Tasks', icon: CheckSquare, onPress: () => goToTab(ROUTES.TASKS_TAB, ROUTES.TASKS) },
        { label: 'Agricultural Services', icon: Wrench, onPress: () => { navigation.closeDrawer(); navigation.navigate(ROUTES.SERVICES_TAB, {screen: ROUTES.SERVICES}); } },
        { label: 'Land Analysis', icon: Compass, onPress: () => goToTab(ROUTES.MAP_TAB, ROUTES.LAND_ANALYSIS) },
        { label: 'Crop Suitability', icon: Sprout, onPress: () => goToTab(ROUTES.MAP_TAB, ROUTES.CROP_SUITABILITY) },
        { label: 'Weather Forecast', icon: CloudSun, onPress: () => goToTab(ROUTES.HOME_TAB, ROUTES.WEATHER) },
        { label: 'Crop Health (NDVI)', icon: Leaf, onPress: () => goToTab(ROUTES.HOME_TAB, ROUTES.CROP_HEALTH) },
      ],
    },
    {
      title: 'ACCOUNT & SUPPORT',
      items: [
        { label: 'Notifications', icon: Bell, onPress: () => goToMainStack(ROUTES.NOTIFICATIONS) },
        { label: 'My Profile', icon: User, onPress: () => goToMainStack(ROUTES.PROFILE) },
        { label: 'Language', icon: Globe, onPress: () => goToMainStack(ROUTES.LANGUAGE_SELECTION) },
        { label: 'Settings', icon: Settings, onPress: () => goToMainStack(ROUTES.SETTINGS) },
        { label: 'Help and Support', icon: HelpCircle, onPress: () => goToMainStack(ROUTES.HELP_STACK) },
        { label: 'Privacy Policy', icon: Shield, onPress: () => goToMainStack(ROUTES.PRIVACY_POLICY) },
        { label: 'About AeroGreen', icon: Info, onPress: () => goToMainStack(ROUTES.ABOUT) },
      ],
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>

        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user?.full_name)}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={2}>
              {user?.full_name || 'Farmer'}
            </Text>

            <View style={styles.rolePill}>
              <Text style={styles.roleText}>{roleLabel}</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {sections.map(section => (
          <View key={section.title} style={styles.sectionBlock}>
            <Text style={styles.sectionHeader}>{section.title}</Text>
            {section.items.map(item => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.label}
                  onPress={item.onPress}
                  style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}>
                  <View style={styles.itemIconWrap}>
                    <Icon size={17} color={colors.primary} />
                  </View>
                  <Text style={styles.itemLabel}>{item.label}</Text><ChevronRight size={16} color='#628273'/>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={confirmLogout}
          style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutPressed]}>
          <LogOut size={18} color="#973B33" />
          <Text style={styles.logoutLabel}>Log Out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#EDF7EE' },
  header: {
    backgroundColor: colors.primary,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(168,197,160,0.2)',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: radii.lg,
    padding: spacing.md,

  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DAF1DF',
    borderWidth: 2,
    borderColor: colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  avatarText: { ...typography.subtitle, color: '#104B36' },
  userInfo: { flex: 1 },
  userName: { ...typography.subtitle, color: colors.white },
  userContact: { ...typography.micro, color: colors.sage, marginTop: 2 },
  rolePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(210,245,214,0.16)',
    borderRadius: radii.round,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginTop: 5,
  },
  roleText: { fontSize: 10, fontWeight: '700', color: '#D1EBD6', letterSpacing: 0.6 },
  list: { flex: 1, paddingVertical: spacing.sm },
  sectionBlock: { marginBottom: spacing.sm },
  sectionHeader: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  itemPressed: { backgroundColor: colors.softGreen },
  itemIconWrap: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: { flex:1, ...typography.bodyMedium, color: colors.textPrimary, marginLeft: spacing.md },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46, borderWidth: 1, borderColor: '#EACDC8', backgroundColor: '#FFF9F7',
    borderRadius: radii.md,
    paddingVertical: spacing.sm + 3,
  },
  logoutPressed: { opacity: 0.8 },
  logoutLabel: { ...typography.subtitle, color: '#973B33', marginLeft: spacing.sm },
});

export default CustomDrawerContent;
