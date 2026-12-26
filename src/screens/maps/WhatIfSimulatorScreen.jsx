import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator, Pressable, Text, View} from 'react-native';
import {Button} from '../../components/common/Button';
import {Card} from '../../components/common/Card';
import {ROUTES} from '../../constants/routes';
import {scenarioService} from '../../services/scenarioService';
import {extractApiError} from '../../utils/formatters';
import {Page,Picks,describe,delta,tone,s} from './scenarioUI';

const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function Slider({label,value,max,step,change}) {
  const width = useRef(0);
  const set = n => change(Math.min(max,Math.max(0,Math.round(n/step)*step)).toFixed(1)*1);
  const move = e => { if(width.current) set(max*e.nativeEvent.locationX/width.current); };
  const percent = (100*value/max)+'%';
  return (
    <View>
      <View style={s.row}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.title}>{value}</Text>
      </View>
      <View style={s.row}>
        <Pressable accessibilityLabel={'Decrease '+label} style={s.chip} onPress={()=>set(value-step)}><Text style={s.title}>−</Text></Pressable>
        <View style={[s.slider,s.grow]} accessible accessibilityRole="adjustable" accessibilityLabel={label}
          accessibilityValue={{min:0,max,now:value}} accessibilityActions={[{name:'increment'},{name:'decrement'}]}
          onAccessibilityAction={e=>set(value+(e.nativeEvent.actionName==='increment'?step:-step))}
          onLayout={e=>{width.current=e.nativeEvent.layout.width;}}
          onStartShouldSetResponder={()=>true} onResponderGrant={move} onResponderMove={move}
          onResponderTerminationRequest={()=>false}>
          <View pointerEvents="none" style={s.rail}><View style={[s.fill,{width:percent}]}/></View>
          <View pointerEvents="none" style={[s.thumb,{left:percent}]}/>
        </View>
        <Pressable accessibilityLabel={'Increase '+label} style={s.chip} onPress={()=>set(value+step)}><Text style={s.title}>+</Text></Pressable>
      </View>
    </View>
  );
}
export default function WhatIfSimulatorScreen({navigation,route}) {
  const {analysisId,baseline,demo} = route.params;
  const [plan,setPlan] = useState(baseline);
  const [result,setResult] = useState(null);
  const [error,setError] = useState('');
  const [retry,setRetry] = useState(0);
  const update = k => v => setPlan(p=>({...p,[k]:v}));
  const changed = Object.keys(baseline).some(k=>baseline[k]!==plan[k]);
  const report = result?.plan===plan ? result.data : null;
  useEffect(()=>{
    setError('');
    if(!changed) {setResult(null);return;}
    const controller = new AbortController();
    const timer = setTimeout(async()=>{
      try {
        const data = await scenarioService.preview(analysisId,plan,controller.signal);
        if(!controller.signal.aborted) setResult({plan,data});
      } catch(e) {
        if(!controller.signal.aborted) setError(extractApiError(e,'Preview unavailable.'));
      }
    },400);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[analysisId,changed,plan,retry]);
  return (
    <Page title="What if?" subtitle="Crop suitability simulator" navigation={navigation}>
      <View style={s.hero}>
        <Text style={s.eyebrow}>ORIGINAL PLAN</Text>
        <Text style={s.white}>{describe(baseline)}</Text>
      </View>
      {demo && <Text style={s.warn}>This plot includes demonstration data.</Text>}
      <Card style={s.gap}>
        <Text style={s.title}>Try a different plan</Text>
        <Picks label="Planting month" values={months} val={plan.month} change={update('month')}/>
        <Picks label="Season" values={['Rabi','Kharif','Other']} val={plan.season} change={update('season')}/>
        <Picks label="Water available" values={['Low','Medium','High']} val={plan.water} change={update('water')}/>
        <Slider label="Sunlight · hours/day" max={24} step={0.5} value={plan.hours} change={update('hours')}/>
        {plan.ph==null ? <Button variant="outline" title="Try a manual pH · start at 7" onPress={()=>update('ph')(7)}/> :
          <View>
            <Slider label="Soil pH" value={plan.ph} max={14} step={0.1} change={update('ph')}/>
            <Button variant="ghost" title="Use available soil estimate" onPress={()=>update('ph')(null)}/>
          </View>}
        <Text style={s.sub}>The boundary, soil texture and weather snapshot stay fixed. Month changes calendar fit, not the forecast. Sunlight applies to tomato and okra only.</Text>
      </Card>
      <Card style={s.gap}>
        <Text style={s.title}>Live preview</Text>
        {!changed ? <Text style={s.sub}>Change one input to see the top three crops.</Text> :
          error ? <><Text style={s.bad}>{error}</Text><Button title="Retry" onPress={()=>setRetry(v=>v+1)}/></> :
          !report ? <ActivityIndicator/> :
          report.rows.slice(0,3).map(r=><View key={r.crop_id} style={s.row}>
            <Text style={[s.text,s.grow]}>{r.name}</Text>
            <Text style={s.text}>{r.after ?? '—'}</Text>
            <Text style={tone(r.delta)}>{delta(r.delta)}</Text>
          </View>)}
        {report && !report.rows.length && <Text style={s.sub}>No reference crops available.</Text>}
        <Button title="Compare all crops" disabled={!changed || !report?.rows.length}
          onPress={()=>navigation.push(ROUTES.SCENARIO_COMPARISON,{report})}/>
        <Button variant="ghost" title="Reset to original" onPress={()=>setPlan(baseline)}/>
      </Card>
      <Button variant="outline" title="Saved scenarios" onPress={()=>navigation.push(ROUTES.SCENARIO_HISTORY)}/>
    </Page>
  );
}
