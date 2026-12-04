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

function autoFixture(){
 const f=fixture();
 Object.assign(f.env,{PUBLIC_SERVICE_ENABLED:'true',PUBLIC_SERVICE_AUTO_VERIFY:'true',PUBLIC_SERVICE_CONTROL_PUBLIC_URL:url(123456789),PUBLIC_SERVICE_CONTROL_PRIVATE_URL:url(345678901),PUBLIC_SERVICE_CONTROL_AREA:'81'});
 return f;
}
test('automatic proof is opt-in, requires distinct controls, and never uses old manual proof',async()=>{
 const {env}=autoFixture();let calls=0;
 const s=createPublicService({check:async()=>{calls++;return {state:'public',code:0};},lookup:async()=>{throw Error('must not lookup');}});
 assert.deepEqual(await s.autoVerify({...env,PUBLIC_SERVICE_AUTO_VERIFY:'false'}),{ok:false,state:'disabled'});
 await assert.rejects(()=>s.autoVerify({...env,PUBLIC_SERVICE_CONTROL_PRIVATE_URL:env.PUBLIC_SERVICE_CONTROL_PUBLIC_URL}),{sync_type:'auto_controls_not_configured'});
 await assert.rejects(()=>s.autoVerify({...env,PUBLIC_SERVICE_CONTROL_PRIVATE_URL:env.PUBLIC_SERVICE_PROFILE_URL}),{sync_type:'auto_controls_not_configured'});
 await assert.rejects(()=>s.lookup(url(456789012),81,env),{sync_type:'public_service_unverified'});
 await assert.rejects(()=>s.verify({},env),{sync_type:'auto_verification_enabled'});assert.equal(calls,0);
});
test('automatic proof renews only after actual public and private controls pass',async()=>{
 const {env,data}=autoFixture();let open=true,closed=true;let calls=[],lookups=0;
 const s=createPublicService({check:async(u,isolated,area)=>{
  calls.push(u);assert.equal(area,81);assert.equal(isolated.BLABLALINK_GAME_OPENID,'viewer-open');
  return u===env.PUBLIC_SERVICE_CONTROL_PRIVATE_URL?(closed?{state:'private',code:1301002}:{state:'public',code:0}):(open?{state:'public',code:0}:{state:'private',code:1301002});
 },lookup:async()=>{lookups++;return {ok:true};}});
 assert.deepEqual(await s.autoVerify(env),{ok:true,state:'verified'});
 assert.deepEqual(calls,[env.PUBLIC_SERVICE_CONTROL_PRIVATE_URL,env.PUBLIC_SERVICE_CONTROL_PUBLIC_URL]);
 const key='public-viewer-v1:auto-verified',old=JSON.parse(data.get(key));assert.ok(old.expires>Date.now()+6*86400000);
 let st=await s.status(env);assert.equal(st.automatic,true);assert.equal(st.last_check_state,'verified');assert.ok(st.expires_at);
 const other=url(456789012);await s.lookup(other,81,env);assert.equal(lookups,1);
 await assert.rejects(()=>s.lookup(env.PUBLIC_SERVICE_CONTROL_PRIVATE_URL,81,env),{sync_type:'private_roster'});
 await assert.rejects(()=>s.lookup(other,81,{...env,PUBLIC_SERVICE_CONTROL_AREA:'83'}),{sync_type:'public_service_unverified'});
 await assert.rejects(()=>s.lookup(other,81,{...env,PUBLIC_BLABLALINK_GAME_TOKEN:'changed'}),{sync_type:'public_service_unverified'});
 old.expires=Date.now()-1;data.set(key,JSON.stringify(old));await assert.rejects(()=>s.lookup(other,81,env),{sync_type:'public_service_unverified'});
 assert.equal((await s.autoVerify(env)).ok,true);
 open=false;assert.deepEqual(await s.autoVerify(env),{ok:false,state:'public_control_failed'});
 await assert.rejects(()=>s.lookup(other,81,env),{sync_type:'public_service_unverified'});
 open=true;assert.equal((await s.autoVerify(env)).ok,true);
 closed=false;calls=[];assert.deepEqual(await s.autoVerify(env),{ok:false,state:'private_control_failed'});
 assert.equal(calls.length,1);await assert.rejects(()=>s.lookup(other,81,env),{sync_type:'public_service_unverified'});
 st=await s.status(env);assert.equal(st.last_check_state,'private_control_failed');assert.equal(st.expires_at,null);assert.equal(lookups,1);
});
test('automatic control authentication failure revokes proof rather than extending it',async()=>{
 const {env}=autoFixture();let failed=false;
 const s=createPublicService({check:async(u)=>{if(failed)throw Object.assign(Error('not exposed'),{sync_type:'service_session_relogin_required'});return u===env.PUBLIC_SERVICE_CONTROL_PRIVATE_URL?{state:'private',code:1303002}:{state:'public',code:0};}});
 assert.equal((await s.autoVerify(env)).ok,true);failed=true;
 assert.deepEqual(await s.autoVerify(env),{ok:false,state:'relogin_required'});assert.equal((await s.status(env)).last_check_state,'relogin_required');
 await assert.rejects(()=>s.lookup(url(456789012),81,env),{sync_type:'public_service_unverified'});
});
test('automatic admin route rejects public calls and caller supplied control profiles; disabled schedule is no-op',async()=>{
 const {env}=autoFixture();env.PRIVATE_API_KEY='test-only-key-abcdefghijklmnopqrstuvwxyz';env.PUBLIC_SERVICE_AUTO_VERIFY='false';
 const w=createWorker(),endpoint='https://example.test/public-service-auto-check';
 assert.equal((await w.fetch(new Request(endpoint,{method:'POST'}),env)).status,401);
 const headers={Authorization:'Bearer '+env.PRIVATE_API_KEY};
 assert.equal((await w.fetch(new Request(endpoint,{headers}),env)).status,405);
 assert.equal((await w.fetch(new Request(endpoint,{method:'POST',headers,body:'{}'}),env)).status,400);
 const a=await w.fetch(new Request(endpoint,{method:'POST',headers}),env);assert.equal(a.status,422);assert.deepEqual(await a.json(),{ok:false,state:'disabled'});
 await w.scheduled({},env,{waitUntil(){assert.fail('disabled cron must not start');}});
});

