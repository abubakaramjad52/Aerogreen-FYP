import { GardenerTabs, BuyerTabs } from './RoleTabs';
import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { useAuth } from '../hooks/useAuth';
import { currentRole } from '../constants/accountTypes';
import { RoleDashboard, RoleMenu } from '../screens/main/RoleDashboard';
import CustomDrawerContent from '../components/navigation/CustomDrawerContent';
import { ROUTES } from '../constants/routes';
import BottomTabNavigator from './BottomTabNavigator';

const Drawer = createDrawerNavigator();

export function MainDrawer() {
  const {user} = useAuth();
  const role = currentRole(user);
  const farmer = role === 'farmer';
  const tabs = {farmer: BottomTabNavigator, home_gardener: GardenerTabs, agri_buyer: BuyerTabs};
  return (
    <Drawer.Navigator
      drawerContent={props => farmer ? <CustomDrawerContent {...props} /> : <RoleMenu {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: 295 },
        swipeEdgeWidth: 36,
      }}>
      <Drawer.Screen name={ROUTES.MAIN_TABS} component={tabs[role] || RoleDashboard} />
    </Drawer.Navigator>
  );
}

export default MainDrawer;
