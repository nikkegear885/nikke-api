// Resource-name candidates are derived from the existing NIKKE Gear Manager catalog.
// Candidates are diagnostic only; no unverified names are applied.
const RESOURCE_NAMES = {"10":["라피"],"11":["네온"],"12":["아니스"],"14":["네온 : 블루 오션"],"15":["아니스 : 스파클링 서머"],"16":["라피 : 레드 후드"],"17":["아니스 : 스타"],"18":["네온 : 비전 아이"],"19":["마리안 : 퀸"],"20":["델타"],"22":["시그널"],"23":["델타 : 닌자 시프"],"30":["폴리"],"32":["미란다"],"33":["키리"],"34":["키리 : 블라인드 루돌프"],"40":["D"],"41":["K"],"43":["D : 킬러 와이프"],"60":["벨로타"],"61":["미카"],"62":["미카 : 스노우 버디"],"63":["벨로타 : 펌킨 위치"],"70":["브리드"],"71":["솔린"],"72":["디젤"],"73":["브리드 : 사일런트 트랙"],"74":["솔린 : 프로스트 티켓"],"75":["디젤 : 윈터 스위츠"],"80":["센티"],"82":["리타"],"90":["엠마"],"91":["베스티"],"92":["은화"],"93":["엠마 : 택티컬 업"],"94":["베스티 : 택티컬 업"],"95":["은화 : 택티컬 업"],"100":["라플라스"],"101":["드레이크"],"102":["맥스웰"],"103":["라플라스 : 얼티밋 히어로"],"104":["드레이크 : 그레이트 빌런"],"105":["맥스웰 : 오디너리 미케닉"],"110":["크로우"],"111":["자칼"],"112":["바이퍼"],"113":["E.H."],"120":["N102"],"121":["앤 : 미라클 페어리"],"130":["메어리"],"131":["페퍼"],"132":["메어리 : 베이 갓데스"],"140":["슈가"],"141":["밀크"],"142":["프림"],"143":["밀크 : 블루밍 바니"],"150":["율리아"],"160":["유니"],"161":["미하라"],"162":["미하라 : 본딩 체인"],"170":["프리바티"],"171":["율하"],"172":["애드미"],"180":["길로틴"],"181":["메이든"],"182":["길로틴 : 윈터 슬레이어"],"183":["메이든 : 아이스 로즈"],"190":["루드밀라"],"191":["앨리스"],"192":["토브"],"193":["네베"],"194":["루드밀라 : 윈터 오너"],"195":["앨리스 : 원더랜드 바니"],"200":["루피"],"201":["얀"],"202":["도라"],"203":["루피 : 윈터 쇼퍼"],"210":["엑시아"],"212":["노벨"],"220":["스노우 화이트"],"221":["라푼젤"],"222":["홍련"],"223":["나유타"],"224":["스노우 화이트 : 이노센트 데이즈"],"225":["홍련 : 흑영"],"226":["라푼젤 : 퓨어 그레이스"],"230":["하란"],"231":["이사벨"],"232":["노아"],"233":["도로시"],"234":["도로시 : 세렌디피티"],"240":["루마니"],"241":["에피넬"],"242":["폴크방"],"260":["모더니아"],"261":["니힐리스타"],"270":["블랑"],"271":["누아르"],"272":["루주"],"280":["로산나"],"281":["목단"],"282":["사쿠라"],"283":["로산나 : 시크 오션"],"284":["사쿠라 : 블룸 인 서머"],"290":["마나"],"291":["에테르"],"300":["솔져 E.G."],"301":["솔져 F.A."],"302":["프로덕트 08"],"303":["프로덕트 12"],"304":["iDoll 플라워"],"305":["iDoll 오션"],"306":["솔져 O.W."],"307":["프로덕트 23"],"308":["iDoll 썬"],"310":["에이드"],"311":["코코아"],"312":["소다"],"313":["프리바티 : 언카인드 메이드"],"314":["소다 : 트윙클링 바니"],"315":["에이드 : 에이전트 바니"],"316":["벨벳"],"321":["마르차나"],"322":["마르차나 : 마린 스터디"],"330":["크라운"],"331":["차임"],"350":["마스트"],"351":["앵커"],"352":["헬름"],"353":["헬름 : 아쿠아마린"],"354":["마스트 : 로망틱 메이드"],"355":["앵커 : 이노센트 메이드"],"361":["킬로"],"380":["네로"],"381":["비스킷"],"382":["레오나"],"390":["츠바이"],"391":["아인"],"392":["라이"],"400":["길티"],"401":["신"],"402":["퀀시"],"403":["퀀시 : 이스케이프 퀸"],"404":["길티 : 마이티 바니"],"405":["신 : 스위프트 바니"],"411":["플로라"],"412":["트리나"],"430":["노이즈"],"431":["볼륨"],"432":["아리아"],"441":["아비스타"],"450":["나가"],"451":["티아"],"470":["레드 후드"],"471":["스노우 화이트 : 헤비암즈"],"472":["홍련 : 신살"],"473":["라푼젤 : 생츄어리"],"500":["일레그"],"501":["트로니"],"502":["일레그 : 붐 앤 쇼크"],"511":["신데렐라"],"513":["리틀 머메이드"],"514":["그레이브"],"515":["신데렐라 : 크리스탈 웨이브"],"520":["브래디"],"521":["크러스트"],"522":["브래디 : 산타 슈톨렌"],"530":["스카이"],"532":["소라"],"550":["베이"],"551":["클레이"],"570":["아크레인저 블랙"],"580":["팬텀"],"581":["아르카나"],"582":["레이블"],"583":["아르카나 : 포츈 메이트"],"590":["모리"],"600":["민트"],"601":["프리카"],"620":["백학"],"800":["마키마"],"801":["파워"],"802":["히메노"],"810":["2B"],"811":["A2"],"812":["파스칼"],"820":["렘"],"821":["에밀리아"],"822":["람"],"830":["아스카"],"831":["레이"],"832":["마리"],"833":["미사토"],"834":["레이 (가칭)"],"835":["아스카 : WILLE"],"836":["사쿠라 스즈하라"],"840":["에이다"],"841":["질"],"842":["클레어"],"850":["이브"],"851":["레이븐"],"852":["릴리"],"860":["치사토"],"861":["타키나"],"862":["쿠루미"],"870":["퀸(마코토)"],"871":["유키코"],"872":["아이기스"]};
export function resourceCandidates(id){return RESOURCE_NAMES[String(id)]||[];}
export function readOptionIds(row){
  const result={};
  for(const slot of ['head','torso','arm','leg']){
    result[slot]=[1,2,3].map(i=>{
      const value=row?.[slot+'_equip_option'+i+'_id'];
      return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;
    });
  }
  return result;
}
export function summarizeOptionIds(rows){
  const ids=new Set();
  let empty=0,missing=0,nonzero=0;
  const samples=[];
  for(const row of rows){
    const vals=Object.values(row.parts).flat();
    let populated=0;
    for(const v of vals){
      if(v===null)missing++;
      else if(v===0)empty++;
      else{ids.add(v);nonzero++;populated++;}
    }
    if(populated&&row.name)samples.push({...row,populated});
  }
  samples.sort((a,b)=>b.populated-a.populated||String(a.name_code).localeCompare(String(b.name_code)));
  return {distinct_positive_option_ids:[...ids].sort((a,b)=>a-b),zero_option_slots:empty,missing_option_slots:missing,positive_option_slots:nonzero,option_samples:samples.slice(0,3)};
}

