import Overview from '../screens/admin/Overview';
import {Accounts} from '../screens/admin/Accounts';
import {Ads} from '../screens/admin/Ads';
import {Notices} from '../screens/admin/Notices';
import {colors} from '../theme';
import React from 'react';
import {View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {Home, Sprout, ScanLine, CloudSun, User, Search, Bookmark, Store, Users, Bell} from 'lucide-react-native';
import {garden, buyer} from '../constants/roleTabs';
import {MyGardens} from '../screens/gardens/MyGardens';
import WeatherScreen from '../screens/main/WeatherScreen';
import MandiRatesScreen from '../screens/main/MandiRatesScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import CropDoctorStack from './CropDoctorStack';
import GardenerHome from '../screens/roles/GardenerHome';
import {BuyerHome, Catalog, Saved, CatalogProvider} from '../screens/roles/BuyerScreens';
import {pine, marine} from '../screens/roles/DashboardUI';
import {useAuth} from '../hooks/useAuth';

const Tab = createBottomTabNavigator();
const adminPages = [
  ['StaffHome','Home',Home,Overview],
  ['StaffUsers','Users',Users,Accounts],
  ['StaffMarket','Market',Store,Ads],
  ['StaffNotices','Notices',Bell,Notices],
  ['StaffProfile','Profile',User,ProfileScreen],
];
export function AdminTabs(){
  return <Navigation pages={adminPages} theme={{ink:colors.primary,tint:colors.softGreen}}/>;
}
const gardenPages = [
  [garden.home, 'Home', Home, GardenerHome],
  [garden.gardens, 'Gardens', Sprout, MyGardens],
  [garden.doctor, 'Doctor', ScanLine, CropDoctorStack],
  [garden.weather, 'Weather', CloudSun, WeatherScreen],
  [garden.profile, 'Profile', User, ProfileScreen],
];
const buyerPages = [
  [buyer.home, 'Home', Home, BuyerHome],
  [buyer.catalog, 'Explore', Search, Catalog],
  [buyer.saved, 'Saved', Bookmark, Saved],
  [buyer.markets, 'Markets', Store, MandiRatesScreen],
  [buyer.profile, 'Profile', User, ProfileScreen],
];

function Navigation({pages, theme}) {
  return (
    <Tab.Navigator initialRouteName={pages[0][0]} backBehavior="initialRoute"
      screenOptions={{
        headerShown:false, tabBarHideOnKeyboard:true, tabBarLabelPosition:'below-icon',
        tabBarActiveTintColor:theme.ink, tabBarInactiveTintColor:'#60716D',
        tabBarStyle:{backgroundColor:'#FFFFFF',borderTopColor:'#DFE7E3',paddingTop:3},
        tabBarLabelStyle:{fontSize:11,fontWeight:'600',paddingBottom:2},
      }}>
      {pages.map(([name,title,Icon,component])=>(
        <Tab.Screen key={name} name={name} component={component} options={{
          title,
          tabBarIcon:({focused,color})=>(
            <View style={{paddingHorizontal:14,paddingVertical:3,borderRadius:16,
              backgroundColor:focused ? theme.tint : 'transparent'}}>
              <Icon color={color} size={21} strokeWidth={focused ? 2.4 : 1.8}/>
            </View>
          ),
        }}/>
      ))}
    </Tab.Navigator>
  );
}

export function GardenerTabs() {
  return <Navigation pages={gardenPages} theme={pine}/>;
}

export function BuyerTabs() {
  const {user}=useAuth();
  return (
    <CatalogProvider key={user.id} userId={user.id}>
      <Navigation pages={buyerPages} theme={marine}/>
    </CatalogProvider>
  );
}
