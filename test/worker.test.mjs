import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../src/worker.mjs';
const key='test-only-key-abcdefghijklmnopqrstuvwxyz';
const env={PRIVATE_API_KEY:key,OWNER_PROFILE_URL:'https://www.blablalink.com/user?openid=YWJj'};
function req(path,body,token=key){return new Request('https://example.test'+path,{
 method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
 ...(body===undefined?{}:{body:JSON.stringify(body)})});}
const stub={async fetch(r){const b=await r.json();assert.equal(b.profile_url,env.OWNER_PROFILE_URL);
 return Response.json({ok:true,character_count:1,ownedNames:['A'],updates:[{name:'A'}],checked_area:83});}};
const worker=createWorker(stub);
test('fails closed without configured secret',async()=>assert.equal((await worker.fetch(req('/health'),{})).status,503));
test('rejects wrong or absent bearer key',async()=>{
 assert.equal((await worker.fetch(req('/health',undefined,'wrong'),env)).status,401);
 assert.equal((await worker.fetch(new Request('https://example.test/health'),env)).status,401);
});
test('authenticated health does not expose secrets',async()=>{
 const r=await worker.fetch(req('/health'),env);assert.equal(r.status,200);
 const b=await r.json();assert.equal(b.owner_configured,true);assert.equal(JSON.stringify(b).includes(key),false);
 assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
});
test('blocks other profile and unknown routes',async()=>{
 assert.equal((await worker.fetch(req('/sync-preview',{profile_url:'https://example.test'}),env)).status,400);
 assert.equal((await worker.fetch(req('/sync',{}),env)).status,404);
 assert.equal((await worker.fetch(req('/verify',{}),env)).status,404);
 assert.equal((await worker.fetch(req('/sync-preview',{area_id:999}),env)).status,400);
});
test('requires configured owner',async()=>assert.equal((await worker.fetch(req('/sync-preview',{}),{PRIVATE_API_KEY:key})).status,503));
test('only returns read-only preview',async()=>{
 const r=await worker.fetch(req('/sync-preview',{area_id:83}),env);assert.equal(r.status,200);
 const b=await r.json();assert.equal(b.apply_allowed,false);assert.equal(b.overload_options_verified,false);assert.equal(b.roster_complete,true);
});
test('returns no upstream message or credentials',async()=>{
 const w=createWorker({async fetch(){return Response.json({ok:false,sync_type:'details_api_error',message:key},{status:502});}});
 const r=await w.fetch(req('/sync-preview',{}),env);assert.equal(r.status,502);assert.equal(JSON.stringify(await r.json()).includes(key),false);
});
test('rejects oversized body',async()=>assert.equal((await worker.fetch(req('/sync-preview',{area_id:'x'.repeat(2000)}),env)).status,413));

test('diagnostics remain owner-only and cannot enable applying data',async()=>{
 const w=createWorker({async fetch(){return Response.json({ok:true,character_count:1,ownedNames:[],diagnostics:{unknown_roster_codes:['1234'],equipment_schema_fields:['head_equip_tier: number']}});}});
 const denied=await w.fetch(req('/sync-preview',{},'wrong'),env);assert.equal(denied.status,401);
 const r=await w.fetch(req('/sync-preview',{}),env);const b=await r.json();assert.equal(b.apply_allowed,false);assert.deepEqual(b.diagnostics.unknown_roster_codes,['1234']);
});

test('authenticated health reports missing secret names only',async()=>{
 const r=await worker.fetch(req('/health'),{...env,BLABLALINK_GAME_TOKEN:'example-value-not-to-display'});
 const b=await r.json();assert.equal(b.session_secrets_missing.length,5);assert.ok(!b.session_secrets_missing.includes('BLABLALINK_GAME_TOKEN'));assert.ok(!JSON.stringify(b).includes('example-value-not-to-display'));
});