export function collectEffects(rows,store,conflicts){
  for(const row of rows){
    // The live upstream returns state effect IDs as decimal strings.
    const rawId=row?.id;
    const id=typeof rawId==='string'&&/^[1-9]\d{0,14}$/.test(rawId)?Number(rawId):rawId;
    if(!Number.isSafeInteger(id)||id<=0||!Array.isArray(row.function_details))continue;
    const details=[];
    for(const f of row.function_details){
      const type=f?.function_type,value=f?.function_value;
      if((typeof type==='string'&&/^[A-Za-z0-9_]{1,80}$/.test(type)||Number.isSafeInteger(type))&&typeof value==='number'&&Number.isFinite(value))
        details.push({type,value,...(typeof f.function_value_type==='string'&&/^[A-Za-z0-9_]{1,80}$/.test(f.function_value_type)?{value_type:f.function_value_type}:{}),...(Number.isSafeInteger(f.level)&&f.level>=1&&f.level<=15?{level:f.level}:{})});
    }
    if(!details.length)continue;
    const signature=JSON.stringify(details);
    if(store.has(id)&&JSON.stringify(store.get(id))!==signature)conflicts.add(id);
    else store.set(id,details);
  }
}
export function summarizeEffects(rows,store,conflicts){
  const wanted=new Set(rows.flatMap(r=>Object.values(r.parts).flat()).filter(v=>typeof v==='number'&&v>0));
  const verified=[...wanted].filter(id=>store.has(id)&&!conflicts.has(id)).sort((a,b)=>a-b);
  const groups={};
  for(const id of verified){
    const group=String(Math.floor(id/100));
    if(!groups[group])groups[group]=[];
    groups[group].push({id,functions:store.get(id)});
  }
  return {
    state_effect_ids_resolved:verified.length,
    state_effect_ids_expected:wanted.size,
    state_effect_mapping_complete:wanted.size>0&&verified.length===wanted.size,
    state_effect_mapped_slots:rows.flatMap(r=>Object.values(r.parts).flat()).filter(v=>v>0&&store.has(v)&&!conflicts.has(v)).length,
    state_effect_ids_missing:[...wanted].filter(id=>!store.has(id)).sort((a,b)=>a-b),
    state_effect_ids_conflicting:[...wanted].filter(id=>conflicts.has(id)).sort((a,b)=>a-b),
    state_effect_groups:Object.entries(groups).map(([group,items])=>({group,count:items.length,first:items[0],last:items[items.length-1],function_types:[...new Set(items.flatMap(x=>x.functions.map(f=>f.type)))]}))
  };
}

