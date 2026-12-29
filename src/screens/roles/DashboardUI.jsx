// AeroGreen Doctor4 integration
import {colors} from '../../theme';
import React from 'react';
import {ImageBackground, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ArrowRight, Bell, Menu, ChevronRight} from 'lucide-react-native';
import {useAuth} from '../../hooks/useAuth';
import {ROUTES} from '../../constants/routes';

export const pine={ink:colors.deepPine, tint:colors.softGreen, accent:'#D7F690', bg:colors.background};
export const marine={ink:colors.primary, tint:colors.softGreen, accent:colors.softGreen, bg:colors.background};

export function Tap({style, ...props}) {
  return <Pressable accessibilityRole="button" {...props}
    style={({pressed})=>[style,pressed && {opacity:0.72}]}/>;
}

export function Page({theme, label, title, navigation, children}) {
  const {user}=useAuth();
  const first=user?.full_name?.trim().split(/\s+/)[0];
  return (
    <SafeAreaView edges={['top','left','right']} style={[s.fill,{backgroundColor:theme.bg}]}>
      <View style={[s.row,{paddingHorizontal:16,paddingVertical:12,backgroundColor:"#104B36"}]}>
        <Tap accessibilityLabel="Open menu" style={[s.circle,{backgroundColor:'rgba(255,255,255,0.16)'}]} onPress={()=>navigation.getParent().openDrawer()}>
          <Menu size={21} color='white'/>
        </Tap>
        <View style={s.fill}>
          <Text style={[s.tag,{color:'#D8F0D6'}]}>{label}</Text>
          <Text style={[s.heading,{color:'white'}]} numberOfLines={1}>{title || (first ? 'Hello, '+first : 'Welcome')}</Text>
        </View>
        <Tap accessibilityLabel="Notifications" style={[s.circle,{backgroundColor:'rgba(255,255,255,0.16)'}]} onPress={()=>navigation.navigate(ROUTES.NOTIFICATIONS)}>
          <Bell size={20} color='white'/>
        </Tap>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingHorizontal:16,paddingTop:5,paddingBottom:32,gap:14}}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Hero({theme,image,tag,title,action,onPress}) {
  return (
    <Tap accessibilityLabel={action} onPress={onPress} style={{borderRadius:24,overflow:'hidden',backgroundColor:theme.ink}}>
      <ImageBackground source={image} resizeMode="cover">
        <View style={{backgroundColor:theme.ink+'9F',padding:22,minHeight:202,justifyContent:'center',gap:10}}>
          <Text style={[s.tag,{color:theme.accent}]}>{tag}</Text>
          <Text style={{fontSize:30,lineHeight:34,fontWeight:'800',letterSpacing:-0.7,color:'#FFF'}}>{title}</Text>
          <View style={[s.row,{marginTop:6,borderRadius:24,alignSelf:'flex-start',backgroundColor:theme.accent,paddingHorizontal:16,minHeight:44}]}>
            <Text style={{fontSize:14,fontWeight:'700',color:theme.ink}}>{action}</Text>
            <ArrowRight size={17} color={theme.ink}/>
          </View>
        </View>
      </ImageBackground>
    </Tap>
  );
}

export function Shortcut({theme,icon:Icon,title,detail,onPress}) {
  return (
    <Tap style={[s.card,s.fill,{gap:5}]} onPress={onPress}>
      <View style={[s.row,{justifyContent:'space-between',marginBottom:7}]}>
        <View style={[s.badge,{backgroundColor:theme.tint}]}><Icon size={21} color={theme.ink}/></View>
        <ChevronRight color="#778A84" size={17}/>
      </View>
      <Text style={s.title}>{title}</Text>
      <Text style={s.detail}>{detail}</Text>
    </Tap>
  );
}

export function Section({theme,title,action,onPress}) {
  return (
    <View style={s.row}>
      <Text style={[s.heading,s.fill]}>{title}</Text>
      {action && <Tap onPress={onPress} style={{paddingVertical:13}}>
        <Text style={{color:theme.ink,fontWeight:'700'}}>{action}</Text>
      </Tap>}
    </View>
  );
}

export const s=StyleSheet.create({
  fill:{flex:1},
  row:{flexDirection:'row',alignItems:'center',gap:11},
  circle:{width:44,height:44,alignItems:'center',justifyContent:'center',backgroundColor:'#FFF',borderRadius:22},
  badge:{width:38,height:38,borderRadius:13,alignItems:'center',justifyContent:'center'},
  tag:{fontSize:11,fontWeight:'800',letterSpacing:1.45,marginBottom:2},
  heading:{fontSize:21,fontWeight:'800',letterSpacing:-0.45,color:'#152F32'},
  title:{fontSize:16,fontWeight:'700',color:'#162F35'},
  detail:{fontSize:13,lineHeight:19,color:'#50656A'},
  card:{padding:15,backgroundColor:'#FFF',borderRadius:20,borderWidth:1,borderColor:'#E2EAE8',gap:10},
});