import {readOptionIds,summarizeOptionIds} from '../src/diagnostic-data-v018.mjs';
test('option IDs retain exact positions and distinguish zero from missing',()=>{
 const p=readOptionIds({head_equip_option1_id:1001001,head_equip_option2_id:0,head_equip_option3_id:1009001,arm_equip_option1_id:-1});
 assert.deepEqual(p.head,[1001001,0,1009001]);assert.deepEqual(p.arm,[null,null,null]);
 const s=summarizeOptionIds([{name:'A',name_code:'1',parts:p}]);assert.equal(s.positive_option_slots,2);assert.equal(s.zero_option_slots,1);assert.equal(s.missing_option_slots,9);assert.deepEqual(s.distinct_positive_option_ids,[1001001,1009001]);
});

import {collectEffects,summarizeEffects} from '../src/diagnostic-data-v018.mjs';
test('collects live effect values without inferring labels or scaling and detects conflicts',()=>{
 const s=new Map(),c=new Set();const rows=[{parts:{head:[7000514,7000511,0]}}];
 collectEffects([{id:7000514,function_details:[{function_type:'StatAtk',function_value:1052,secret:'ignore'}]}],s,c);
 let out=summarizeEffects(rows,s,c);assert.equal(out.state_effect_ids_resolved,1);assert.deepEqual(out.state_effect_ids_missing,[7000511]);assert.deepEqual(out.state_effect_groups[0].first.functions,[{type:'StatAtk',value:1052}]);
 collectEffects([{id:7000514,function_details:[{function_type:'StatAtk',function_value:999}]}],s,c);
 out=summarizeEffects(rows,s,c);assert.equal(out.state_effect_ids_resolved,0);assert.deepEqual(out.state_effect_ids_conflicting,[7000514]);
});

import {inspectEffectRows} from '../src/diagnostic-data-v018.mjs';
test('effect diagnostics preserve numeric structure and redact sensitive fields',()=>{
 const schema=new Set(),samples=[];
 inspectEffectRows([{state_effect_id:7000503,functions:[{function_type:'StatAtk',value:1052,token:'secret-value',description:'free text'}],openid:1234}],schema,samples);
 assert.equal(samples[0].state_effect_id,7000503);assert.equal(samples[0].functions[0].value,1052);assert.equal(samples[0].functions[0].function_type,'StatAtk');
 assert.ok(!JSON.stringify(samples).includes('secret-value'));assert.ok(!JSON.stringify(samples).includes('openid'));assert.ok(!JSON.stringify(samples).includes('free text'));assert.ok([...schema].includes('state_effects[].functions[].value: number'));
});

test('joins decimal-string effect IDs with numeric gear IDs from the live response',()=>{
 const store=new Map(),conflicts=new Set();
 collectEffects([{id:'7000814',function_details:[{function_type:'StatAtk',function_value:1393,level:14,function_value_type:'Percent'}]},{id:'7000712',function_details:[{function_type:'StatAmmoLoad',function_value:7304,level:12}]},{id:'7000814x',function_details:[{function_type:'StatAtk',function_value:0}]}],store,conflicts);
 const out=summarizeEffects([{parts:{head:[7000814,7000712,0],arm:[7000814,0,0]}}],store,conflicts);
 assert.equal(out.state_effect_ids_resolved,2);assert.equal(out.state_effect_ids_expected,2);assert.equal(out.state_effect_mapped_slots,3);assert.equal(out.state_effect_mapping_complete,true);assert.deepEqual(out.state_effect_ids_missing,[]);assert.equal(store.get(7000814)[0].value,1393);assert.equal(store.get(7000814)[0].level,14);assert.equal(store.size,2);
});

test('health verifies the deployed effect decoder using a live-shaped fixture',async()=>{const r=await worker.fetch(req('/health'),env);const b=await r.json();assert.equal(b.effect_decoder_revision,'0.1.8-overload-preview');assert.equal(b.effect_decoder_selftest,true);});

