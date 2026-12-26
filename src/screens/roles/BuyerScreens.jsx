import {feedback} from '../../utils/feedback';
import {Latest} from '../market/MarketScreen';
import React, {createContext, useContext, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, ScrollView, Text, TextInput, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Bookmark, ChevronDown, ChevronUp, Search, Store, X} from 'lucide-react-native';
import {AppImages} from '../../AppImages';
import {buyer} from '../../constants/roleTabs';
import {fieldService} from '../../services/fieldService';
import {Hero, Page, Section, Shortcut, Tap, marine, s} from './DashboardUI';

const Data=createContext(null);

// Share one catalog and one account-specific shortlist across all buyer tabs.
export function CatalogProvider({userId,children}) {
  const key='aerogreen:buyer:saved:'+userId;
  const [rows,setRows]=useState(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const [ids,setIds]=useState(null);
  const [storageFailed,setStorageFailed]=useState(false);
  const locked=useRef(false);

  useEffect(()=>{
    let active=true;
    setFailed(false);
    fieldService.listCrops().then(data=>{
      if(!Array.isArray(data)) throw new Error('Invalid catalog');
      if(active) setRows(data);
    }).catch(()=>{if(active) setFailed(true);});
    return ()=>{active=false;};
  },[attempt]);

  useEffect(()=>{
    let active=true;
    setStorageFailed(false);
    AsyncStorage.getItem(key).then(value=>{
      const saved=JSON.parse(value ?? '[]');
      if(!Array.isArray(saved)) throw new Error('Invalid shortlist');
      if(active) setIds(saved);
    }).catch(()=>{if(active) setStorageFailed(true);});
    return ()=>{active=false;};
  },[key,attempt]);

  async function toggle(id) {
    if(!ids || locked.current || storageFailed) return;
    const next=ids.includes(id) ? ids.filter(item=>item!==id) : [...ids,id];
    locked.current=true;
    try {
      await AsyncStorage.setItem(key,JSON.stringify(next));
      setIds(next);
      feedback.success(next.includes(id) ? 'Crop saved' : 'Crop removed from saved');
    } catch {
      feedback.error('Could not save changes','Check your device storage and try again.');
    } finally {
      locked.current=false;
    }
  }

  const saved=rows?.filter(c=>ids?.includes(c.id)) || [];
  return (
    <Data.Provider value={{rows,ids,saved,toggle,failed,storageFailed,reload:()=>retry(n=>n+1)}}>
      {children}
    </Data.Provider>
  );
}

function CropCard({crop}) {
  const {ids,toggle,storageFailed}=useContext(Data);
  const [open,setOpen]=useState(false);
  const selected=!!ids?.includes(crop.id);
  const Chevron=open ? ChevronUp : ChevronDown;
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Tap style={[s.fill,s.row]} accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)}>
          <View style={[s.fill,{gap:4}]}>
            <Text style={s.title}>{crop.name_en}  {crop.name_ur}</Text>
            <Text style={s.detail}>{crop.category} · {crop.growing_season}</Text>
          </View>
          <Chevron size={18} color={marine.ink}/>
        </Tap>
        <Tap accessibilityLabel={(selected?'Unsave ':'Save ')+crop.name_en}
          accessibilityState={{selected}} disabled={!ids || storageFailed}
          style={[s.circle,{backgroundColor:selected?marine.accent:marine.bg}]} onPress={()=>toggle(crop.id)}>
          <Bookmark color={marine.ink} fill={selected?marine.ink:'none'} size={20}/>
        </Tap>
      </View>
      {open && <View style={{borderTopWidth:1,borderColor:marine.tint,paddingTop:10,gap:6}}>
        <Text style={s.detail}>{crop.description || 'Crop code · '+crop.code}</Text>
        {crop.requirement && <>
          <Text style={s.detail}>Region · {crop.requirement.regional_applicability}</Text>
          <Text style={s.detail}>Water needs · {crop.requirement.water_requirement}</Text>
        </>}
      </View>}
    </View>
  );
}

