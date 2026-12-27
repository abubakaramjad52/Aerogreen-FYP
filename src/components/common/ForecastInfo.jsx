import React,{useState} from 'react';
import {View,Text,Pressable,Linking} from 'react-native';
import {Info} from 'lucide-react-native';
import {colors} from '../../theme';

export default function ForecastInfo({dark=false}){
 const [visible,toggle]=useState(false);
 const [failed,fail]=useState(false);
 const color=dark?'#E5F6E4':colors.primary;
 return <View>
   <Pressable accessibilityRole="button" accessibilityState={{expanded:visible}} onPress={()=>toggle(!visible)}
     style={{minHeight:40,flexDirection:'row',gap:6,alignItems:'center',alignSelf:'flex-start'}}>
     <Info size={16} color={color}/><Text style={{color,fontWeight:'600'}}>About this forecast</Text>
   </Pressable>
   {visible&&<View style={{gap:6}}>
     <Text style={{color,lineHeight:19}}>Daily temperatures use local time. GPS weather uses your coordinates. A nearby city is a reference point.</Text>
     {[['Weather by Open-Meteo','https://open-meteo.com/'],['Place names by GeoNames','https://www.geonames.org/'],['CC BY 4.0 · Values rounded for display','https://creativecommons.org/licenses/by/4.0/']].map(([name,url])=>
       <Text key={name} accessibilityRole="link" style={{color,textDecorationLine:'underline',paddingVertical:4}} onPress={()=>Linking.openURL(url).catch(()=>fail(true))}>{name}</Text>)}
     {failed&&<Text style={{color}}>Could not open the link.</Text>}
   </View>}
 </View>
}