import {decodeOverloadSlot,buildOverloadPreview} from '../src/diagnostic-data-v018.mjs';
test('decodes nine live effect types and signed reductions without inventing lock data',()=>{
 const fixtures=[
 [7000503,'IncElementDmg',1234,'Percent',3,'ele',12.34],
 [7000601,'StatAccuracyCircle',-477,'Percent',1,'hit',4.77],
 [7000715,'StatAmmoLoad',8537,'Percent',15,'ammo',85.37],
 [7000815,'StatAtk',1463,'Percent',15,'atk',14.63],
 [7000915,'StatChargeDamage',1463,'Integer',15,'cdmg',14.63],
 [7001015,'StatChargeTime',-609,'Percent',15,'cspd',6.09],
 [7001115,'StatCritical',707,'Integer',15,'crit',7.07],
 [7001215,'StatCriticalDamage',2036,'Integer',15,'critd',20.36],
 [7001314,'StatDef',1393,'Percent',14,'def',13.93]];
 const s=new Map(),c=new Set();
 collectEffects(fixtures.map(([id,type,value,unit,level])=>({id:String(id),function_details:[{function_type:type,function_value:value,function_value_type:unit,level}]})),s,c);
 for(const [id,type,value,unit,level,key,percent] of fixtures){
   const row=decodeOverloadSlot(id,s,c);assert.equal(row.status,'decoded');assert.equal(row.percent,percent);assert.equal(row.tier,level);assert.equal(row.key,key);assert.equal(row.raw_value,value);assert.equal('lock' in row,false);
 }
 assert.equal(decodeOverloadSlot(0,s,c).status,'empty');assert.equal(decodeOverloadSlot(null,s,c).status,'missing');
 assert.equal(decodeOverloadSlot(7000801,s,c).status,'unresolved');
 const d=buildOverloadPreview([{name:'A',name_code:'1',parts:{head:[7000815,0,7000601]}}],s,c);
 assert.equal(d.diagnostics.overload_decoded_slots,2);assert.equal(d.diagnostics.overload_empty_slots,1);assert.equal(d.diagnostics.overload_conversion_complete,true);
 assert.equal(d.decodedByCode.get('1').head[2].line,3);
 const d2=buildOverloadPreview([{name_code:'2',parts:{head:[7000815,null,7000801]}}],s,c);assert.equal(d2.diagnostics.overload_conversion_complete,false);
 c.add(7000815);assert.equal(decodeOverloadSlot(7000815,s,c).status,'unresolved');
});

test('public connection assets are static, isolated, and do not expose owner credentials',async()=>{
 for(const path of ['/connect','/connect.js','/connect.css']){
  const r=await worker.fetch(new Request('https://example.test'+path),env);
  assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);assert.match(r.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
  const body=await r.text();assert.equal(body.includes(key),false);assert.equal(body.includes(env.OWNER_PROFILE_URL),false);
 }
 assert.equal((await worker.fetch(new Request('https://example.test/connect',{method:'POST'}),env)).status,405);
 assert.equal((await worker.fetch(new Request('https://example.test/sync-preview',{method:'POST',body:'{}'}),env)).status,401);
});

import {localPartialApplyEligible} from '../src/worker.mjs';
test('only complete JP data can authorize explicit local partial update; full apply remains disabled',()=>{
 const make=()=>({ok:true,area_id:81,character_count:2,detail_count:2,updates:[{name:'A'}],ownedNames:['A'],unresolved:[{name_code:'5189'}],diagnostics:{effect_decoder_revision:'0.1.8-overload-preview',overload_conversion_complete:true,overload_missing_slots:0,overload_unresolved_slots:0,roster_unique_code_count:2,detail_unique_code_count:2,overload_decoded_slots:8,overload_empty_slots:16,unknown_roster_codes:['5189'],overload_unresolved_ids:[],missing_detail_codes:[],unexpected_detail_codes:[],duplicate_detail_codes:[],state_effect_ids_missing:[],state_effect_ids_conflicting:[]}});
 assert.equal(localPartialApplyEligible(make()),true);
 for(const edit of [p=>p.area_id=83,p=>p.diagnostics.overload_conversion_complete=false,p=>p.diagnostics.overload_missing_slots=1,p=>p.diagnostics.duplicate_detail_codes=['1'],p=>p.diagnostics.unknown_roster_codes=[],p=>p.updates=[],p=>p.diagnostics.overload_decoded_slots=1]){
  const p=make();edit(p);assert.equal(localPartialApplyEligible(p),false);
 }
});

