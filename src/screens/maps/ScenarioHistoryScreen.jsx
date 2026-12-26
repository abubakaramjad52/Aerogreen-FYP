import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {Button} from '../../components/common/Button';
import {Card} from '../../components/common/Card';
import {ROUTES} from '../../constants/routes';
import {scenarioService} from '../../services/scenarioService';
import {extractApiError} from '../../utils/formatters';
import {Page,describe,s} from './scenarioUI';

export default function ScenarioHistoryScreen({navigation}){
  const [offset,setOffset]=useState(0);
  const [page,setPage]=useState(null);
  const [retry,setRetry]=useState(0);
  const [error,setError]=useState('');
  const [opening,setOpening]=useState(null);
  useEffect(()=>{
    let active=true;
    setPage(null); setError('');
    scenarioService.history(offset).then(p=>{if(active)setPage(p);})
      .catch(e=>{if(active)setError(extractApiError(e,'Could not load saved plans.'));});
    return ()=>{active=false;};
  },[offset,retry]);
  async function open(id){
    setOpening(id); setError('');
    try{
      const saved=await scenarioService.get(id);
      if(navigation.isFocused()) navigation.push(ROUTES.SCENARIO_COMPARISON,{saved});
    }catch(e){setError(extractApiError(e,'Could not open this plan.'));}
    finally{setOpening(null);}
  }
  return (
    <Page title="Saved scenarios" subtitle="Your comparisons across all fields" navigation={navigation}>
      {!page && !error && <ActivityIndicator/>}
      {!!error && <><Text style={s.warn}>{error}</Text><Button title="Refresh" onPress={()=>setRetry(x=>x+1)}/></>}
      {page?.items.length===0 && <Card><Text style={s.text}>No saved plans here. Open a crop analysis, try a change and tap Save scenario.</Text></Card>}
      {page?.items.map(item=><Pressable key={item.id} disabled={!!opening} accessibilityRole="button" onPress={()=>open(item.id)}>
        <Card style={s.gap}>
          <Text style={s.sub}>{new Date(item.created_at).toLocaleString()} · {item.analysis_id.slice(0,8)}</Text>
          <Text style={s.title}>{item.top ? 'First ranked · '+item.top : 'No scored crops'}</Text>
          <Text style={s.text}>{describe(item.proposed)}</Text>
          {item.demo && <Text style={s.warn}>Includes demonstration data</Text>}
          {opening===item.id ? <ActivityIndicator/> : <Text style={s.good}>Open comparison →</Text>}
        </Card>
      </Pressable>)}
      <View style={s.gap}>
        {offset>0 && <Button variant="outline" title="Newer" onPress={()=>setOffset(offset-20)}/>}
        {page?.more && <Button variant="outline" title="Older" onPress={()=>setOffset(offset+20)}/>}
      </View>
    </Page>
  );
}
