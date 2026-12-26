import React from 'react';

import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import { ROUTES } from '../constants/routes';

import CropConditionsScreen
  from '../screens/maps/CropConditionsScreen';

import CropSuitabilityScreen
  from '../screens/maps/CropSuitabilityScreen';

import LandAnalysisScreen
  from '../screens/maps/LandAnalysisScreen';

import MapScreen
  from '../screens/maps/MapScreen';

import PolygonAnalyticsScreen
  from '../screens/maps/PolygonAnalyticsScreen';

import SaveFieldScreen
  from '../screens/maps/SaveFieldScreen';

import ScenarioComparisonScreen from '../screens/maps/ScenarioComparisonScreen';
import ScenarioHistoryScreen from '../screens/maps/ScenarioHistoryScreen';
import WhatIfSimulatorScreen from '../screens/maps/WhatIfSimulatorScreen';
const Stack = createNativeStackNavigator();

export function MapStack() {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}>

      <Stack.Screen
        name={ROUTES.MAP_SCREEN}
        component={MapScreen}
      />

      <Stack.Screen
        name={ROUTES.CROP_CONDITIONS}
        component={CropConditionsScreen}
      />

      <Stack.Screen
        name={ROUTES.POLYGON_ANALYTICS}
        component={PolygonAnalyticsScreen}
      />

      <Stack.Screen
        name={ROUTES.LAND_ANALYSIS}
        component={LandAnalysisScreen}
      />

      <Stack.Screen
        name={ROUTES.CROP_SUITABILITY}
        component={CropSuitabilityScreen}
      />

      <Stack.Screen
        name={ROUTES.SAVE_FIELD}
        component={SaveFieldScreen}
      />

      <Stack.Screen name={ROUTES.SCENARIO_COMPARISON} component={ScenarioComparisonScreen} />
      <Stack.Screen name={ROUTES.SCENARIO_HISTORY} component={ScenarioHistoryScreen} />
      <Stack.Screen name={ROUTES.WHAT_IF} component={WhatIfSimulatorScreen} />
    </Stack.Navigator>
  );
}

export default MapStack;