import {normalizePublicURL} from '../src/public-sync-v025.mjs';
import {anonymousPublicPreview} from '../src/legacy-core-v025.mjs';
const publicURL='https://www.blablalink.com/user?openid='+encodeURIComponent(btoa('29080-123456789'));
const betaEnv={PUBLIC_SYNC_LIMITER:{async limit(){return {success:true}}},PUBLIC_SYNC_GLOBAL_LIMITER:{async limit(){return {success:true}}}};
function pubreq(body,origin='https://nikkegear885.github.io'){return new Request('https://example.test/public-sync-preview',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)});}
test('public route rejects malformed profiles, wrong origin, missing rate limiter and incomplete data',async()=>{
 let called=0;const w=createWorker(stub,async()=>{called++;return {ok:false};});
 assert.equal(normalizePublicURL(publicURL),publicURL);
 assert.equal(normalizePublicURL('https://evil.example/user?openid=abc'),null);
 assert.equal((await w.fetch(pubreq({profile_url:publicURL},'https://evil.example'),betaEnv)).status,403);
 assert.equal((await w.fetch(pubreq({profile_url:publicURL}),{})).status,503);
 assert.equal((await w.fetch(pubreq({profile_url:publicURL,token:'x'}),betaEnv)).status,400);
 assert.equal((await w.fetch(pubreq({profile_url:publicURL}),{...betaEnv,PUBLIC_SYNC_LIMITER:{async limit(){return {success:false}}}})).status,429);
 assert.equal(called,0);
 assert.equal((await w.fetch(pubreq({profile_url:publicURL}),betaEnv)).status,422);assert.equal(called,1);
});
test('public upstream token rejection never uses cookies or attempts credential renewal',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
 globalThis.fetch=async(url,opts)=>{calls++;assert.equal(new Headers(opts.headers).has('Cookie'),false);assert.equal(new Headers(opts.headers).has('Authorization'),false);
 if(calls===1)return Response.json({code:0,data:{info:{intl_openid:'29080-123456789'}}});
 return Response.json({code:300001,msg:'denied'});};
 await assert.rejects(()=>anonymousPublicPreview(publicURL,81));assert.equal(calls,2);
 }finally{globalThis.fetch=original;}
});

test('public diagnostics distinguish authentication rejection and roster absence without exposing messages',async()=>{
 const w=createWorker(stub,async()=>{const e=new Error('private upstream text');e.sync_type='service_session_expired';e.areas_checked=[{area_id:81,http_status:200,code:300001,msg:'secret'}];throw e;});
 const r=await w.fetch(pubreq({profile_url:publicURL,area_id:81}),betaEnv);const p=await r.json();assert.equal(p.error,'official_auth_required');assert.deepEqual(p.checks,[{area_id:81,http_status:200,code:300001}]);assert.ok(!JSON.stringify(p).includes('secret'));
 const other=createWorker(stub,async()=>{const e=new Error('private');e.sync_type='selected_area_roster_missing';e.areas_checked=[{area_id:81,http_status:200,code:0,msg:'private'}];throw e;});
 const p2=await (await other.fetch(pubreq({profile_url:publicURL,area_id:81}),betaEnv)).json();assert.equal(p2.error,'public_roster_unavailable');assert.ok(!JSON.stringify(p2).includes('private'));
});

