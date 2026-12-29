// AeroGreen AdminMarket 01
import {getInitials} from '../../utils/formatters';
import {Home,Users,Store,Bell,User,Settings,Globe,HelpCircle,Leaf,CloudSun,Bookmark,MapPin,ScanLine,ChevronRight,LogOut,Megaphone} from 'lucide-react-native';
import {feedback} from '../../utils/feedback';
import React, {useEffect,useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Button} from '../../components/common/Button';
import {Card} from '../../components/common/Card';
import {ScreenHeader} from '../../components/common/ScreenHeader';
import {currentRole,destinations,roleNames} from '../../constants/accountTypes';
import {roleMenus} from '../../constants/roleTabs';
import {ROUTES} from '../../constants/routes';
import {useAuth} from '../../hooks/useAuth';
import apiClient from '../../services/apiClient';
import {extractApiError} from '../../utils/formatters';
import {colors} from '../../theme';

function Overview({role}) {
  const admin = role === 'admin';
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [retry,setRetry] = useState(0);
  const [search,setSearch] = useState('');
  useEffect(()=>{
    let live = true;
    setError(''); setData(null);
    apiClient.get(admin ? '/admin/summary' : '/crops')
      .then(response=>{if(live)setData(response.data);})
      .catch(e=>{if(live)setError(extractApiError(e,'Overview unavailable.'));});
    return ()=>{live=false;};
  },[admin,retry]);
  if (error) return <Card style={s.gap}><Text style={s.text}>{error}</Text>
    <Button title="Retry" onPress={()=>setRetry(n=>n+1)}/></Card>;
  if (!data) return <ActivityIndicator color={colors.primary}/>;
  if (admin) return (
    <Card style={s.gap}>
      <Text style={s.title}>Platform overview</Text>
      <View style={s.row}>{['users','fields','crops'].map(k=>
        <View key={k}><Text style={s.number}>{data[k]}</Text><Text style={s.text}>{k}</Text></View>)}</View>
      <Text style={s.title}>Role assignments</Text>
      {Object.entries(data.by_role).map(([key,n])=>
        <View key={key} style={s.row}><Text style={s.text}>{roleNames[key]||key}</Text><Text style={s.title}>{n}</Text></View>)}
      <Button variant="outline" title="Refresh counts" onPress={()=>setRetry(n=>n+1)}/>
    </Card>
  );
  const rows=data.filter(c=>[c.name_en,c.name_ur,c.category].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  return (
    <Card style={s.gap}>
      <Text style={s.title}>Crop catalog</Text>
      <Text style={s.text}>Reference crops only. Seller listings and buyer matching are pending.</Text>
      <TextInput accessibilityLabel="Find a crop" placeholder="Search by crop or category" value={search}
        onChangeText={setSearch} style={s.input} placeholderTextColor={colors.textSecondary}/>
      {!rows.length && <Text style={s.text}>No crops match. Try a different name.</Text>}
      {rows.map(c=><View key={c.id} style={s.line}>
        <Text style={s.title}>{c.name_en}  {c.name_ur}</Text>
        <Text style={s.text}>{c.category} · {c.growing_season}</Text>
      </View>)}
    </Card>
  );
}

export function RoleDashboard({navigation}) {
  const {user}=useAuth();
  const role=currentRole(user);
  return (
    <SafeAreaView style={s.page}>
      <ScreenHeader dark title="AeroGreen" subtitle={roleNames[role]||'Account'} onMenu={()=>navigation.openDrawer()}/>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <View style={s.hero}>
          <Text style={s.tag}>{(roleNames[role]||'Account').toUpperCase()}</Text>
          <Text style={s.name}>{user.full_name}</Text>
          <Text style={s.text}>{[user.profile?.district,user.profile?.province].filter(Boolean).join(', ') || 'AeroGreen'}</Text>
        </View>
        {role==='admin' && <Button title="Review market reports" onPress={()=>navigation.getParent().navigate('SmartMarket')}/>}
        {destinations(role).map(([route,title,detail])=>
          <Pressable key={route} accessibilityRole="button" onPress={()=>navigation.getParent().navigate(route)}>
            <Card style={s.gap}><Text style={s.title}>{title}  →</Text><Text style={s.text}>{detail}</Text></Card>
          </Pressable>)}
        {['agri_buyer','admin'].includes(role) && <Overview role={role}/>}
        {['agronomist','unassigned'].includes(role) && <Text style={s.text}>Account tools only. Contact staff for module access.</Text>}
        <Button title="My profile" variant="outline" onPress={()=>navigation.getParent().navigate(ROUTES.PROFILE)}/>
      </ScrollView>
    </SafeAreaView>
  );
}

export function RoleMenu({navigation}) {
  const {user,logout}=useAuth();
  const role=currentRole(user);
  const menu=roleMenus[role];
  const primary=menu || [[null,'Home'],...destinations(role),[ROUTES.PROFILE,'My profile']];
  const items=[...primary,
    [ROUTES.NOTIFICATIONS,'Notifications'],[ROUTES.SETTINGS,'Settings'],
    [ROUTES.LANGUAGE_SELECTION,'Language'],[ROUTES.HELP_STACK,'Help']];
  return (
    <SafeAreaView style={drawer.safe}>
      <View style={drawer.header}>
        <View style={drawer.avatar}><Text style={drawer.initials}>{getInitials(user.full_name || 'A')}</Text></View>
        <View style={{flex:1,gap:4}}>
          <Text numberOfLines={2} style={drawer.name}>{user.full_name}</Text>
          <Text style={drawer.role}>{roleNames[role]||'Account'}</Text>
        </View>
      </View>
      <ScrollView style={{flex:1}} contentContainerStyle={drawer.body} showsVerticalScrollIndicator={false}>
        {items.map(([route,title])=><Pressable key={title} accessibilityRole="button" style={({pressed})=>[drawer.item,pressed&&drawer.pressed]} onPress={()=>{
          navigation.closeDrawer();
          if(menu?.some(([tab])=>tab===route)) {
            navigation.navigate(ROUTES.MAIN_TABS,{screen:route});
          } else if(route) navigation.getParent().navigate(route);
        }}>
            <View style={drawer.icon}><DrawerIcon title={title}/></View>
            <Text style={drawer.title}>{title}</Text>
            <ChevronRight size={15} color="#729480"/>
          </Pressable>)}
        </ScrollView>
      <View style={drawer.footer}>
        <Button icon={<LogOut size={18} color="#973B33"/>} style={drawer.logout} textStyle={drawer.exit} title="Log out" variant="outline" onPress={()=>feedback.confirm('Log out?','Are you sure you want to log out of AeroGreen?',[
          {text:'Cancel',style:'cancel'},
          {text:'Log out',onPress:()=>logout()},
        ])}/>
      </View>
    </SafeAreaView>
  );
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:colors.background},
  body:{padding:18,paddingBottom:40,gap:15},
  hero:{backgroundColor:colors.softGreen,padding:20,borderRadius:18,gap:6},
  tag:{color:colors.secondary,fontSize:12,letterSpacing:1.5,fontWeight:'700'},
  name:{fontSize:25,fontWeight:'700',color:colors.primary},
  number:{fontSize:23,fontWeight:'700',color:colors.primary},
  row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  gap:{gap:10},title:{fontSize:17,fontWeight:'700',color:colors.primary},
  text:{color:colors.textPrimary,lineHeight:21},
  line:{borderTopWidth:1,borderColor:colors.border,paddingTop:13,minHeight:46,gap:4},
  input:{borderWidth:1,borderColor:colors.border,borderRadius:12,padding:12,color:colors.textPrimary},
});

