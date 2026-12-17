import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import LanguageSelectionScreen from '../screens/auth/LanguageSelectionScreen';
import KitchenGardeningScreen from '../screens/main/KitchenGardeningScreen';
import KitchenPlantDetailsScreen from '../screens/main/KitchenPlantDetailsScreen';
import MandiRatesScreen from '../screens/main/MandiRatesScreen';
import NotificationsScreen from '../screens/main/NotificationsScreen';
import AboutScreen from '../screens/profile/AboutScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import PrivacyPolicyScreen from '../screens/profile/PrivacyPolicyScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import SettingsScreen from '../screens/profile/SettingsScreen';
import CropDoctorStack from './CropDoctorStack';
import HelpStack from './HelpStack';
import MainDrawer from './MainDrawer';
import MapStack from './MapStack';

const Stack = createNativeStackNavigator();

export function MainStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.MAIN_DRAWER} component={MainDrawer} />
      <Stack.Screen name={ROUTES.CROP_DOCTOR_STACK} component={CropDoctorStack} />
      <Stack.Screen name={ROUTES.KITCHEN_GARDENING} component={KitchenGardeningScreen} />
      <Stack.Screen name={ROUTES.KITCHEN_PLANT_DETAILS} component={KitchenPlantDetailsScreen} />
      <Stack.Screen name={ROUTES.MANDI_RATES} component={MandiRatesScreen} />
      <Stack.Screen name={ROUTES.MAP_STACK} component={MapStack} />
      <Stack.Screen name={ROUTES.NOTIFICATIONS} component={NotificationsScreen} />
      <Stack.Screen name={ROUTES.PROFILE} component={ProfileScreen} />
      <Stack.Screen name={ROUTES.EDIT_PROFILE} component={EditProfileScreen} />
      <Stack.Screen name={ROUTES.SETTINGS} component={SettingsScreen} />
      <Stack.Screen name={ROUTES.PRIVACY_POLICY} component={PrivacyPolicyScreen} />
      <Stack.Screen name={ROUTES.ABOUT} component={AboutScreen} />
      <Stack.Screen name={ROUTES.LANGUAGE_SELECTION} component={LanguageSelectionScreen} />
      <Stack.Screen name={ROUTES.HELP_STACK} component={HelpStack} />
    </Stack.Navigator>
  );
}

export default MainStack;
