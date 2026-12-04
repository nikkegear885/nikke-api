import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {seedReadiness} from '../src/public-service-v025.mjs';
import {adminAsset} from '../src/public-service-admin-v024.mjs';
const env=()=>({PRIVATE_API_KEY:'mock-admin-key-'.repeat(4),PUBLIC_BLABLALINK_GAME_OPENID:'mock-open',PUBLIC_BLABLALINK_GAME_UID:'mock-uid',PUBLIC_BLABLALINK_GAME_CHANNELID:'6',PUBLIC_BLABLALINK_LOGIN_SEED_TOKEN:'mock-seed-token',PUBLIC_BLABLALINK_LOGIN_SEED_OPENID:'mock-open',PUBLIC_BLABLALINK_LOGIN_SEED_UID:'mock-uid',PUBLIC_BLABLALINK_LOGIN_SEED_CHANNELID:'6',PUBLIC_BLABLALINK_LOGIN_SEED_EXPIRES:String(Math.floor(Date.now()/1000)+86400)});
test('seed readiness validates config without exposing identifiers',()=>{
 const e=env(),s=seedReadiness(e);assert.equal(s.state,'ready_for_live_test');assert.equal(s.enabled,false);
 assert.deepEqual(s.identity_match,{OPENID:true,UID:true,CHANNELID:true});assert.ok(!JSON.stringify(s).includes('mock-'));
 e.PUBLIC_BLABLALINK_LOGIN_SEED_UID='wrong';assert.equal(seedReadiness(e).state,'identity_mismatch');
 e.PUBLIC_BLABLALINK_LOGIN_SEED_UID=e.PUBLIC_BLABLALINK_GAME_UID;e.PUBLIC_BLABLALINK_LOGIN_SEED_EXPIRES='token_expire_time';assert.equal(seedReadiness(e).state,'expiry_invalid');
 e.PUBLIC_BLABLALINK_LOGIN_SEED_EXPIRES='1000000000';assert.equal(seedReadiness(e).state,'expiry_expired');
 delete e.PUBLIC_BLABLALINK_LOGIN_SEED_TOKEN;assert.deepEqual(seedReadiness(e).missing,['TOKEN']);
});
test('seed status requires admin and has no writes or upstream traffic',async t=>{
 const e=env();e.SERVICE_SESSION_KV={get(){throw Error('unexpected read');},put(){throw Error('unexpected write');}};
 const f=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network');});
 const url='https://test.invalid/public-service-seed-status';
 assert.equal((await worker.fetch(new Request(url),e)).status,401);
 const headers={Authorization:'Bearer '+e.PRIVATE_API_KEY};
 const r=await worker.fetch(new Request(url,{headers}),e);
 assert.equal(r.status,200);assert.equal((await r.json()).state,'ready_for_live_test');assert.equal(f.mock.callCount(),0);
 assert.equal((await worker.fetch(new Request(url,{headers,method:'POST'}),e)).status,405);
});
test('admin assets contain the readiness control and valid javascript',async()=>{
 assert.match(await adminAsset('/public-service-admin','GET').text(),/id="seedStatus"/);
 const js=await adminAsset('/public-service-admin.js','GET').text();
 assert.match(js,/public-service-seed-status/);assert.doesNotThrow(()=>new Function(js));
});
