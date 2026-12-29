// AeroGreen FarmerDesk v1
// AeroGreen AdminMarket 01
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckSquare, Home, Layers, MapPin, ShoppingBag } from 'lucide-react-native';
import { ROUTES } from '../constants/routes';
import { useLanguage } from '../context/LanguageContext';
import { colors, radii, shadows, spacing, typography } from '../theme';
import FieldsStack from './FieldsStack';
import HomeStack from './HomeStack';
import MapStack from './MapStack';
import MarketScreen from '../screens/market/MarketScreen';
import TasksStack from './TasksStack';

const Tab = createBottomTabNavigator();

function CustomTabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  const { t, language } = useLanguage();

  const tabMeta = {
    [ROUTES.HOME_TAB]: { label: t('tabs.home'), icon: Home },
    [ROUTES.FIELDS_TAB]: { label: t('tabs.fields'), icon: Layers },
    [ROUTES.MAP_TAB]: { label: t('tabs.map'), icon: MapPin, isCenter: true },
    [ROUTES.TASKS_TAB]: { label: t('tabs.tasks'), icon: CheckSquare },
    FarmerMarketTab: { label: language === 'ur' ? 'مارکیٹ' : 'Market', icon: ShoppingBag },
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const meta = tabMeta[route.name] || { label: route.name, icon: Home };
        const Icon = meta.icon;

        function onPress() {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        }

        if (meta.isCenter) {
          return (
            <View key={route.key} style={styles.centerSlot}>
              <View style={[styles.centerHalo, isFocused && styles.centerHaloActive]}>
                <Pressable
                  onPress={onPress}
                  accessibilityRole="button"
                  accessibilityLabel="Open GIS Map"
                  style={({ pressed }) => [
                    styles.centerButton,
                    isFocused && styles.centerButtonActive,
                    pressed && styles.centerPressed,
                  ]}>
                  <MapPin size={24} color={colors.white} />
                </Pressable>
              </View>
              <Text style={[styles.centerLabel, isFocused && styles.labelActive]}>
                {meta.label}
              </Text>
            </View>
          );
        }

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="button"
            style={styles.tabItem}>
            <View style={[styles.tabPill, isFocused && styles.tabPillActive]}>
              <Icon
                size={20}
                color={isFocused ? colors.primary : colors.textSecondary}
              />
            </View>
            <Text style={[styles.tabLabel, isFocused && styles.labelActive]} numberOfLines={1}>
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BottomTabNavigator() {
  return (
    <Tab.Navigator
      initialRouteName={ROUTES.HOME_TAB}
      tabBar={props => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false, lazy: false }}>
      <Tab.Screen name={ROUTES.HOME_TAB} component={HomeStack} />
      <Tab.Screen name={ROUTES.FIELDS_TAB} component={FieldsStack} />
      <Tab.Screen name={ROUTES.MAP_TAB} component={MapStack} />
      <Tab.Screen name={ROUTES.TASKS_TAB} component={TasksStack} />
      <Tab.Screen name="FarmerMarketTab" component={MarketScreen} options={{lazy:true}} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: '#E3EBE4',
    paddingTop: spacing.xs + 2,
    paddingHorizontal: spacing.xs,
    ...shadows.floating,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  tabPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.round,
  },
  tabPillActive: {
    backgroundColor: colors.softGreen,
  },
  tabLabel: {
    ...typography.micro,
    color: colors.textSecondary,
    marginTop: 2,
  },
  labelActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  centerHalo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -28,
    ...shadows.floating,
  },
  centerHaloActive: {
    backgroundColor: colors.softGreen,
  },
  centerButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerButtonActive: {
    backgroundColor: colors.secondary,
  },
  centerPressed: {
    transform: [{ scale: 0.95 }],
  },
  centerLabel: {
    ...typography.micro,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
});

export default BottomTabNavigator;