import {pilotAllowed,createPublicHandler} from '../src/public-sync-v025.mjs';
test('owner public pilot expires, is exact-profile-only, and cannot authorize other regions',()=>{
 const now=Date.parse('2026-12-04T00:00:00+09:00'),e={OWNER_PROFILE_URL:publicURL,PUBLIC_OWNER_PILOT_ENABLED:'true',PUBLIC_OWNER_PILOT_UNTIL:'2026-12-05T00:00:00+09:00'};
 assert.equal(pilotAllowed(e,publicURL,81,now),true);assert.equal(pilotAllowed(e,publicURL,undefined,now),true);
 assert.equal(pilotAllowed(e,publicURL,83,now),false);assert.equal(pilotAllowed(e,publicURL+'x',81,now),false);assert.equal(pilotAllowed(e,publicURL,81,now+86400000),false);assert.equal(pilotAllowed({...e,PUBLIC_OWNER_PILOT_ENABLED:'false'},publicURL,81,now),false);assert.equal(pilotAllowed({...e,PUBLIC_OWNER_PILOT_UNTIL:'2030-01-01'},publicURL,81,now),false);
});
test('owner pilot never invokes authenticated lookup for arbitrary submitted profiles',async()=>{
 let privateCalls=0,anonymousCalls=0;
 const handler=createPublicHandler(()=>false,async()=>{anonymousCalls++;return {ok:false};},async()=>{privateCalls++;return {ok:true,area_id:81};});
 const e={...betaEnv,OWNER_PROFILE_URL:publicURL,PUBLIC_OWNER_PILOT_ENABLED:'true',PUBLIC_OWNER_PILOT_UNTIL:new Date(Date.now()+3600000).toISOString()};
 const other='https://www.blablalink.com/user?openid='+encodeURIComponent(btoa('29080-987654321'));
 await handler(pubreq({profile_url:other,area_id:81}),e);assert.equal(privateCalls,0);assert.equal(anonymousCalls,1);
 await handler(pubreq({profile_url:publicURL,area_id:81}),e);assert.equal(privateCalls,1);assert.equal(anonymousCalls,1);
 await handler(pubreq({profile_url:publicURL,area_id:83}),e);assert.equal(privateCalls,1);assert.equal(anonymousCalls,2);
});

import {publicVisibilityProbe} from '../src/legacy-core-v025.mjs';
test('visibility probe retains only allowed schema and small enums, not profile or credentials',()=>{
 const p=publicVisibilityProbe({info:{openid:'private-id',username:'private-name',remark:'private-text',game:{show_nikkes:1,privacy:{visible:true,token:'secret'},details:{public_text:'not returned',score:100}}}});
 assert.ok(p.schema.includes('info.game.show_nikkes'));
 assert.ok(p.flags.some(x=>x.field==='info.game.show_nikkes'&&x.values[0]===1));
 assert.ok(p.flags.some(x=>x.field==='info.game.privacy.visible'&&x.values[0]===true));
 for(const bad of ['private-id','private-name','private-text','secret','not returned','openid','token'])assert.ok(!JSON.stringify(p).includes(bad));
});

