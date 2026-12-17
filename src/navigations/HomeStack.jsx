import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import CropHealthScreen from '../screens/main/CropHealthScreen';
import HomeScreen from '../screens/main/HomeScreen';
import NotificationsScreen from '../screens/main/NotificationsScreen';
import WeatherScreen from '../screens/main/WeatherScreen';

const Stack = createNativeStackNavigator();

export function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.HOME} component={HomeScreen} />
      <Stack.Screen name={ROUTES.NOTIFICATIONS} component={NotificationsScreen} />
      <Stack.Screen name={ROUTES.WEATHER} component={WeatherScreen} />
      <Stack.Screen name={ROUTES.CROP_HEALTH} component={CropHealthScreen} />
    </Stack.Navigator>
  );
}

export default HomeStack;
