import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicServiceEnv,createPublicService} from '../src/public-service-v025.mjs';
import {serviceRosterCheck} from '../src/legacy-core-v025.mjs';

const url=n=>'https://www.blablalink.com/user?openid='+encodeURIComponent(btoa('29080-'+n));
const sessionKey='public-viewer-v1:blablalink-service-session-v1';
function fixture(){
 const data=new Map();
 const env={OWNER_PROFILE_URL:url(123456789),PUBLIC_SERVICE_PROFILE_URL:url(234567890),BLABLALINK_GAME_OPENID:'owner-open',BLABLALINK_GAME_UID:'owner-uid',
  SERVICE_SESSION_KV:{async get(k){return data.has(k)?JSON.parse(data.get(k)):null;},async put(k,v){data.set(k,v);}}};
 for(const [k,v] of Object.entries({GAME_TOKEN:'viewer-old',GAME_OPENID:'viewer-open',GAME_UID:'viewer-uid',GAME_ADULT_STATUS:'1',GAME_CHANNELID:'6',GAME_GAMEID:'29080'}))env['PUBLIC_BLABLALINK_'+k]=v;
 return {env,data,isolated:publicServiceEnv(env).env};
}
function mock(t,responses){
 const calls=[];
 t.mock.method(globalThis,'fetch',async(u,init)=>{
  const path=new URL(u).pathname;const next=responses.shift();
  assert.ok(next,'unexpected upstream request');assert.equal(path,next.path);
  const cookie=new Headers(init.headers).get('Cookie')||'';
  assert.ok(!cookie.includes('owner-'));if(next.token)assert.ok(cookie.includes('game_token='+next.token));
  calls.push(path);
  return Response.json(next.body,{status:next.status||200,headers:next.cookie?{'Set-Cookie':next.cookie}:{}});
 });
 return {calls,done(){assert.equal(responses.length,0);}};
}
const roster='/api/game/proxy/Game/GetUserCharacters',login='/api/user/Login';
const rejected=code=>({path:roster,token:'viewer-old',body:{code}});
const renewed={path:login,token:'viewer-old',body:{code:0},cookie:'game_token=viewer-new; Path=/; Secure'};
const allowed={path:roster,token:'viewer-new',body:{code:0,data:{characters:[{name_code:3001}]}}};

for(const code of [300001,300004])test('isolated viewer recovers expired token '+code+' and retries once',async t=>{
 const {data,isolated}=fixture();const m=mock(t,[rejected(code),renewed,allowed]);
 assert.deepEqual(await serviceRosterCheck(url(123456789),isolated,81),{state:'public',code:0});
 assert.equal(JSON.parse(data.get(sessionKey)).gameToken,'viewer-new');
 assert.equal(data.has('blablalink-service-session-v1'),false);m.done();
});
test('invalid inner token requires re-login and does not replace saved viewer token',async t=>{
 const {data,isolated}=fixture();const m=mock(t,[rejected(300001),{path:login,token:'viewer-old',body:{code:1,ret:11002,msg:'Inner token is invalid'}}]);
 await assert.rejects(()=>serviceRosterCheck(url(123456789),isolated,81),{sync_type:'service_session_relogin_required'});
 assert.equal(JSON.parse(data.get(sessionKey)).gameToken,'viewer-old');m.done();
});
test('successful login without new cookie is not accepted as recovery',async t=>{
 const {data,isolated}=fixture();const m=mock(t,[rejected(300004),{path:login,token:'viewer-old',body:{code:0}}]);
 await assert.rejects(()=>serviceRosterCheck(url(123456789),isolated,81),{sync_type:'service_session_refresh_failed'});
 assert.equal(JSON.parse(data.get(sessionKey)).gameToken,'viewer-old');m.done();
});
test('privacy rejection after refresh remains private and does not request character details',async t=>{
 const {isolated}=fixture();const m=mock(t,[rejected(300001),renewed,{path:roster,token:'viewer-new',body:{code:1301002}}]);
 assert.deepEqual(await serviceRosterCheck(url(123456789),isolated,81),{state:'private',code:1301002});m.done();
});
test('second rejection does not retry login indefinitely',async t=>{
 const {isolated}=fixture();const m=mock(t,[rejected(300001),renewed,{path:roster,token:'viewer-new',body:{code:300004}}]);
 await assert.rejects(()=>serviceRosterCheck(url(123456789),isolated,81),{sync_type:'service_session_refresh_rejected'});m.done();
});
test('expired public proof blocks lookup even if viewer session exists',async()=>{
 const {env,data}=fixture();let calls=0;
 const s=createPublicService({check:async(u)=>u===url(345678901)?{state:'private',code:1301002}:{state:'public',code:0},lookup:async()=>{calls++;return {ok:true};}});
 assert.equal((await s.verify({public_profile_url:url(123456789),private_profile_url:url(345678901),area_id:81},env)).ok,true);
 const k='public-viewer-v1:verified';const mark=JSON.parse(data.get(k));mark.expires=Date.now()-1;data.set(k,JSON.stringify(mark));
 await assert.rejects(()=>s.lookup(url(123456789),81,env),{sync_type:'public_service_unverified'});assert.equal(calls,0);
});

import {createWorker} from '../src/worker.mjs';
test('admin status route requires bearer and exposes no viewer or control identifiers',async()=>{
 const {env,data}=fixture();env.PRIVATE_API_KEY='test-only-key-abcdefghijklmnopqrstuvwxyz';env.PUBLIC_SERVICE_ENABLED='true';
 const s=createPublicService({check:async u=>u===url(345678901)?{state:'private',code:1301002}:{state:'public',code:0}});
 const w=createWorker();const endpoint='https://example.test/public-service-status';
 assert.equal((await w.fetch(new Request(endpoint),env)).status,401);
 const get=()=>w.fetch(new Request(endpoint,{headers:{Authorization:'Bearer '+env.PRIVATE_API_KEY}}),env);
 assert.equal((await (await get()).json()).state,'verification_required');
 await s.verify({public_profile_url:url(123456789),private_profile_url:url(345678901),area_id:81},env);
 const result=await get(),b=await result.json();assert.equal(b.state,'verified');assert.ok(Date.parse(b.expires_at)>Date.now());assert.equal(result.headers.get('Cache-Control'),'no-store');
 for(const v of ['viewer-old','viewer-open','viewer-uid','fingerprint','123456789','234567890',env.PRIVATE_API_KEY])assert.ok(!JSON.stringify(b).includes(v));
 const k='public-viewer-v1:verified',mark=JSON.parse(data.get(k));mark.expires=Date.now()-1;data.set(k,JSON.stringify(mark));
 assert.equal((await (await get()).json()).state,'expired');
});
