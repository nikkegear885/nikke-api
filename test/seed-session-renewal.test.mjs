import test from 'node:test';
import assert from 'node:assert/strict';
import {getServiceSession,renewServiceSession} from '../src/legacy-core-v025.mjs';

const setup=()=>{
 const values=new Map(),writes=[];
 const env={SESSION_SEED_LOGIN_MODE:'true',BLABLALINK_GAME_TOKEN:'mock-old-cookie',BLABLALINK_LOGIN_SEED_TOKEN:'mock-original-seed',BLABLALINK_LOGIN_SEED_OPENID:'mock-openid',BLABLALINK_LOGIN_SEED_UID:'mock-uid',BLABLALINK_LOGIN_SEED_CHANNELID:'6',
  BLABLALINK_GAME_OPENID:'mock-openid',BLABLALINK_GAME_UID:'mock-uid',
  BLABLALINK_GAME_GAMEID:'29080',BLABLALINK_GAME_CHANNELID:'6',BLABLALINK_GAME_ADULT_STATUS:'1',
  BLABLALINK_LOGIN_SEED_EXPIRES:String(Math.floor(Date.now()/1000)+3600),
  SERVICE_SESSION_KV:{async get(k){return values.has(k)?JSON.parse(values.get(k)):null;},
   async put(k,v){values.set(k,v);writes.push(JSON.parse(v));}}};
 return {env,values,writes};
};
const response=(token)=>new Response(JSON.stringify({code:0}),{headers:{'Set-Cookie':'game_token='+token+'; Path=/; HttpOnly'}});
test('isolated seed login, reuse, rotation and no stale cookie in login',async t=>{
 const {env,writes}=setup(),requests=[];
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  requests.push({url,options});return response('mock-cookie-'+requests.length);
 });
 const a=await getServiceSession(env);
 assert.equal(a.gameToken,'mock-cookie-1');
 assert.equal((await getServiceSession(env)).gameToken,a.gameToken);
 assert.equal(requests.length,1);
 const b=await renewServiceSession(env,a);
 assert.equal(b.gameToken,'mock-cookie-2');
 assert.equal((await getServiceSession(env)).gameToken,b.gameToken);
 assert.equal(requests.length,2);
 for(const {options} of requests){
  const payload=JSON.parse(options.body);
  assert.equal(payload.game_token,env.BLABLALINK_LOGIN_SEED_TOKEN);
  assert.equal(payload.game_expire_time,Number(env.BLABLALINK_LOGIN_SEED_EXPIRES));
  assert.equal(new Headers(options.headers).has('Cookie'),false);
  assert.equal(options.redirect,'manual');
 }
 assert.equal(writes.length,2);
 assert.ok(writes.every(v=>v.gameToken!==env.BLABLALINK_LOGIN_SEED_TOKEN));
});
test('expired original seed fails closed without network or KV writes',async t=>{
 const {env,writes}=setup();env.BLABLALINK_LOGIN_SEED_EXPIRES='1';
 const f=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network');});
 await assert.rejects(getServiceSession(env),{sync_type:'service_session_relogin_required'});
 assert.equal(f.mock.callCount(),0);assert.equal(writes.length,0);
});
test('failed seed renewal preserves existing verified session',async t=>{
 const {env,writes}=setup();let calls=0;
 t.mock.method(globalThis,'fetch',async()=>++calls===1?response('mock-cookie-good'):new Response(JSON.stringify({code:1,ret:11002,msg:'Inner token is invalid'})));
 const a=await getServiceSession(env);
 await assert.rejects(renewServiceSession(env,a),{sync_type:'service_session_relogin_required'});
 assert.equal(writes.length,1);
 assert.equal((await getServiceSession(env)).gameToken,'mock-cookie-good');
});
test('concurrent first logins in one isolate coalesce',async t=>{
 const {env,writes}=setup();let calls=0;
 t.mock.method(globalThis,'fetch',async()=>{calls++;await new Promise(r=>setTimeout(r,30));return response('mock-cookie-shared');});
 const [a,b]=await Promise.all([getServiceSession(env),getServiceSession(env)]);
 assert.equal(a.gameToken,b.gameToken);assert.equal(calls,1);assert.equal(writes.length,1);
});
test('missing returned cookie cannot seed a session',async t=>{
 const {env,writes}=setup();
 t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({code:0})));
 await assert.rejects(getServiceSession(env),{sync_type:'service_session_refresh_no_cookie'});
 assert.equal(writes.length,0);
});

test('shared KV preserves legacy session and disabled mode does not use seed',async t=>{
 const {env,values,writes}=setup();env.SESSION_SEED_LOGIN_MODE='false';
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return response('mock-cookie-seed');});
 const old=await getServiceSession(env);assert.equal(old.gameToken,'mock-old-cookie');assert.equal(calls,0);
 const legacyBefore=values.get('blablalink-service-session-v1');
 env.SESSION_SEED_LOGIN_MODE='true';const next=await getServiceSession(env);assert.equal(next.gameToken,'mock-cookie-seed');assert.equal(calls,1);
 assert.equal(values.get('blablalink-service-session-v1'),legacyBefore);
 env.SESSION_SEED_LOGIN_MODE='false';assert.equal((await getServiceSession(env)).gameToken,old.gameToken);assert.equal(calls,1);
});
test('different seed identity is rejected before login',async t=>{
 const {env,writes}=setup();env.BLABLALINK_LOGIN_SEED_UID='different';
 const f=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network');});
 await assert.rejects(getServiceSession(env),{sync_type:'service_session_relogin_required'});assert.equal(f.mock.callCount(),0);assert.equal(writes.length,0);
});
