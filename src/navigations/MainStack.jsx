// AeroGreen Doctor4 integration
import {CareScreen} from '../components/doctor4/Care';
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
import { useAuth } from '../hooks/useAuth';
import { currentRole } from '../constants/accountTypes';
import WeatherScreen from '../screens/main/WeatherScreen';
import MarketScreen from '../screens/market/MarketScreen';
import SellProduce from '../screens/market/SellProduce';
import ProduceDetails from '../screens/market/ProduceDetails';
import {AccountForm} from '../screens/admin/Accounts';
import {Ad} from '../screens/admin/Ads';
import {WriteNotice} from '../screens/admin/Notices';
import GrowthScreen from '../screens/gardens/GrowthScreen';
import WateringScreen from '../screens/gardens/WateringScreen';
import LayoutPlanner from '../screens/gardens/LayoutPlanner';
import PlantMatches from '../screens/gardens/PlantMatches';
import GardenForm from '../screens/gardens/GardenForm';
import {GardenDetails} from '../screens/gardens/MyGardens';
import MainDrawer from './MainDrawer';
import MapStack from './MapStack';

const Stack = createNativeStackNavigator();

export function MainStack() {
  const {user} = useAuth();
  const role = currentRole(user);
  return (
    <Stack.Navigator key={role} screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.MAIN_DRAWER} component={MainDrawer} />
      {['farmer','home_gardener'].includes(role) && <>
      <Stack.Screen name={ROUTES.CROP_DOCTOR_STACK} component={CropDoctorStack} />
      <Stack.Screen name={ROUTES.KITCHEN_GARDENING} component={KitchenGardeningScreen} />
      <Stack.Screen name={ROUTES.KITCHEN_PLANT_DETAILS} component={KitchenPlantDetailsScreen} />
      </>}
      {role === 'home_gardener' && <>
        <Stack.Screen name="PlantMatches" component={PlantMatches} />
        <Stack.Screen name="LayoutPlanner" component={LayoutPlanner} />
        <Stack.Screen name="Growth" component={GrowthScreen} />
        <Stack.Screen name="Watering" component={WateringScreen} />
        <Stack.Screen name="GardenForm" component={GardenForm} />
        <Stack.Screen name="GardenDetails" component={GardenDetails} />
      </>}
      {role === 'home_gardener' && <Stack.Screen name={ROUTES.WEATHER} component={WeatherScreen} />}
      {['farmer','agri_buyer'].includes(role) && <Stack.Screen name={ROUTES.MANDI_RATES} component={MandiRatesScreen} />}
      {role === 'farmer' && <Stack.Screen name={ROUTES.MAP_STACK} component={MapStack} />}
      {['farmer','agri_buyer','admin'].includes(role) &&
        <Stack.Screen name="SmartMarket" component={MarketScreen} />}
      {['farmer','agri_buyer'].includes(role) &&
        <Stack.Screen name="ProduceDetails" component={ProduceDetails} />}
      {role==='farmer' && <Stack.Screen name="SellProduce" component={SellProduce} />}
      {role==='admin' && <>
        <Stack.Screen name="StaffCare4" component={CareScreen}/>
        <Stack.Screen name="StaffAccountForm" component={AccountForm}/>
        <Stack.Screen name="StaffAd" component={Ad}/>
        <Stack.Screen name="WriteNotice" component={WriteNotice}/>
      </>}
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