/* Bounded, owner-only diagnostics. Never include credential-like keys, free text,
   profile data, or unbounded upstream records. No option values are applied. */
export function inspectEffectRows(rows,shape,samples){
  const denied=/token|secret|password|cookie|auth|openid|uid|email|phone|session|user|account|profile|credential|login/i;
  const safeKey=k=>/^[a-zA-Z_][a-zA-Z0-9_]{0,79}$/.test(k)&&!denied.test(k);
  const enumKey=k=>/^(?:type|function_type|effect_type|stat_type|value_type|function_name|stat_name|key|kind|operation|operator)$/i.test(k);
  function walk(v,path,depth,key){
    if(depth>5)return undefined;
    const type=v===null?'null':Array.isArray(v)?'array':typeof v;
    if(shape.size<180)shape.add(path+': '+type);
    if(typeof v==='number'&&Number.isFinite(v))return v;
    if(typeof v==='boolean'||v===null)return v;
    if(typeof v==='string'){
      if(/^[-+]?\d{1,12}(?:\.\d{1,8})?$/.test(v))return v;
      if(enumKey(key)&&/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(v))return v;
      return undefined;
    }
    if(Array.isArray(v))return v.slice(0,3).map(x=>walk(x,path+'[]',depth+1,key)).filter(x=>x!==undefined);
    if(v&&typeof v==='object'){
      const o={};
      for(const [k,x] of Object.entries(v).slice(0,40)){
        if(!safeKey(k))continue;
        const y=walk(x,path+'.'+k,depth+1,k);
        if(y!==undefined)o[k]=y;
      }
      return o;
    }
  }
  for(const row of rows.slice(0,20)){
    const sample=walk(row,'state_effects[]',0,'');
    if(sample!==undefined&&samples.length<5&&!samples.some(x=>JSON.stringify(x)===JSON.stringify(sample)))samples.push(sample);
  }
}

