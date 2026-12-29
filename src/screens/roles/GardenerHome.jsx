// AeroGreen FarmerDesk v1
import AGRecentGarden6 from '../gardens/RecentGarden6';
import React from 'react';
import {Text, View} from 'react-native';
import {CloudSun, Droplets, Leaf, ScanLine, Sun, ChevronRight} from 'lucide-react-native';
import {AppImages} from '../../AppImages';
import {KITCHEN_PLANTS} from '../../data/kitchenGardeningData';
import {ROUTES} from '../../constants/routes';
import {garden} from '../../constants/roleTabs';
import {Hero, Page, Section, Shortcut, Tap, pine, s} from './DashboardUI';

export default function GardenerHome({navigation}) {
  const plant=KITCHEN_PLANTS[(new Date().getDate()-1)%KITCHEN_PLANTS.length];
  const guides=()=>navigation.navigate(ROUTES.KITCHEN_GARDENING);
  return (
    <Page navigation={navigation} theme={pine} label="HOME GARDENER">
      <Hero image={AppImages.banners.kitchenGardening} theme={pine}
        tag="GARDEN MANAGEMENT" title={'Your kitchen\ngarden'} action="My Gardens" onPress={()=>navigation.navigate(garden.gardens)}/>
      <Tap style={[s.card,s.row]} onPress={guides}>
        <Leaf size={22} color={pine.ink}/>
        <Text style={[s.title,s.fill]}>Browse plant guides</Text>
        <Text style={s.detail}>{KITCHEN_PLANTS.length} guides</Text>
        <ChevronRight size={18} color={pine.ink}/>
      </Tap>
      <View style={[s.row,{alignItems:'stretch'}]}>
        <Shortcut theme={pine} icon={ScanLine} title="Crop Doctor" detail="Leaf scan demo"
          onPress={()=>navigation.navigate(garden.doctor)}/>
        <Shortcut theme={pine} icon={CloudSun} title="Weather" detail="7-day forecast"
          onPress={()=>navigation.navigate(ROUTES.WEATHER)}/>
      </View>
      <AGRecentGarden6><Section theme={pine} title="Plant of the day" action="All guides" onPress={guides}/>
      <Tap style={s.card} onPress={()=>navigation.navigate(ROUTES.KITCHEN_PLANT_DETAILS,{plantId:plant.id})}>
        <View style={s.row}>
          <View style={[s.badge,{backgroundColor:pine.tint}]}><Leaf size={20} color={pine.ink}/></View>
          <View style={s.fill}>
            <Text style={s.title}>{plant.name}  {plant.urduName}</Text>
            <Text style={s.detail}>{plant.category} · {plant.difficulty}</Text>
          </View>
          <ChevronRight size={20} color={pine.ink}/>
        </View>
        <View style={s.row}><Sun size={18} color="#A76500"/><Text style={[s.detail,s.fill]}>{plant.sunlight}</Text></View>
        <View style={s.row}><Droplets size={18} color="#218653"/><Text style={[s.detail,s.fill]}>{plant.watering}</Text></View>
        <View style={{backgroundColor:pine.bg,padding:13,borderRadius:13,gap:4}}>
          <Text style={[s.tag,{color:pine.ink}]}>GROWING TIP</Text>
          <Text style={s.detail}>{plant.tip}</Text>
        </View>
      </Tap></AGRecentGarden6>
    </Page>
  );
}
