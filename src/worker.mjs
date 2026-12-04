import core,{publicCatalogInfo} from './legacy-core-v025.mjs';
import {createPublicHandler} from './public-sync-v025.mjs';
import {createPublicService,seedReadiness} from './public-service-v025.mjs';
import {adminAsset} from './public-service-admin-v024.mjs';
import { EFFECT_DECODER_REVISION, effectDecoderSelfTest } from './diagnostic-data-v018.mjs';
import {connectionAsset} from './connection-page-v019.mjs';
const VERSION = '0.2.0-preview';
const REQUIRED_SESSION_SECRETS = Object.freeze([
  'BLABLALINK_GAME_TOKEN','BLABLALINK_GAME_OPENID','BLABLALINK_GAME_UID',
  'BLABLALINK_GAME_ADULT_STATUS','BLABLALINK_GAME_CHANNELID','BLABLALINK_GAME_GAMEID'
]);
function missingSessionSecrets(env) {
  return REQUIRED_SESSION_SECRETS.filter(k=>typeof env[k]!=='string'||!env[k].trim());
}
const AREAS = new Set([81,82,83,84,85]);
const reply = (body,status=200) => new Response(JSON.stringify(body),{
  status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
});
async function equalSecret(a,b) {
  const enc=new TextEncoder();
  const [x,y]=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',enc.encode(s))));
  const u=new Uint8Array(x),v=new Uint8Array(y);
  let diff=0;
  for(let i=0;i<u.length;i++) diff|=u[i]^v[i];
  return diff===0;
}
function ownerURL(env) {
  try {
    const u=new URL(env.OWNER_PROFILE_URL);
    const id=u.searchParams.get('openid');
    if(u.protocol!=='https:'||u.host!=='www.blablalink.com'||u.pathname!=='/user'||u.username||u.password||
      !id||id.length>1024||!/^[A-Za-z0-9+/_=-]+$/.test(id)) return null;
    const clean=new URL('https://www.blablalink.com/user');
    clean.searchParams.set('openid',id);
    return clean.href;
  } catch {return null;}
}
// Only the verified JP owner response may be used for an explicit local partial update.
export function localPartialApplyEligible(data,ownerOnly=true){
 const d=data?.diagnostics, count=data?.character_count;
 if(data?.ok!==true||(ownerOnly?data.area_id!==81:!AREAS.has(data.area_id))||!Number.isSafeInteger(count)||count<=0||data.detail_count!==count||
   !d||d.effect_decoder_revision!==EFFECT_DECODER_REVISION||d.overload_conversion_complete!==true||
   d.overload_missing_slots!==0||d.overload_unresolved_slots!==0||d.roster_unique_code_count!==count||d.detail_unique_code_count!==count||
   !Number.isSafeInteger(d.overload_decoded_slots)||!Number.isSafeInteger(d.overload_empty_slots)||
   d.overload_decoded_slots<0||d.overload_empty_slots<0||d.overload_decoded_slots+d.overload_empty_slots!==count*12||
   !Array.isArray(data.updates)||!Array.isArray(data.ownedNames)||!Array.isArray(data.unresolved)||
   !Array.isArray(d.unknown_roster_codes)||data.updates.length===0||data.updates.length+data.unresolved.length!==count||
   data.ownedNames.length!==data.updates.length||new Set(data.ownedNames).size!==data.ownedNames.length)return false;
 if(!['overload_unresolved_ids','missing_detail_codes','unexpected_detail_codes','duplicate_detail_codes','state_effect_ids_missing','state_effect_ids_conflicting'].every(k=>Array.isArray(d[k])&&d[k].length===0))return false;
 const ids=new Set(data.unresolved.map(u=>u?.name_code));
 return ids.size===data.unresolved.length&&d.unknown_roster_codes.length===ids.size&&d.unknown_roster_codes.every(k=>ids.has(k));
}
export function createWorker(upstream=core,publicLookup=undefined) {
  const ownerLookup=async(url,area,env)=>{
    const response=await upstream.fetch(new Request('https://internal.invalid/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile_url:url,area_id:area})}),env);
    const data=await response.json();
    if(!response.ok||data.ok!==true){const e=new Error('owner pilot failed');e.sync_type=data.sync_type;e.areas_checked=data.areas_checked;throw e;}
    return data;
  };
  const service=createPublicService();
  const publicHandler=createPublicHandler(localPartialApplyEligible,publicLookup,ownerLookup,(url,area,env)=>service.lookup(url,area,env));
  return {
    async scheduled(_event,env,ctx){
      if(env.PUBLIC_SERVICE_AUTO_VERIFY!=='true'||env.PUBLIC_SERVICE_ENABLED!=='true')return;
      ctx.waitUntil(service.autoVerify(env).then(r=>{console.log('[public-auto-check]',r.state);}).catch(()=>{console.log('[public-auto-check] unavailable');}));
    },
    async fetch(request,env) {
    const path=new URL(request.url).pathname;
    if(path==='/public-sync-preview')return publicHandler(request,env);
    // No player data, credentials, session state, or external requests.
    if(path==='/catalog-version')return request.method==='GET'?reply({ok:true,...publicCatalogInfo()}):reply({ok:false,error:'method_not_allowed'},405);
    const asset=connectionAsset(path,request.method)||adminAsset(path,request.method);
    if(asset)return asset;
    // No public CORS, no public diagnostic route, no browser-embedded secret.
    const secret=env.PRIVATE_API_KEY;
    if(typeof secret!=='string'||secret.length<32) return reply({ok:false,error:'not_configured'},503);
    const auth=request.headers.get('Authorization')||'';
    if(auth.length>512||!auth.startsWith('Bearer ')||!await equalSecret(auth.slice(7),secret))
      return reply({ok:false,error:'unauthorized'},401);
    if(path==='/health'&&request.method==='GET') return reply({ok:true,version:VERSION,mode:'preview',owner_configured:!!ownerURL(env),session_secrets_missing:missingSessionSecrets(env),effect_decoder_revision:EFFECT_DECODER_REVISION,effect_decoder_selftest:effectDecoderSelfTest()});
    if(path==='/public-service-status'){
      if(request.method!=='GET')return reply({ok:false,error:'method_not_allowed'},405);
      try{return reply(await service.status(env));}catch{return reply({ok:false,error:'public_service_status_unavailable'},503);}
    }
    if(path==='/public-service-seed-status'){
      if(request.method!=='GET')return reply({ok:false,error:'method_not_allowed'},405);
      return reply({ok:true,...seedReadiness(env)});
    }
    if(path==='/public-service-auto-check'){
      if(request.method!=='POST')return reply({ok:false,error:'method_not_allowed'},405);
      // Fixed, administrator-configured control profiles only; no caller-supplied profile.
      if(request.body!==null)return reply({ok:false,error:'invalid_request'},400);
      try{const result=await service.autoVerify(env);return reply(result,result.ok?200:422);}
      catch(e){return reply({ok:false,error:['auto_controls_not_configured','public_service_not_configured','public_service_not_separate'].includes(e?.sync_type)?e.sync_type:'public_service_auto_check_failed'},503);}
    }
    if(path==='/public-service-check'){
      if(request.method!=='POST')return reply({ok:false,error:'method_not_allowed'},405);
      try{
        if(Number(request.headers.get('Content-Length'))>2048)return reply({ok:false,error:'body_too_large'},413);
        const reader=request.body?.getReader();let size=0;const chunks=[];
        if(reader)for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return reply({ok:false,error:'body_too_large'},413);}chunks.push(value);}
        const bytes=new Uint8Array(size);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.byteLength;}
        const input=JSON.parse(new TextDecoder().decode(bytes));
        if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['public_profile_url','private_profile_url','area_id','profile_url','phase'].includes(k)))return reply({ok:false,error:'invalid_request'},400);
        const result=await service.verify(input,env);return reply(result,result.ok?200:422);
      }catch(e){return reply({ok:false,error:['public_service_not_configured','public_service_not_separate','invalid_control_profiles','private_control_required','service_session_relogin_required','auto_verification_enabled'].includes(e?.sync_type)?e.sync_type:'public_service_check_failed'},503);}
    }
    if(!['/session-check','/sync-preview'].includes(path)) return reply({ok:false,error:'not_found'},404);
    if(request.method!=='POST') return reply({ok:false,error:'method_not_allowed'},405);
    const profile_url=ownerURL(env);
    if(!profile_url) return reply({ok:false,error:'owner_not_configured'},503);
    let body;
    try {
      // Bound the request body, including streamed bodies with no Content-Length.
      if(Number(request.headers.get('Content-Length'))>1024) return reply({ok:false,error:'body_too_large'},413);
      const reader=request.body?.getReader();
      let total=0;const chunks=[];
      if(reader) for(;;){const {done,value}=await reader.read();if(done)break;
        total+=value.byteLength;if(total>1024){await reader.cancel();return reply({ok:false,error:'body_too_large'},413);}chunks.push(value);}
      const bytes=new Uint8Array(total);let offset=0;
      for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
      body=total?JSON.parse(new TextDecoder().decode(bytes)):{};
      if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='area_id'))
        return reply({ok:false,error:'invalid_request'},400);
      if(body.area_id!==undefined&&!AREAS.has(body.area_id)) return reply({ok:false,error:'invalid_area'},400);
    }catch{return reply({ok:false,error:'invalid_request'},400);}
    try{
      const internal=new Request('https://internal.invalid'+(path==='/sync-preview'?'/sync':'/session-check'),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile_url,area_id:body.area_id})
      });
      const response=await upstream.fetch(internal,env);
      const data=await response.json();
      if(!response.ok||data.ok!==true) {
        const known=['service_session_expired','service_secret_missing','service_session_storage_missing','service_session_storage_error','session_check_inconclusive','multiple_rosters','no_public_roster','selected_area_roster_missing','details_api_error','details_shape_error','invalid_character_data'];
        const error=known.includes(data.sync_type)?data.sync_type:'upstream_error';
        return reply({ok:false,error,candidates:error==='multiple_rosters'?data.candidates:undefined},response.status>=400&&response.status<=599?response.status:502);
      }
      if(path==='/session-check') return reply({ok:true,session_valid:true,checked_area:data.checked_area});
      if(upstream===core && (!effectDecoderSelfTest() || data.diagnostics?.effect_decoder_revision!==EFFECT_DECODER_REVISION || !Number.isSafeInteger(data.diagnostics?.state_effect_ids_expected) || typeof data.diagnostics?.overload_conversion_complete!=='boolean')) return reply({ok:false,error:'decoder_version_mismatch'},503);
      const updates=Array.isArray(data.updates)?data.updates:[];
      // Full roster import remains disabled; partial local update requires a separate explicit UI confirmation.
      const owned=Array.isArray(data.ownedNames)?data.ownedNames:[];
      const count=Number(data.character_count);
      return reply({ok:true,api_version:VERSION,preview_only:true,apply_allowed:false,overload_options_verified:false,
        local_partial_apply_allowed:upstream===core&&localPartialApplyEligible(data),
        roster_complete:Number.isInteger(count)&&count>0&&owned.length===count&&new Set(owned).size===count,
        area_id:data.area_id,character_count:data.character_count,detail_count:data.detail_count,
        ownedNames:owned,updates,unresolved:Array.isArray(data.unresolved)?data.unresolved:[],
        diagnostics:data.diagnostics&&typeof data.diagnostics==='object'?data.diagnostics:null});
    }catch{return reply({ok:false,error:'upstream_error'},502);}
  }};
}
export default createWorker();
