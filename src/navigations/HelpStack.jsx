import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import ContactSupportScreen from '../screens/help/ContactSupportScreen';
import FAQScreen from '../screens/help/FAQScreen';
import HelpScreen from '../screens/help/HelpScreen';

const Stack = createNativeStackNavigator();

export function HelpStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.HELP} component={HelpScreen} />
      <Stack.Screen name={ROUTES.FAQ} component={FAQScreen} />
      <Stack.Screen name={ROUTES.CONTACT_SUPPORT} component={ContactSupportScreen} />
    </Stack.Navigator>
  );
}

export default HelpStack;