import {publicServiceEnv,createPublicService} from '../src/public-service-v025.mjs';
test('public viewer session isolation and live proof gate',async()=>{
 const url=n=>'https://www.blablalink.com/user?openid='+encodeURIComponent(btoa('29080-'+n));
 const data=new Map();const kv={async get(k){return data.has(k)?JSON.parse(data.get(k)):null},async put(k,v){data.set(k,v)}};
 const e={OWNER_PROFILE_URL:url(123456789),PUBLIC_SERVICE_PROFILE_URL:url(234567890),SERVICE_SESSION_KV:kv,BLABLALINK_GAME_OPENID:'owner-open',BLABLALINK_GAME_UID:'owner-uid'};
 for(const k of ['GAME_TOKEN','GAME_OPENID','GAME_UID','GAME_ADULT_STATUS','GAME_CHANNELID','GAME_GAMEID'])e['PUBLIC_BLABLALINK_'+k]='viewer-'+k;
 const isolated=publicServiceEnv(e);assert.notEqual(isolated.env.BLABLALINK_GAME_OPENID,e.BLABLALINK_GAME_OPENID);await isolated.env.SERVICE_SESSION_KV.put('session',JSON.stringify({x:1}));assert.ok(data.has('public-viewer-v1:session'));assert.ok(!data.has('session'));
 assert.throws(()=>publicServiceEnv({...e,PUBLIC_BLABLALINK_GAME_OPENID:e.BLABLALINK_GAME_OPENID}));
 let calls=0;const s=createPublicService({check:async(u,env,area)=>({state:u===url(345678901)?'private':'public',code:u===url(345678901)?1301002:0}),lookup:async()=>{calls++;return {ok:true}}});
 await assert.rejects(()=>s.lookup(url(123456789),81,e));assert.equal(calls,0);
 const proof=await s.verify({public_profile_url:url(123456789),private_profile_url:url(345678901),area_id:81},e);assert.equal(proof.ok,true);await s.lookup(url(123456789),81,e);assert.equal(calls,1);
 await assert.rejects(()=>s.lookup(url(234567890),81,e));await assert.rejects(()=>s.lookup(url(123456789),81,{...e,PUBLIC_BLABLALINK_GAME_TOKEN:'changed'}));assert.equal(calls,1);
 const bad=await s.verify({public_profile_url:url(123456789),private_profile_url:url(456789012),area_id:81},e);assert.equal(bad.ok,false);await assert.rejects(()=>s.lookup(url(123456789),81,e));
});
test('private upstream responses never return roster or details',async()=>{
 const w=createWorker(stub,async()=>{const e=Object.assign(new Error('hidden'),{sync_type:'private_roster'});throw e;});const r=await w.fetch(pubreq({profile_url:publicURL}),betaEnv);assert.equal(r.status,403);assert.deepEqual(await r.json(),{ok:false,error:'private_roster'});
 assert.equal((await w.fetch(req('/public-service-check',{},'wrong'),env)).status,401);
});

test('same owner can be checked in both privacy states before general release',async()=>{
 const url=n=>'https://www.blablalink.com/user?openid='+encodeURIComponent(btoa('29080-'+n));const data=new Map();const kv={async get(k){return data.has(k)?JSON.parse(data.get(k)):null},async put(k,v){data.set(k,v)}};
 const e={OWNER_PROFILE_URL:url(123456789),PUBLIC_SERVICE_PROFILE_URL:url(234567890),SERVICE_SESSION_KV:kv,BLABLALINK_GAME_OPENID:'owner-open',BLABLALINK_GAME_UID:'owner-uid'};for(const k of ['GAME_TOKEN','GAME_OPENID','GAME_UID','GAME_ADULT_STATUS','GAME_CHANNELID','GAME_GAMEID'])e['PUBLIC_BLABLALINK_'+k]='viewer-'+k;
 let hidden=true;const s=createPublicService({check:async()=>({state:hidden?'private':'public',code:hidden?1301002:0}),lookup:async()=>({ok:true})});const p={profile_url:e.OWNER_PROFILE_URL,area_id:81};await assert.rejects(()=>s.verify({...p,phase:'public'},e));assert.equal((await s.verify({...p,phase:'private'},e)).ok,true);await assert.rejects(()=>s.lookup(p.profile_url,81,e));hidden=false;assert.equal((await s.verify({...p,phase:'public'},e)).verified,true);assert.equal((await s.lookup(p.profile_url,81,e)).ok,true);
});
test('public admin shell contains no credentials and its operation is authenticated',async()=>{const r=await worker.fetch(new Request('https://example.test/public-service-admin'),env);assert.equal(r.status,200);assert.ok(!(await r.text()).includes(key));assert.equal((await worker.fetch(req('/public-service-check',{},'wrong'),env)).status,401);});