function DrawerIcon({title}){
  const Icon=({'Dashboard':Home,'Home':Home,'Manage users':Users,'Marketplace':Store,
    'Announcements':Megaphone,'My profile':User,'Settings':Settings,'Notifications':Bell,
    'Language':Globe,'Help':HelpCircle,'Crop Doctor':ScanLine,'Weather':CloudSun,
    'Saved crops':Bookmark,'Mandi coverage':MapPin})[title] || Leaf;
  return <Icon size={18} color={colors.primary}/>;
}
const drawer=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#EDF7EE'},
 header:{backgroundColor:colors.primary,paddingHorizontal:18,paddingVertical:24,flexDirection:'row',alignItems:'center',gap:12},
 avatar:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'#DAF0DB'},
 initials:{color:colors.primary,fontSize:18,fontWeight:'800'},
 name:{color:'white',fontSize:18,fontWeight:'700'},
 role:{color:'#D1EBD6',fontSize:13,fontWeight:'500'},
 body:{padding:14,gap:4},
 item:{minHeight:48,paddingVertical:5,paddingHorizontal:9,flexDirection:'row',alignItems:'center',gap:12,borderRadius:14},
 pressed:{backgroundColor:'#D9EDDB'},
 icon:{width:34,height:34,alignItems:'center',justifyContent:'center',borderRadius:11,backgroundColor:'white'},
 title:{fontSize:15,fontWeight:'600',color:'#173D2D',flex:1},
 footer:{padding:16,borderTopWidth:1,borderColor:'#D3E7D7'},
 logout:{minHeight:46,flexDirection:'row',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#EACDC8',backgroundColor:'#FFF9F7',borderRadius:14,gap:9},
 exit:{fontSize:15,fontWeight:'700',color:'#973B33'}
});