test('enabled scheduled verification checks only the two fixed control rosters and stores a valid proof',async t=>{
 const {env}=autoFixture();env.PRIVATE_API_KEY='test-only-key-abcdefghijklmnopqrstuvwxyz';
 const m=mock(t,[{path:roster,token:'viewer-old',body:{code:1301002}},
  {path:roster,token:'viewer-old',body:{code:0,data:{characters:[{name_code:3001}]}}}]);
 const w=createWorker();let pending;
 await w.scheduled({},env,{waitUntil(p){pending=p;}});
 assert.ok(pending);await pending;m.done();
 const r=await w.fetch(new Request('https://example.test/public-service-status',{headers:{Authorization:'Bearer '+env.PRIVATE_API_KEY}}),env);
 const b=await r.json();assert.equal(b.state,'verified');assert.equal(b.last_check_state,'verified');assert.equal(b.automatic,true);
});

test('manual viewer relogin invalidates old proof and reseeds viewer KV only',async t=>{
 const {env,data}=fixture();
 env.PUBLIC_SERVICE_ENABLED='true';
 const ownerKey='blablalink-service-session-v1';
 data.set(ownerKey,JSON.stringify({gameToken:'owner-unchanged'}));
 const old=publicServiceEnv(env).env;
 const m=mock(t,[rejected(300001),renewed,allowed,{path:roster,token:'viewer-relogin',body:{code:0,data:{characters:[{name_code:3001}]}}}]);
 assert.equal((await serviceRosterCheck(url(123456789),old,81)).state,'public');
 const s=createPublicService({check:async u=>u===url(345678901)?{state:'private',code:1301002}:{state:'public',code:0},lookup:async()=>({ok:true})});
 const controls={public_profile_url:url(123456789),private_profile_url:url(345678901),area_id:81};
 assert.equal((await s.verify(controls,env)).ok,true);
 env.PUBLIC_BLABLALINK_GAME_TOKEN='viewer-relogin';
 assert.equal((await s.status(env)).state,'verification_required');
 await assert.rejects(()=>s.lookup(url(123456789),81,env),{sync_type:'public_service_unverified'});
 assert.equal((await serviceRosterCheck(url(123456789),publicServiceEnv(env).env,81)).state,'public');
 assert.equal(JSON.parse(data.get(sessionKey)).gameToken,'viewer-relogin');
 assert.equal(JSON.parse(data.get(ownerKey)).gameToken,'owner-unchanged');
 assert.equal((await s.verify(controls,env)).ok,true);
 assert.equal((await s.status(env)).state,'verified');
 m.done();
});
