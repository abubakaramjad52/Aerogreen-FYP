import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import ServiceDetailsScreen from '../screens/services/ServiceDetailsScreen';
import ServicesScreen from '../screens/services/ServicesScreen';

const Stack = createNativeStackNavigator();

export function ServicesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.SERVICES} component={ServicesScreen} />
      <Stack.Screen name={ROUTES.SERVICE_DETAILS} component={ServiceDetailsScreen} />
    </Stack.Navigator>
  );
}

export default ServicesStack;
