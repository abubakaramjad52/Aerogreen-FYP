import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import CustomDrawerContent from '../components/navigation/CustomDrawerContent';
import { ROUTES } from '../constants/routes';
import BottomTabNavigator from './BottomTabNavigator';

const Drawer = createDrawerNavigator();

export function MainDrawer() {
  return (
    <Drawer.Navigator
      drawerContent={props => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: 295 },
        swipeEdgeWidth: 36,
      }}>
      <Drawer.Screen name={ROUTES.MAIN_TABS} component={BottomTabNavigator} />
    </Drawer.Navigator>
  );
}

export default MainDrawer;