export const EFFECT_DECODER_REVISION = '0.1.8-overload-preview';
export function effectDecoderSelfTest(){const m=new Map(),c=new Set();collectEffects([{id:'7000814',function_details:[{function_type:'StatAtk',function_value:1393,level:14}]}],m,c);const r=summarizeEffects([{parts:{head:[7000814,0,0]}}],m,c);return r.state_effect_ids_expected===1&&r.state_effect_ids_resolved===1&&r.state_effect_mapped_slots===1&&r.state_effect_mapping_complete===true&&m.get(7000814)?.[0]?.value===1393;}

// Only the nine effect types confirmed by the owner's live response are decoded.
// Signed raw values are retained. Integer and Percent are upstream storage types,
// not display units. Both use hundredths of a percentage point for these effects.
const OVERLOAD_TYPES=Object.freeze({
  70005:['IncElementDmg','ele','우월 코드 대미지','Percent',1,954,2916],
  70006:['StatAccuracyCircle','hit','명중률','Percent',-1,477,1463],
  70007:['StatAmmoLoad','ammo','최대 장탄 수','Percent',1,2784,8537],
  70008:['StatAtk','atk','공격력','Percent',1,477,1463],
  70009:['StatChargeDamage','cdmg','차지 대미지','Integer',1,477,1463],
  70010:['StatChargeTime','cspd','차지 속도','Percent',-1,198,609],
  70011:['StatCritical','crit','크리티컬 확률','Integer',1,230,707],
  70012:['StatCriticalDamage','critd','크리티컬 대미지','Integer',1,664,2036],
  70013:['StatDef','def','방어력','Percent',1,477,1463]
});
export function decodeOverloadSlot(id,store,conflicts){
  if(id===0)return {id:0,status:'empty'};
  if(!Number.isSafeInteger(id)||id<=0)return {id:null,status:'missing'};
  const unresolved={id,status:'unresolved'};
  const spec=OVERLOAD_TYPES[Math.floor(id/100)];
  const fs=store.get(id);
  if(!spec||conflicts.has(id)||!Array.isArray(fs)||fs.length!==1)return unresolved;
  const f=fs[0],level=id%100;
  const [type,key,name,unit,sign,min,max]=spec;
  const magnitude=f.value*sign;
  if(f.type!==type||f.value_type!==unit||!Number.isSafeInteger(f.value)||level<1||level>15||f.level!==level||magnitude<min||magnitude>max)return unresolved;
  if((level===1&&magnitude!==min)||(level===15&&magnitude!==max))return unresolved;
  return {id,status:'decoded',key,name,tier:level,percent:magnitude/100,raw_value:f.value,raw_type:type,raw_value_type:unit};
}
export function buildOverloadPreview(rows,store,conflicts){
  const decodedByCode=new Map();
  const totals={decoded:0,empty:0,missing:0,unresolved:0};
  const badIds=new Set();
  const samples=[];
  for(const row of rows){
    const parts={};
    for(const [slot,ids] of Object.entries(row.parts)){
      parts[slot]=ids.map((id,i)=>{
        const result={line:i+1,...decodeOverloadSlot(id,store,conflicts)};
        totals[result.status]++;
        if(result.status==='unresolved')badIds.add(id);
        return result;
      });
    }
    decodedByCode.set(String(row.name_code),parts);
    if(row.name&&Object.values(parts).flat().filter(x=>x.status==='decoded').length===12&&samples.length<3)
      samples.push({name:row.name,name_code:row.name_code,parts});
  }
  return {decodedByCode,diagnostics:{
    overload_decoded_slots:totals.decoded,
    overload_empty_slots:totals.empty,
    overload_missing_slots:totals.missing,
    overload_unresolved_slots:totals.unresolved,
    overload_unresolved_ids:[...badIds].sort((a,b)=>a-b),
    overload_conversion_complete:rows.length>0&&totals.missing===0&&totals.unresolved===0,
    overload_preview_samples:samples
  }};
}
