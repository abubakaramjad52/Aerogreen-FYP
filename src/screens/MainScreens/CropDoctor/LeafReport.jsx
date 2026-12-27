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
export default function LeafReport({report:r,navigation,asset}){
 const [title,body]=explain(r);
 const scored=r.confidence_score!=null;
 const unclear=!scored||r.condition_code==='unknown_condition';
 const Icon=unclear?Info:Leaf;
 const retry=()=>asset?navigation.replace(ROUTES.CROP_DOCTOR_PREVIEW,{imageAsset:asset}):navigation.navigate(ROUTES.CROP_DOCTOR_HOME);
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
   {!unclear&&[...(r.recommended_next_steps||[]),...(r.preventive_guidance||[])].map((v,i)=><Text key={i} style={{color:'#375748',marginTop:9,lineHeight:20}}>• {v}</Text>)}
   <Text style={{fontSize:13,color:'#53695E',marginTop:16,lineHeight:19}}>Pilot checks healthy appearance, early blight and late blight only. It cannot confirm the species or rule out other problems.</Text>
 </Card>
}