import {readPublicLevels} from '../src/legacy-core-v025.mjs';
import {sanitizePublicLevels} from '../src/public-sync-v025.mjs';
test('outpost values obey separate visibility and only allow selected-region level fields',()=>{
 const info={http_status:200,code:0,data:{outpost_info:{synchro_level:703,outpost_battle_level:747,campaign:'not exposed',secret:'not exposed'}}};
 assert.deepEqual(readPublicLevels(info,81),{area_id:81,synchro_level:703,outpost_battle_level:747,status:'available'});
 assert.equal(readPublicLevels({...info,code:1301002},81).status,'private');assert.equal(readPublicLevels({...info,code:1303002},81).synchro_level,null);assert.equal(readPublicLevels({...info,http_status:403},81).outpost_battle_level,null);
 assert.equal(readPublicLevels({...info,data:{outpost_info:{synchro_level:'703',outpost_battle_level:900}}},81).status,'unavailable');
 const levels=readPublicLevels(info,81);assert.deepEqual(sanitizePublicLevels({area_id:81,levels}),levels);assert.equal(sanitizePublicLevels({area_id:83,levels}).synchro_level,null);assert.equal(sanitizePublicLevels({area_id:81,levels:{...levels,status:'private'}}).outpost_battle_level,null);
});

test('public catalog revision contains only static metadata and requires no account session',async()=>{const r=await worker.fetch(new Request('https://example.test/catalog-version'),{});assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,revision:'20261204-209',character_count:209});assert.equal((await worker.fetch(new Request('https://example.test/catalog-version',{method:'POST'}),{})).status,405);});

test('public API enforces all five explicit areas, never returns another area, and preserves multiple-area choices',async()=>{
 const calls=[];
 const handler=createPublicHandler(()=>true,async(url,area)=>{
  calls.push(area);
  if(area===undefined)throw Object.assign(Error('multiple'),{sync_type:'multiple_rosters',candidates:[{area_id:81,character_count:12},{area_id:83,character_count:24},{area_id:99,character_count:3}]});
  return {ok:true,area_id:area,character_count:1,detail_count:1,ownedNames:['라피'],updates:[{name:'라피',name_code:'3001',parts:{}}],unresolved:[],diagnostics:{},levels:{area_id:area,status:'available',synchro_level:200+area,outpost_battle_level:100+area}};
 });
 for(const area of [81,82,83,84,85]){
  const res=await handler(pubreq({profile_url:publicURL,area_id:area}),betaEnv);assert.equal(res.status,200);
  const b=await res.json();assert.equal(b.area_id,area);assert.equal(b.levels.synchro_level,200+area);assert.equal(b.levels.area_id,area);
 }
 const auto=await handler(pubreq({profile_url:publicURL}),betaEnv);assert.equal(auto.status,409);assert.deepEqual((await auto.json()).candidates,[{area_id:81,character_count:12},{area_id:83,character_count:24}]);
 assert.equal((await handler(pubreq({profile_url:publicURL,area_id:99}),betaEnv)).status,400);assert.deepEqual(calls,[81,82,83,84,85,undefined]);
 const wrong=createPublicHandler(()=>true,async()=>({area_id:81}));
 const res=await wrong(pubreq({profile_url:publicURL,area_id:83}),betaEnv);assert.equal(res.status,422);assert.deepEqual(await res.json(),{ok:false,error:'selected_area_mismatch'});
});
test('concurrent synthetic callers are rejected before upstream lookup when configured per-IP or shared allowance is exhausted',async()=>{
 const limiter=max=>{const counts=new Map();return {async limit({key}){const n=(counts.get(key)||0)+1;counts.set(key,n);return {success:n<=max};}};};
 let upstreamCalls=0;
 const handler=createPublicHandler(()=>true,async()=>{upstreamCalls++;return {ok:true,area_id:81,character_count:1,detail_count:1,ownedNames:['라피'],updates:[],unresolved:[],diagnostics:{}};});
 const e={PUBLIC_SYNC_LIMITER:limiter(3),PUBLIC_SYNC_GLOBAL_LIMITER:limiter(12)};
 const responses=await Promise.all(Array.from({length:24},(_,i)=>handler(new Request('https://example.test/public-sync-preview',{method:'POST',headers:{Origin:'https://nikkegear885.github.io','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.'+(1+Math.floor(i/4))},body:JSON.stringify({profile_url:publicURL,area_id:81})}),e)));
 assert.equal(responses.filter(x=>x.status===200).length,12);assert.equal(responses.filter(x=>x.status===429).length,12);assert.equal(upstreamCalls,12);
});
