// AeroGreen AdminMarket 01
import ServicesStack from './ServicesStack';
import Presence from '../screens/admin/Presence';
import { GardenerTabs, BuyerTabs, AdminTabs } from './RoleTabs';
import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { useAuth } from '../hooks/useAuth';
import { currentRole } from '../constants/accountTypes';
import { RoleDashboard, RoleMenu } from '../screens/main/RoleDashboard';
import CustomDrawerContent from '../components/navigation/CustomDrawerContent';
import { ROUTES } from '../constants/routes';
import BottomTabNavigator from './BottomTabNavigator';

const Drawer = createDrawerNavigator();

export function MainDrawer({navigation}) {
  const {user} = useAuth();
  const role = currentRole(user);
  const farmer = role === 'farmer';
  const tabs = {admin: AdminTabs, farmer: BottomTabNavigator, home_gardener: GardenerTabs, agri_buyer: BuyerTabs};
  return (
    <>
    <Drawer.Navigator
      drawerContent={props => farmer ? <CustomDrawerContent {...props} /> : <RoleMenu {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: 295 },
        swipeEdgeWidth: 36,
      }}>
      <Drawer.Screen name={ROUTES.MAIN_TABS} component={tabs[role] || RoleDashboard} />
      {farmer && <Drawer.Screen name={ROUTES.SERVICES_TAB} component={ServicesStack}/>}
    </Drawer.Navigator>
    <Presence key={user?.id} navigation={navigation}/>
    </>
  );
}

export default MainDrawer;