function Results({items,empty,needsSaved=false}) {
  const {rows,ids,failed,storageFailed,reload}=useContext(Data);
  if(failed || storageFailed) return (
    <Tap style={s.card} onPress={reload}>
      <Text style={s.detail}>{failed?'Could not load the crop catalog.':'Could not read saved crops on this device.'}</Text>
      <Text style={s.title}>Try again</Text>
    </Tap>
  );
  if(!rows || (needsSaved && !ids)) return <ActivityIndicator color={marine.ink}/>;
  if(!items?.length) return <View style={s.card}><Text style={s.detail}>{rows.length?empty:'No catalog crops available yet.'}</Text></View>;
  return items.map(crop=><CropCard key={crop.id} crop={crop}/>);
}

export function BuyerHome({navigation}) {
  const {rows,saved,ids,storageFailed}=useContext(Data);
  const explore=()=>navigation.navigate(buyer.catalog);
  return (
    <Page navigation={navigation} theme={marine} label="AGRI BUYER">
      <Hero image={AppImages.banners.mandiRates} theme={marine}
        tag="SMART MARKET"
        title={'Fresh offers\nfrom farmers'} action="Browse offers" onPress={()=>navigation.navigate('SmartMarket')}/>
      <Section theme={marine} title="Latest offers" action="View all" onPress={()=>navigation.navigate('SmartMarket')}/>
      <Latest navigation={navigation}/>
      <Tap style={s.card} onPress={()=>navigation.navigate('SmartMarket',{saved:true})}>
        <Text style={s.title}>Saved market offers  →</Text>
      </Tap>
      <View style={[s.row,{alignItems:'stretch'}]}>
        <Shortcut theme={marine} icon={Bookmark} title="Saved crops"
          detail={rows && ids && !storageFailed ? saved.length+' on this device' : 'My shortlist'}
          onPress={()=>navigation.navigate(buyer.saved)}/>
        <Shortcut theme={marine} icon={Store} title="Markets" detail="Planned coverage"
          onPress={()=>navigation.navigate(buyer.markets)}/>
      </View>
      <Section theme={marine} title="Crop catalog" action="View all" onPress={explore}/>
      <Results items={rows?.slice(0,3)}/>
    </Page>
  );
}

export function Catalog({navigation}) {
  const {rows}=useContext(Data);
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('All');
  const categories=['All',...new Set(rows?.map(c=>c.category))];
  const q=search.trim().toLowerCase();
  const matches=rows?.filter(c=>(filter==='All'||c.category===filter) &&
    [c.name_en,c.name_ur,c.category,c.growing_season].join(' ').toLowerCase().includes(q));
  return (
    <Page navigation={navigation} theme={marine} label="AGRI BUYER" title="Explore crops">
      <View style={[s.row,s.card,{paddingVertical:3}]}>
        <Search size={19} color={marine.ink}/>
        <TextInput style={[s.fill,{minHeight:46,color:marine.ink}]} placeholder="Crop, category or season"
          placeholderTextColor="#617180" accessibilityLabel="Search crops" value={search} onChangeText={setSearch}/>
        {!!search && <Tap accessibilityLabel="Clear search" style={s.circle} onPress={()=>setSearch('')}>
          <X size={19} color={marine.ink}/>
        </Tap>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
        {categories.map(item=>{
          const active=filter===item;
          return <Tap key={item} accessibilityState={{selected:active}} onPress={()=>setFilter(item)}
            style={{paddingHorizontal:16,borderRadius:22,minHeight:44,justifyContent:'center',backgroundColor:active?marine.ink:'#FFF'}}>
            <Text style={{fontWeight:'600',color:active?'#FFF':marine.ink}}>{item}</Text>
          </Tap>;
        })}
      </ScrollView>
      <Text style={s.detail}>Tap a crop for details or bookmark it for later. These are reference crops, not seller listings.</Text>
      <Results items={matches} empty="No matches. Choose All or try another search."/>
    </Page>
  );
}

export function Saved({navigation}) {
  const {saved}=useContext(Data);
  return (
    <Page navigation={navigation} theme={marine} label="AGRI BUYER" title="Saved crops">
      <Tap style={s.card} onPress={()=>navigation.navigate('SmartMarket',{saved:true})}>
        <Text style={s.title}>Saved market offers  →</Text>
      </Tap>
      <Section theme={marine} title="My shortlist" action="Explore crops" onPress={()=>navigation.navigate(buyer.catalog)}/>
      <Text style={s.detail}>Saved for your account on this device. Tap a filled bookmark to remove a crop.</Text>
      <Results items={saved} needsSaved empty="Your shortlist is empty. Open Explore and tap a crop’s bookmark to save it."/>
    </Page>
  );
}
