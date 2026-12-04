// Ordinary viewer account is deliberately isolated from the owner session.
// Administrator must validate a consenting public/private control pair before enabling public responses.
import {normalizePublicURL} from './public-sync-v025.mjs';
import {servicePublicPreview,serviceRosterCheck} from './legacy-core-v025.mjs';
const FIELDS=['GAME_TOKEN','GAME_OPENID','GAME_UID','GAME_ADULT_STATUS','GAME_CHANNELID','GAME_GAMEID'];
const PREFIX='public-viewer-v1:';
const MARK=PREFIX+'verified';
const CONTROL=PREFIX+'control';
const AUTO_MARK=PREFIX+'auto-verified';
const AUTO_LAST=PREFIX+'auto-last-check';
const PROOF_TTL=7*86400;
const autoEnabled=env=>env.PUBLIC_SERVICE_AUTO_VERIFY==='true';

const error=type=>Object.assign(new Error(type),{sync_type:type,status:503});
export function publicServiceEnv(env){
 const viewer=normalizePublicURL(env?.PUBLIC_SERVICE_PROFILE_URL),owner=normalizePublicURL(env?.OWNER_PROFILE_URL);
 if(!viewer||!owner||viewer===owner||!env.SERVICE_SESSION_KV||FIELDS.some(k=>typeof env['PUBLIC_BLABLALINK_'+k]!=='string'||!env['PUBLIC_BLABLALINK_'+k].trim()))throw error('public_service_not_configured');
 if(!env.BLABLALINK_GAME_OPENID||!env.BLABLALINK_GAME_UID||env.PUBLIC_BLABLALINK_GAME_OPENID.trim()===env.BLABLALINK_GAME_OPENID.trim()||env.PUBLIC_BLABLALINK_GAME_UID.trim()===env.BLABLALINK_GAME_UID.trim())throw error('public_service_not_separate');
 const out=Object.fromEntries([...FIELDS,'GAME_USER_NAME'].map(k=>['BLABLALINK_'+k,String(env['PUBLIC_BLABLALINK_'+k]||'').trim()]));
 if(env.PUBLIC_SERVICE_SEED_LOGIN_MODE==='true'){
  out.SESSION_SEED_LOGIN_MODE='true';
  for(const k of ['TOKEN','EXPIRES','OPENID','UID','CHANNELID'])out['BLABLALINK_LOGIN_SEED_'+k]=String(env['PUBLIC_BLABLALINK_LOGIN_SEED_'+k]||'').trim();
 }
 out.SERVICE_SESSION_KV={get:(k,o)=>env.SERVICE_SESSION_KV.get(PREFIX+k,o),put:(k,v,o)=>env.SERVICE_SESSION_KV.put(PREFIX+k,v,o)};
 return {viewer,owner,env:out};
}
async function fingerprint(s){
 const bytes=new TextEncoder().encode(JSON.stringify([s.viewer,...FIELDS.map(k=>s.env['BLABLALINK_'+k]),...(s.env.SESSION_SEED_LOGIN_MODE==='true'?['seed-login-v2',...['TOKEN','EXPIRES','OPENID','UID','CHANNELID'].map(k=>s.env['BLABLALINK_LOGIN_SEED_'+k])]:[])]));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}
