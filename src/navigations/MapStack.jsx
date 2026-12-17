import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from '../constants/routes';
import CropSuitabilityScreen from '../screens/maps/CropSuitabilityScreen';
import LandAnalysisScreen from '../screens/maps/LandAnalysisScreen';
import MapScreen from '../screens/maps/MapScreen';
import PolygonAnalyticsScreen from '../screens/maps/PolygonAnalyticsScreen';
import SaveFieldScreen from '../screens/maps/SaveFieldScreen';

const Stack = createNativeStackNavigator();

export function MapStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={ROUTES.MAP_SCREEN} component={MapScreen} />
      <Stack.Screen name={ROUTES.POLYGON_ANALYTICS} component={PolygonAnalyticsScreen} />
      <Stack.Screen name={ROUTES.LAND_ANALYSIS} component={LandAnalysisScreen} />
      <Stack.Screen name={ROUTES.CROP_SUITABILITY} component={CropSuitabilityScreen} />
      <Stack.Screen name={ROUTES.SAVE_FIELD} component={SaveFieldScreen} />
    </Stack.Navigator>
  );
}

export default MapStack;
