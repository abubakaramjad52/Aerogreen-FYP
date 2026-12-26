import {feedback} from '../../utils/feedback';
import React,{useRef,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Button} from '../../components/common/Button';
import {Card} from '../../components/common/Card';
import {ROUTES} from '../../constants/routes';
import {scenarioService} from '../../services/scenarioService';
import {extractApiError} from '../../utils/formatters';
import {Page,describe,delta,tone,s} from './scenarioUI';

function CropRow({row:r}) {
  const [open,setOpen]=useState(false);
  return (
    <Card style={s.gap}>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)} style={s.gap}>
        <View style={s.row}>
          <Text style={s.title}>{r.name}</Text>
          <Text style={tone(r.delta)}>{delta(r.delta)}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.text}>{r.before ?? '—'} → {r.after ?? '—'} / 100</Text>
          <Text style={s.sub}>Rank {r.old_rank ?? '—'} → {r.rank ?? '—'}</Text>
        </View>
        <Text style={s.text}>{r.old_category===r.category ? r.category : r.old_category+' → '+r.category}</Text>
        <Text style={s.good}>{open?'Hide reasons  −':'Why this score?  +'}</Text>
      </Pressable>
      {open && <View style={s.divider}>
        <Text style={s.text}>{r.reasoning}</Text>
        {r.supporting.map((v,i)=><Text key={'s'+i} style={s.good}>+ {v}</Text>)}
        {r.limiting.map((v,i)=><Text key={'l'+i} style={s.bad}>− {v}</Text>)}
        {r.missing.map((v,i)=><Text key={'m'+i} style={s.sub}>{v}</Text>)}
      </View>}
    </Card>
  );
}

export default function ScenarioComparisonScreen({navigation,route}) {
  const [saved,setSaved]=useState(route.params.saved || null);
  const report=saved?.report || route.params.report;
  const [busy,setBusy]=useState(false);
  const pending=useRef(false);
  const [error,setError]=useState('');
  async function save(){
    if(pending.current || saved) return;
    pending.current=true; setBusy(true);setError('');
    try {const result=await scenarioService.save(report.analysis_id,report.proposed);
      setSaved(result);
      feedback.success(result.existing?'Scenario already saved':'Scenario saved');}
    catch(e){setError(extractApiError(e,'Save failed. Please retry.'));}
    finally{pending.current=false;setBusy(false);}
  }
  const improved=report.rows.filter(x=>x.delta>0).length;
  const lower=report.rows.filter(x=>x.delta<0).length;
  return (
    <Page title="Crop comparison" subtitle={'Analysis '+report.analysis_id.slice(0,8)} navigation={navigation}>
      <View style={s.hero}>
        <Text style={s.eyebrow}>ORIGINAL → SCENARIO</Text>
        <Text style={s.big}>{improved} higher · {lower} lower</Text>
        <Text style={s.white}>{describe(report.baseline)}</Text>
        <Text style={s.white}>→ {describe(report.proposed)}</Text>
      </View>
      {report.demo && <Text style={s.warn}>Includes demonstration data.</Text>}
      {report.status==='partial' && <Text style={s.warn}>Some environmental readings were unavailable.</Text>}
      {report.baseline_updated && <Text style={s.warn}>The recalculated baseline differs from the historical scores. Both plans use the same rules for this comparison.</Text>}
      <Text style={s.sub}>Field snapshot · {new Date(report.observed_at).toLocaleString()}. Ranked by suitability category, then score. Differences are score points, not predicted yield. N/A means at least one score is unavailable.</Text>
      {saved ? <>
        <Text style={s.good}>{saved.existing?'Already saved · showing earlier snapshot':'Saved scenario'} · {new Date(saved.created_at).toLocaleString()}</Text>
        {!route.params.saved && <Button title="Open saved scenarios" onPress={()=>navigation.push(ROUTES.SCENARIO_HISTORY)}/>}
      </> : <Button title="Save scenario" loading={busy} onPress={save}/>}
      {!!error && <Text style={s.warn}>{error}</Text>}
      {report.rows.map(row=><CropRow key={row.crop_id} row={row}/>)}
    </Page>
  );
}
