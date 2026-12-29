// AeroGreen Hybrid5E 01
import {HybridResult} from './Hybrid5E';
// AeroGreen Doctor4 integration
// AeroGreen B0 opt-in v1
import React from 'react';
import {Text,View,Pressable} from 'react-native';
import {Leaf,Camera,ChevronRight,Info} from 'lucide-react-native';
import {colors as c} from '../../../theme';
import {Card} from '../../../components/common/Card';
import {ROUTES} from '../../../constants/routes';

export function explain(r){
 const crop=r.plant_type;
 if(!crop)return ['Choose a crop first','No crop was selected, so this photo was not analysed. Choose Tomato or Potato only if that is the plant in your photo.'];
 if(!['Tomato','Potato'].includes(crop)||r.affected_part!=='Leaf')return ['Unsupported photo','This check only supports leaves from tomato or potato plants. The model did not run.'];
 if(r.confidence_score==null)return ['Try a clearer photo','The photo did not pass the contrast check. Take a new photo of the entire leaf in even daylight.'];
 if(r.condition_code==='unknown_condition')return ['No clear match','The model ran, but no class reached the 60% threshold. Retake the photo. If symptoms persist, ask a crop specialist.'];
 return [r.condition_name,r.condition_code==='healthy'?'This photo resembles the healthy examples. Other issues may still be present.':'This is a possible match. Confirm it with a crop specialist before treatment.'];
}
import {TestResult} from './AGPhase3Panel';
import {CarePanel} from '../../../components/doctor4/Care';
export default function LeafReport(props){
 if(props.report?.model_version?.startsWith('hybrid-5e-'))return <HybridResult {...props}/>;
 return <><BaseLeafReport {...props}/><CarePanel key={props.report.id} {...props}/></>
}
function BaseLeafReport({report:r,navigation,asset}){
 const retry=()=>asset?navigation.replace(ROUTES.CROP_DOCTOR_PREVIEW,{imageAsset:asset}):navigation.navigate(ROUTES.CROP_DOCTOR_HOME);
 if (r.model_version?.startsWith('candidate_01_')) {
   return <Card style={{marginBottom:16}}>
     <Text style={{color:c.primary,fontWeight:'700'}}>Experimental · {r.plant_type} leaf selected</Text>
     <Text style={{fontSize:21,fontWeight:'800',color:'#103C2B',marginVertical:10}}>{r.condition_name}</Text>
     {r.recommended_next_steps.map(warning => (
       <Text key={warning} style={{color:'#814708',lineHeight:21,marginBottom:6}}>{warning}</Text>
     ))}
     <View style={{backgroundColor:c.softGreen,borderRadius:14,padding:14}}>
       <Text style={{color:c.primary,fontWeight:'700'}}>Top 3 · uncalibrated scores</Text>
       {r.alternative_conditions.map((item,index) => (
         <Text key={item.label} style={{color:'#355642',marginTop:9,lineHeight:21}}>
           {index+1}. {item.crop} · {item.name} · {item.score_percent.toFixed(2)}%
         </Text>
       ))}
     </View>
     <Text style={{color:'#355642',marginVertical:12,lineHeight:21}}>
       {r.disclaimer} Your crop selection does not change the ranking.
     </Text>
     <Text style={{color:c.primary}}>{r.analysis_method} · {r.model_version}</Text>
     <Pressable accessibilityRole="button" onPress={retry}
       style={{backgroundColor:c.primary,borderRadius:14,padding:15,marginTop:14}}>
       <Text style={{color:'white',fontWeight:'700'}}>
         {asset ? 'Review photo or correct crop' : 'Start a new scan'}
       </Text>
     </Pressable>
     {asset && <Text style={{color:'#53695E',marginTop:8}}>Select the candidate again to retest. Your original report stays unchanged.</Text>}
   </Card>;
 }
 if(r.model_version?.startsWith('b0-test-'))return <TestResult report={r} navigation={navigation} asset={asset}/>;
 const [title,body]=explain(r);
 const scored=r.confidence_score!=null;
 const unclear=!scored||r.condition_code==='unknown_condition';
 const Icon=unclear?Info:Leaf;

 return <Card style={{marginBottom:16}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
    <Icon size={21} color={c.primary}/>
    <Text style={{flex:1,color:c.primary,fontSize:13,fontWeight:'700'}}>{[r.plant_type||'Crop missing',r.affected_part||'Part missing',scored?'Model ran':'Not analysed'].join('  ·  ')}</Text>
   </View>
   <Text style={{fontSize:22,fontWeight:'800',color:'#103C2B',marginTop:12}}>{title}</Text>
   <Text style={{color:'#3C584A',fontSize:15,lineHeight:22,marginTop:6}}>{body}</Text>
   {scored&&<View style={{backgroundColor:c.softGreen,padding:13,borderRadius:14,marginTop:14}}>
    <Text style={{fontWeight:'700',color:c.primary}}>Top model score · {Number(r.confidence_score).toFixed(2)}%</Text>
    <Text style={{color:'#355642',marginTop:4}}>This score measures a match to training examples. It does not tell you how accurate the model is.</Text>
   </View>}
   {unclear&&<Pressable accessibilityRole="button" onPress={retry} style={{backgroundColor:c.primary,borderRadius:14,minHeight:48,marginTop:15,padding:12,flexDirection:'row',alignItems:'center',gap:10}}>
    <Camera size={18} color="white"/><Text style={{flex:1,fontWeight:'700',color:'white'}}>{asset?'Review photo & crop':'Start a new scan'}</Text><ChevronRight size={17} color="white"/>
   </Pressable>}
   <Text style={{fontSize:13,color:'#53695E',marginTop:16,lineHeight:19}}>Pilot checks healthy appearance, early blight and late blight only. It cannot confirm the species or rule out other problems.</Text>
 </Card>
}
