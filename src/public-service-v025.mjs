// Ordinary viewer account is deliberately isolated from the owner session.
// Administrator must validate a consenting public/private control pair before enabling public responses.
import {normalizePublicURL} from './public-sync-v025.mjs';
import {servicePublicPreview,serviceRosterCheck} from './legacy-core-v025.mjs';
const FIELDS=['GAME_TOKEN','GAME_OPENID','GAME_UID','GAME_ADULT_STATUS','GAME_CHANNELID','GAME_GAMEID'];
const PREFIX='public-viewer-v1:';
const MARK=PREFIX+'verified';
const CONTROL=PREFIX+'control';
const error=type=>Object.assign(new Error(type),{sync_type:type,status:503});
export function publicServiceEnv(env){
 const viewer=normalizePublicURL(env?.PUBLIC_SERVICE_PROFILE_URL),owner=normalizePublicURL(env?.OWNER_PROFILE_URL);
 if(!viewer||!owner||viewer===owner||!env.SERVICE_SESSION_KV||FIELDS.some(k=>typeof env['PUBLIC_BLABLALINK_'+k]!=='string'||!env['PUBLIC_BLABLALINK_'+k].trim()))throw error('public_service_not_configured');
 if(!env.BLABLALINK_GAME_OPENID||!env.BLABLALINK_GAME_UID||env.PUBLIC_BLABLALINK_GAME_OPENID.trim()===env.BLABLALINK_GAME_OPENID.trim()||env.PUBLIC_BLABLALINK_GAME_UID.trim()===env.BLABLALINK_GAME_UID.trim())throw error('public_service_not_separate');
 const out=Object.fromEntries([...FIELDS,'GAME_USER_NAME'].map(k=>['BLABLALINK_'+k,String(env['PUBLIC_BLABLALINK_'+k]||'').trim()]));
 out.SERVICE_SESSION_KV={get:(k,o)=>env.SERVICE_SESSION_KV.get(PREFIX+k,o),put:(k,v,o)=>env.SERVICE_SESSION_KV.put(PREFIX+k,v,o)};
 return {viewer,owner,env:out};
}
async function fingerprint(s){
 const bytes=new TextEncoder().encode(JSON.stringify([s.viewer,...FIELDS.map(k=>s.env['BLABLALINK_'+k])]));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}
function validTarget(url,s){return !!url&&url!==s.viewer;}
export function createPublicService({lookup=servicePublicPreview,check=serviceRosterCheck}={}){
 return {
  async verify(input,env){
   const s=publicServiceEnv(env);
   if(input?.phase!==undefined){
    const url=normalizePublicURL(input.profile_url),area=input.area_id,phase=input.phase;
    if(url!==s.owner||!validTarget(url,s)||![81,82,83,84,85].includes(area)||!['private','public'].includes(phase))throw error('invalid_control_profiles');
    const fp=await fingerprint(s);
    if(phase==='private'){
     await env.SERVICE_SESSION_KV.put(MARK,JSON.stringify({verified:false}));
     await env.SERVICE_SESSION_KV.put(CONTROL,JSON.stringify({ok:false}),{expirationTtl:1800});
     const result=await check(url,s.env,area),ok=result.state==='private'&&[1301002,1303002].includes(result.code);
     if(ok)await env.SERVICE_SESSION_KV.put(CONTROL,JSON.stringify({ok:true,fingerprint:fp,area,expires:Date.now()+1800000}),{expirationTtl:1800});
     return {ok,phase,verified:false,state:result.state,code:result.code};
    }
    const control=await env.SERVICE_SESSION_KV.get(CONTROL,{type:'json'});
    if(!control?.ok||control.fingerprint!==fp||control.area!==area||control.expires<=Date.now())throw error('private_control_required');
    const result=await check(url,s.env,area),ok=result.state==='public'&&result.code===0;
    if(ok){await env.SERVICE_SESSION_KV.put(MARK,JSON.stringify({verified:true,fingerprint:fp,expires:Date.now()+7*86400000}),{expirationTtl:7*86400});await env.SERVICE_SESSION_KV.put(CONTROL,JSON.stringify({ok:false}),{expirationTtl:60});}
    return {ok,phase,verified:ok,state:result.state,code:result.code};
   }
   const a=normalizePublicURL(input?.public_profile_url),b=normalizePublicURL(input?.private_profile_url),area=input?.area_id;
   if(![81,82,83,84,85].includes(area)||!validTarget(a,s)||!validTarget(b,s)||a===b)throw error('invalid_control_profiles');
   // Revoke the existing proof before testing. Never fetch details for private control.
   await env.SERVICE_SESSION_KV.put(MARK,JSON.stringify({verified:false}));
   const closed=await check(b,s.env,area),open=await check(a,s.env,area);
   const verified=closed.state==='private'&&[1301002,1303002].includes(closed.code)&&open.state==='public'&&open.code===0;
   if(verified)await env.SERVICE_SESSION_KV.put(MARK,JSON.stringify({verified:true,fingerprint:await fingerprint(s),expires:Date.now()+7*86400000}),{expirationTtl:7*86400});
   return {ok:verified,public_state:open.state,public_code:open.code,private_state:closed.state,private_code:closed.code};
  },
  async status(env){
   let s;
   try{s=publicServiceEnv(env);}catch(e){return {ok:true,enabled:env.PUBLIC_SERVICE_ENABLED==='true',state:e.sync_type==='public_service_not_separate'?'not_separate':'not_configured',expires_at:null};}
   const enabled=env.PUBLIC_SERVICE_ENABLED==='true';
   if(!enabled)return {ok:true,enabled,state:'disabled',expires_at:null};
   const mark=await env.SERVICE_SESSION_KV.get(MARK,{type:'json'});
   const validExpiry=Number.isSafeInteger(mark?.expires)&&mark.expires>0;
   const same=mark?.verified===true&&mark.fingerprint===await fingerprint(s);
   const state=!same?'verification_required':!validExpiry||mark.expires<=Date.now()?'expired':'verified';
   return {ok:true,enabled,state,expires_at:state==='verified'?new Date(mark.expires).toISOString():null};
  },
  async lookup(url,area,env){
   const s=publicServiceEnv(env);
   if(!validTarget(url,s))throw error('public_viewer_self_blocked');
   const mark=await env.SERVICE_SESSION_KV.get(MARK,{type:'json'});
   if(!mark?.verified||mark.expires<=Date.now()||mark.fingerprint!==await fingerprint(s))throw error('public_service_unverified');
   return lookup(url,s.env,area);
  }
 };
}