// Admin-only metadata: no token, identity, fingerprint, KV write or upstream request.
export function seedReadiness(env,now=Date.now()){
 const get=k=>String(env?.['PUBLIC_BLABLALINK_'+k]||'').trim();
 const keys=['TOKEN','OPENID','UID','CHANNELID','EXPIRES'];
 const missing=keys.filter(k=>!get('LOGIN_SEED_'+k));
 const enabled=env?.PUBLIC_SERVICE_SEED_LOGIN_MODE==='true';
 const expiry=Number(get('LOGIN_SEED_EXPIRES'));
 const validExpiry=/^\d{10}$/.test(get('LOGIN_SEED_EXPIRES'))&&Number.isSafeInteger(expiry);
 const expiryState=!validExpiry?'invalid':expiry*1000<=now?'expired':'valid';
 const match=Object.fromEntries(['OPENID','UID','CHANNELID'].map(k=>[k,!!get('GAME_'+k)&&!!get('LOGIN_SEED_'+k)&&get('GAME_'+k)===get('LOGIN_SEED_'+k)]));
 const state=missing.length?'missing':!Object.values(match).every(Boolean)?'identity_mismatch':expiryState!=='valid'?'expiry_'+expiryState:'ready_for_live_test';
 return {enabled,state,missing,identity_match:match,expires_at:validExpiry?new Date(expiry*1000).toISOString():null};
}
function validTarget(url,s){return !!url&&url!==s.viewer;}
function autoControls(env,s){
 const a=normalizePublicURL(env.PUBLIC_SERVICE_CONTROL_PUBLIC_URL),b=normalizePublicURL(env.PUBLIC_SERVICE_CONTROL_PRIVATE_URL);
 const area=Number(env.PUBLIC_SERVICE_CONTROL_AREA);
 if(!validTarget(a,s)||!validTarget(b,s)||a===b||![81,82,83,84,85].includes(area))throw error('auto_controls_not_configured');
 return {a,b,area};
}
async function autoFingerprint(s,c){
 const raw=JSON.stringify([await fingerprint(s),c.a,c.b,c.area]);
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
function proofValid(mark,fp){
 return mark?.verified===true&&mark.fingerprint===fp&&Number.isSafeInteger(mark.expires)&&mark.expires>Date.now();
}

export function createPublicService({lookup=servicePublicPreview,check=serviceRosterCheck}={}){
 return {
  async verify(input,env){
   if(autoEnabled(env))throw error('auto_verification_enabled');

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
  async autoVerify(env){
   if(env.PUBLIC_SERVICE_ENABLED!=='true'||!autoEnabled(env))return {ok:false,state:'disabled'};
   const s=publicServiceEnv(env),controls=autoControls(env,s),fp=await autoFingerprint(s,controls);
   const kv=env.SERVICE_SESSION_KV;
   // Revoke before every actual test, including on network/auth failure.
   // No cached proof is extended without both current upstream outcomes.
   await kv.put(AUTO_MARK,JSON.stringify({verified:false,fingerprint:fp}));
   await kv.put(MARK,JSON.stringify({verified:false}));
   let state='check_failed';
   try{
    const closed=await check(controls.b,s.env,controls.area);
    if(closed.state!=='private'||![1301002,1303002].includes(closed.code)){
     state='private_control_failed';
    }else{
     const open=await check(controls.a,s.env,controls.area);
     if(open.state!=='public'||open.code!==0)state='public_control_failed';
     else{
      const expires=Date.now()+PROOF_TTL*1000;
      await kv.put(AUTO_MARK,JSON.stringify({verified:true,fingerprint:fp,expires}),{expirationTtl:PROOF_TTL});
      state='verified';
     }
    }
   }catch(e){
    state=e?.sync_type==='service_session_relogin_required'?'relogin_required':'check_failed';
   }
   await kv.put(AUTO_LAST,JSON.stringify({state,checked_at:new Date().toISOString(),fingerprint:fp}));
   return {ok:state==='verified',state};
  },
  async status(env){
   let s;
   try{s=publicServiceEnv(env);}catch(e){return {ok:true,enabled:env.PUBLIC_SERVICE_ENABLED==='true',state:e.sync_type==='public_service_not_separate'?'not_separate':'not_configured',expires_at:null};}
   const enabled=env.PUBLIC_SERVICE_ENABLED==='true';
   if(!enabled)return {ok:true,enabled,state:'disabled',expires_at:null};
   const automatic=autoEnabled(env);
   let fp;
   try{fp=automatic?await autoFingerprint(s,autoControls(env,s)):await fingerprint(s);}
   catch{return {ok:true,enabled,state:'auto_controls_not_configured',expires_at:null,automatic};}
   const mark=await env.SERVICE_SESSION_KV.get(automatic?AUTO_MARK:MARK,{type:'json'});
   const same=mark?.verified===true&&mark.fingerprint===fp;
   const state=!same?'verification_required':!proofValid(mark,fp)?'expired':'verified';
   const last=automatic?await env.SERVICE_SESSION_KV.get(AUTO_LAST,{type:'json'}):null;
   const safeLast=last?.fingerprint===fp&&['verified','private_control_failed','public_control_failed','check_failed','relogin_required'].includes(last.state)&&Number.isFinite(Date.parse(last.checked_at));
   return {ok:true,enabled,state,expires_at:state==='verified'?new Date(mark.expires).toISOString():null,automatic,...(safeLast?{last_check_state:last.state,last_checked_at:last.checked_at}:{})};
  },
  async lookup(url,area,env){
   const s=publicServiceEnv(env);
   if(!validTarget(url,s))throw error('public_viewer_self_blocked');
   const automatic=autoEnabled(env);
   let fp;
   try{
    if(automatic){
     const controls=autoControls(env,s);
     if(url===controls.b)throw error('private_roster');
     fp=await autoFingerprint(s,controls);
    }else fp=await fingerprint(s);
   }catch(e){if(e?.sync_type==='private_roster')throw e;throw error('public_service_unverified');}
   const key=automatic?AUTO_MARK:MARK;
   const mark=await env.SERVICE_SESSION_KV.get(key,{type:'json'});
   if(!proofValid(mark,fp))throw error('public_service_unverified');
   const result=await lookup(url,s.env,area);
   // Recheck proof after upstream data collection; a concurrent verification may have revoked it.
   if(!proofValid(await env.SERVICE_SESSION_KV.get(key,{type:'json'}),fp))throw error('public_service_unverified');
   return result;
  }
 };
}
