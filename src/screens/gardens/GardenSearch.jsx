import React, {useEffect, useState, useRef} from 'react';
import {View, Text, TextInput, KeyboardAvoidingView, Modal, Platform, ScrollView, ActivityIndicator} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Search, X, Sprout, ChevronRight} from 'lucide-react-native';
import {colors as c} from '../../theme';
import {gardenService} from '../../services/gardenService';
import {Tap, Btn, s} from './GardenUI';

export default function GardenSearch({initial, close, submit, open}) {
  const [text,type]=useState(initial);
  const [result,show]=useState(null);
  const [error,fail]=useState(false);
  const input=useRef(null);
  const q=text.trim();
  useEffect(()=>{
    let active=true;
    show(null);
    fail(false);
    if(!q) return;
    const timer=setTimeout(()=>{
      gardenService.list(q,0).then(data=>{if(active)show({q,data})})
        .catch(()=>{if(active) fail(true)});
    },300);
    return ()=>{active=false;clearTimeout(timer)};
  },[q]);
  const rows=result?.q===q?result.data.items:null;
  return <Modal visible transparent animationType="slide" onRequestClose={close} onShow={()=>input.current?.focus()}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'flex-end',backgroundColor:'#0A281D55'}}>
      <Tap style={{flex:1}} accessibilityLabel="Dismiss search" onPress={close}/>
      <SafeAreaView edges={['bottom','left','right']} style={{backgroundColor:c.white,padding:18,borderTopLeftRadius:26,borderTopRightRadius:26,gap:12,maxHeight:'90%'}}>
        <View style={s.row}>
          <Text style={[s.heading,{flex:1}]}>Find a garden</Text>
          <Tap accessibilityLabel="Close search" style={s.icon} onPress={close}><X size={21} color={c.primary}/></Tap>
        </View>
        <View style={[s.row,{backgroundColor:c.softGreen,borderRadius:14,paddingHorizontal:13}]}>
          <Search size={19} color={c.primary}/>
          <TextInput ref={input} style={{flex:1,minHeight:48,color:c.textPrimary,fontSize:16}} placeholderTextColor="#476653" maxLength={80}
            accessibilityLabel="Search by name" placeholder="Search by name" value={text} onChangeText={type} returnKeyType="search" onSubmitEditing={()=>submit(q)}/>
          {!!text&&<Tap accessibilityLabel="Clear text" style={s.icon} onPress={()=>type('')}><X color={c.primary} size={16}/></Tap>}
        </View>
        {!!q && (error?<Text style={s.body}>Could not load suggestions. Tap Search to retry.</Text>:!rows?<ActivityIndicator color={c.primary}/>:!rows.length?<Text style={s.body}>No matching gardens.</Text>:
          <ScrollView style={{maxHeight:220,flexShrink:1}} keyboardShouldPersistTaps="handled">
            {rows.map(row=><Tap key={row.id} style={[s.row,{paddingVertical:12}]} onPress={()=>open(row.id)}>
              <Sprout color={c.secondary} size={18}/><View style={{flex:1}}><Text style={s.label}>{row.name}</Text><Text style={s.body}>{row.location}</Text></View>
              <ChevronRight color={c.secondary} size={18}/>
            </Tap>)}
          </ScrollView>)}
        <Btn label={q?'Search':'Show all gardens'} onPress={()=>submit(q)}/>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}
