// Public beta: anonymous reads by default. A time-bounded, owner-approved single-profile pilot may use the existing server session.
import {anonymousPublicPreview} from './legacy-core-v025.mjs';
const ORIGIN='https://nikkegear885.github.io';
const AREAS=new Set([81,82,83,84,85]);
const PARTS=['머리','몸통','장갑','다리'];
const DIAGNOSTICS=['effect_decoder_revision','roster_unique_code_count','detail_unique_code_count','unknown_roster_codes','missing_detail_codes','unexpected_detail_codes','duplicate_detail_codes','overload_decoded_slots','overload_empty_slots','overload_missing_slots','overload_unresolved_slots','overload_unresolved_ids','overload_conversion_complete','state_effect_ids_missing','state_effect_ids_conflicting'];
function reply(body,status=200,cors=true){
 return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin',...(cors?{'Access-Control-Allow-Origin':ORIGIN}:{})}});
}
export function normalizePublicURL(value){
 if(typeof value!=='string'||value.length>512)return null;
 try{
  const u=new URL(value.trim());const id=u.searchParams.get('openid');
  if(u.origin!=='https://www.blablalink.com'||u.username||u.password||u.pathname!=='/user'||u.searchParams.getAll('openid').length!==1||!id||!(/^[A-Za-z0-9+/_=-]{12,256}$/.test(id)))return null;
  const decoded=atob(id.replace(/-/g,'+').replace(/_/g,'/'));
  if(!/^29080-\d{5,30}$/.test(decoded))return null;
  const clean=new URL('https://www.blablalink.com/user');clean.searchParams.set('openid',btoa(decoded));return clean.href;
 }catch{return null;}
}
async function readBody(request){
 if(Number(request.headers.get('Content-Length'))>2048)throw Error('large');
 const reader=request.body?.getReader();let size=0;const chunks=[];
 if(reader)for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();throw Error('large');}chunks.push(value);}
 const bytes=new Uint8Array(size);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.byteLength;}return JSON.parse(new TextDecoder().decode(bytes));
}
const validString=(s,n)=>typeof s==='string'&&s.length<=n?s:null;
export function sanitizePublicLevels(data){
 const l=data?.levels,area=data?.area_id;
 const num=(v,max)=>Number.isSafeInteger(v)&&v>=1&&v<=max?v:null;
 if(!AREAS.has(area)||l?.area_id!==area||l.status!=='available')return {area_id:area,synchro_level:null,outpost_battle_level:null,status:l?.area_id===area&&l.status==='private'?'private':'unavailable'};
 const synchro_level=num(l.synchro_level,1200),outpost_battle_level=num(l.outpost_battle_level,800);
 return {area_id:area,synchro_level,outpost_battle_level,status:synchro_level!==null||outpost_battle_level!==null?'available':'unavailable'};
}
function sanitize(data){
 const diagnostics=Object.fromEntries(DIAGNOSTICS.map(k=>[k,data.diagnostics?.[k]]));
 const num=v=>Number.isFinite(v)?v:null;
 const updates=data.updates.map(u=>({
  name:validString(u.name,100),name_code:validString(u.name_code,12),grade:num(u.grade),core:num(u.core),skill1:num(u.skill1),skill2:num(u.skill2),burstSkill:num(u.burstSkill),
  parts:Object.fromEntries(PARTS.map(k=>{const g=u.parts?.[k]||{};return [k,{corporation_type:validString(g.corporation_type,30),tier:num(g.tier),level:num(g.level),raw_option_ids:Array.isArray(g.raw_option_ids)?g.raw_option_ids.map(num):null,overload_preview:Array.isArray(g.overload_preview)?g.overload_preview.map(o=>({line:num(o.line),id:num(o.id),status:validString(o.status,20),key:validString(o.key,20),tier:num(o.tier),percent:num(o.percent),raw_value:num(o.raw_value)})):null}];}))
 }));
 return {ok:true,api_version:'0.2.1-public-beta',preview_only:true,apply_allowed:false,local_partial_apply_allowed:true,roster_complete:data.ownedNames.length===data.character_count,area_id:data.area_id,levels:sanitizePublicLevels(data),character_count:data.character_count,detail_count:data.detail_count,ownedNames:data.ownedNames,updates,unresolved:data.unresolved.map(u=>({name_code:u.name_code})),diagnostics};
}
export function pilotAllowed(env,url,area,now=Date.now()){
 const owner=normalizePublicURL(env?.OWNER_PROFILE_URL);
 const until=Date.parse(env?.PUBLIC_OWNER_PILOT_UNTIL||'');
 return env?.PUBLIC_OWNER_PILOT_ENABLED==='true'&&!!owner&&url===owner&&Number.isFinite(until)&&until>now&&until-now<=48*3600000&&(area===undefined||area===81);
}
export function createPublicHandler(eligible,lookup=anonymousPublicPreview,ownerLookup=null,serviceLookup=null){
 return async(request,env)=>{
  const origin=request.headers.get('Origin');
  if(origin!==ORIGIN)return reply({ok:false,error:'origin_not_allowed'},403,false);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'300','Cache-Control':'no-store','Vary':'Origin'}});
  if(request.method!=='POST')return reply({ok:false,error:'method_not_allowed'},405);
  if(!env.PUBLIC_SYNC_LIMITER||!env.PUBLIC_SYNC_GLOBAL_LIMITER)return reply({ok:false,error:'public_rate_limit_unconfigured'},503);
  if(request.headers.get('Authorization')||request.headers.get('Cookie'))return reply({ok:false,error:'credentials_not_accepted'},400);
  if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return reply({ok:false,error:'invalid_request'},400);
  let body;try{body=await readBody(request);}catch{return reply({ok:false,error:'invalid_request'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['profile_url','area_id'].includes(k)))return reply({ok:false,error:'invalid_request'},400);
  const url=normalizePublicURL(body.profile_url);
  if(!url||(body.area_id!==undefined&&!AREAS.has(body.area_id)))return reply({ok:false,error:'invalid_profile_or_area'},400);
  try{
   const ip=request.headers.get('CF-Connecting-IP');if(!ip)return reply({ok:false,error:'rate_limit_identity_missing'},503);
   if(!(await env.PUBLIC_SYNC_LIMITER.limit({key:ip})).success||!(await env.PUBLIC_SYNC_GLOBAL_LIMITER.limit({key:'public-sync'})).success)return reply({ok:false,error:'rate_limited'},429);
   // The operator confirmed this single profile is public. Never generalize the exception to other profiles.
   const pilot=!!ownerLookup&&pilotAllowed(env,url,body.area_id);
   const useService=!pilot&&!!serviceLookup&&env.PUBLIC_SERVICE_ENABLED==='true';
   const data=pilot?await ownerLookup(url,81,env):useService?await serviceLookup(url,body.area_id,env):await lookup(url,body.area_id);
   if(pilot&&(data.area_id!==81||!pilotAllowed(env,url,body.area_id)))return reply({ok:false,error:'pilot_expired_or_mismatched'},403);
   if(body.area_id!==undefined&&data?.area_id!==body.area_id)return reply({ok:false,error:'selected_area_mismatch'},422);
   if(!eligible(data,false))return reply({ok:false,error:'incomplete_public_data'},422);
   return reply({...sanitize(data),access_mode:pilot?'owner_public_pilot':useService?'official_service_viewer':'official_anonymous',...(pilot&&data.public_visibility_probe?{public_visibility_probe:data.public_visibility_probe}:{})});
  }catch(e){
   if(e?.sync_type==='multiple_rosters')return reply({ok:false,error:'multiple_rosters',candidates:(Array.isArray(e.candidates)?e.candidates:[]).filter(x=>AREAS.has(x.area_id)&&Number.isInteger(x.character_count)).map(x=>({area_id:x.area_id,character_count:x.character_count}))},409);
   // Do not forward upstream messages, profile identifiers, raw diagnostics or private data.
   const type=e?.sync_type;
   const checks=(Array.isArray(e?.areas_checked)?e.areas_checked:[]).slice(0,5).filter(x=>AREAS.has(x?.area_id)).map(x=>({area_id:x.area_id,http_status:Number.isInteger(x.http_status)?x.http_status:null,code:Number.isSafeInteger(x.code)?x.code:null}));
   const authRequired=type==='service_session_expired'||checks.some(x=>x.http_status===401||[300001,300004].includes(x.code));
   if(type==='private_roster'||(type==='details_api_error'&&[1301002,1303002].includes(e?.code)))return reply({ok:false,error:'private_roster'},403);
   if(type==='upstream_rate_limited')return reply({ok:false,error:'rate_limited'},429);
   if(['public_service_not_configured','public_service_not_separate','public_service_unverified','public_viewer_self_blocked','public_roster_changed','service_session_relogin_required','service_session_refresh_failed','service_session_refresh_rejected','service_secret_missing','service_session_storage_error','service_session_storage_missing'].includes(type))return reply({ok:false,error:type},type==='public_viewer_self_blocked'||type==='public_roster_changed'?403:503);
   const error=authRequired?'official_auth_required':['upstream_network_error','upstream_invalid_response'].includes(type)?'upstream_unavailable':type==='no_public_roster'||type==='selected_area_roster_missing'?'public_roster_unavailable':type==='details_api_error'?'public_details_unavailable':'public_access_unverified';
   return reply({ok:false,error,checks,...(type==='details_api_error'&&Number.isSafeInteger(e.code)?{detail_code:e.code}:{})},403);
  }
 };
}
