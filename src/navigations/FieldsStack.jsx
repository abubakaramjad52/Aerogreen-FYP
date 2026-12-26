import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import AddSeasonScreen from '../screens/fields/AddSeasonScreen';
import EditFieldScreen from '../screens/fields/EditFieldScreen';
import FieldDetailsScreen from '../screens/fields/FieldDetailsScreen';
import MyFieldsScreen from '../screens/fields/MyFieldsScreen';

import ScenarioComparisonScreen from '../screens/maps/ScenarioComparisonScreen';
import ScenarioHistoryScreen from '../screens/maps/ScenarioHistoryScreen';
const Stack = createNativeStackNavigator();

export function FieldsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.MY_FIELDS} component={MyFieldsScreen} />
      <Stack.Screen name={ROUTES.FIELD_DETAILS} component={FieldDetailsScreen} />
      <Stack.Screen name={ROUTES.EDIT_FIELD} component={EditFieldScreen} />
      <Stack.Screen name={ROUTES.ADD_SEASON} component={AddSeasonScreen} />
      <Stack.Screen name={ROUTES.SCENARIO_COMPARISON} component={ScenarioComparisonScreen} />
      <Stack.Screen name={ROUTES.SCENARIO_HISTORY} component={ScenarioHistoryScreen} />
    </Stack.Navigator>
  );
}

export default FieldsStack;
