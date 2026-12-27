import React from 'react';
import {Text, View, Pressable} from 'react-native';
import {Leaf,ChevronRight} from 'lucide-react-native';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import {AuthContext} from '../../context/AuthContext';
import {pick} from '../../services/planCache';
import {garden} from '../../constants/roleTabs';

export default function RecentGarden6({children, inList=false}){
  const {user}=React.useContext(AuthContext);
  const nav=useNavigation();
  const [match,setMatch]=React.useState(null);
  useFocusEffect(React.useCallback(()=>{
    let live=true;
    setMatch(null);
    pick(user?.id).then(x=>{if(live)setMatch(x)}).catch(()=>{});
    return ()=>{live=false};
  },[user?.id]));
  if(!match)return children||null;
  return <Pressable accessibilityRole="button" accessibilityLabel={'Recent match for '+match.garden+', '+match.name}
    onPress={()=>inList?nav.navigate('GardenDetails',{id:match.id}):nav.navigate(garden.gardens)}
    style={({pressed})=>({padding:16,borderRadius:18,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:pressed?'#D6EDC8':'#EDF7E8'})}>
    <Leaf size={22} color="#21603F"/>
    <View style={{flex:1,gap:5}}>
      <Text style={{color:'#286344',fontWeight:'700',fontSize:12}}>YOUR RECENT MATCH</Text>
      <Text style={{color:'#154A33',fontWeight:'700',fontSize:17}}>{match.name} · {match.garden}</Text>
      <Text style={{color:'#385444',lineHeight:20}}>{match.note}</Text>
    </View>
    <ChevronRight size={19} color="#286344"/>
  </Pressable>;
}
