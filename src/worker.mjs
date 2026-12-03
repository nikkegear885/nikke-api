import core from './legacy-core-v018.mjs';
import { EFFECT_DECODER_REVISION, effectDecoderSelfTest } from './diagnostic-data-v018.mjs';
import {connectionAsset} from './connection-page-v019.mjs';
const VERSION = '0.1.9-preview';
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
export function createWorker(upstream=core) {
  return {async fetch(request,env) {
    const path=new URL(request.url).pathname;
    const asset=connectionAsset(path,request.method);
    if(asset)return asset;
    // No public CORS, no public diagnostic route, no browser-embedded secret.
    const secret=env.PRIVATE_API_KEY;
    if(typeof secret!=='string'||secret.length<32) return reply({ok:false,error:'not_configured'},503);
    const auth=request.headers.get('Authorization')||'';
    if(auth.length>512||!auth.startsWith('Bearer ')||!await equalSecret(auth.slice(7),secret))
      return reply({ok:false,error:'unauthorized'},401);
    if(path==='/health'&&request.method==='GET') return reply({ok:true,version:VERSION,mode:'preview',owner_configured:!!ownerURL(env),session_secrets_missing:missingSessionSecrets(env),effect_decoder_revision:EFFECT_DECODER_REVISION,effect_decoder_selftest:effectDecoderSelfTest()});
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
      // Never advertise verified overload options or allow a write/import in this version.
      const owned=Array.isArray(data.ownedNames)?data.ownedNames:[];
      const count=Number(data.character_count);
      return reply({ok:true,preview_only:true,apply_allowed:false,overload_options_verified:false,
        roster_complete:Number.isInteger(count)&&count>0&&owned.length===count&&new Set(owned).size===count,
        area_id:data.area_id,character_count:data.character_count,detail_count:data.detail_count,
        ownedNames:owned,updates,unresolved:Array.isArray(data.unresolved)?data.unresolved:[],
        diagnostics:data.diagnostics&&typeof data.diagnostics==='object'?data.diagnostics:null});
    }catch{return reply({ok:false,error:'upstream_error'},502);}
  }};
}
export default createWorker();
