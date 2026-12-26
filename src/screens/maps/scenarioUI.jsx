import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../theme';
import { ScreenHeader } from '../../components/common/ScreenHeader';

export const describe = p => [p.month,p.season,p.water+' water',p.hours+' h sun',p.soil,'pH '+(p.ph ?? 'auto')].join(' · ');
export const delta = n => n == null ? 'N/A' : (n > 0 ? '+' : '') + n.toFixed(1) + ' pts';
export const tone = n => n == null || n === 0 ? s.sub : n > 0 ? s.good : s.bad;
export function Page({ title, subtitle, navigation, children }) {
  return (
    <SafeAreaView edges={['top','left','right']} style={s.page}>
      <ScreenHeader dark title={title} subtitle={subtitle} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.body}>{children}</ScrollView>
    </SafeAreaView>
  );
}
export function Picks({ label, values, val, change }) {
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <View style={s.wrap}>
        {values.map(v => (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{checked:val===v}}
            onPress={()=>change(v)} style={[s.chip,val===v && s.on]}>
            <Text style={val===v ? s.white : s.text}>{v}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export const s = StyleSheet.create({
  page:{flex:1,backgroundColor:colors.background},
  body:{padding:16,gap:14,paddingBottom:42},
  hero:{backgroundColor:colors.primary,borderRadius:18,padding:18,gap:8},
  white:{color:colors.white,fontWeight:'600',lineHeight:21},
  big:{color:colors.white,fontSize:24,fontWeight:'700'},
  eyebrow:{color:colors.softGreen,fontSize:12,letterSpacing:1.5,fontWeight:'700'},
  label:{fontSize:15,color:colors.primary,fontWeight:'700',marginBottom:8},
  title:{fontSize:18,color:colors.primary,fontWeight:'700',flexShrink:1},
  sub:{color:'#53695C',fontSize:13,lineHeight:20},
  text:{color:colors.textPrimary,lineHeight:21},
  good:{color:'#166640',fontWeight:'700'},
  bad:{color:'#994024',fontWeight:'600'},
  warn:{backgroundColor:colors.warningBg,padding:12,color:'#734512',borderRadius:12,lineHeight:20},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  grow:{flex:1},
  gap:{gap:12},
  wrap:{flexDirection:'row',flexWrap:'wrap',gap:7},
  chip:{borderRadius:12,borderWidth:1,borderColor:colors.border,minWidth:48,minHeight:44,alignItems:'center',justifyContent:'center',paddingHorizontal:10},
  on:{backgroundColor:colors.primary,borderColor:colors.primary},
  slider:{height:44,justifyContent:'center',marginHorizontal:12},
  rail:{height:6,backgroundColor:colors.border,borderRadius:4},
  fill:{backgroundColor:colors.secondary,height:6,borderRadius:4},
  thumb:{position:'absolute',top:10,width:24,height:24,borderRadius:12,marginLeft:-12,backgroundColor:colors.primary,borderColor:colors.softGreen,borderWidth:3},
  divider:{borderTopWidth:1,borderColor:colors.border,paddingTop:10,gap:6},
});
