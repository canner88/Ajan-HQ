import test from 'node:test';
import assert from 'node:assert/strict';
import {dotSnapshot,dotRoster,mergedOfficeAgents,parseDotModelCatalog,dotFingerprint,isDotAgent,DOT_TTL,DOT_HISTORY_TTL} from '../shared-src/dot-coordinator-ui.mjs';
import {officePage,WORKSTATION_CAPACITY} from '../shared-src/office-layout.mjs';
const now=Date.parse('2026-12-29T17:00:00Z'),raw={source:'dot-explicit-lifecycle',status:'connected',observedAt:new Date(now).toISOString(),coordinator:{id:'dot-elif',name:'Elif',phase:'working',role:'Koordinatör'},dispatch:false,agents:[{id:'a'.repeat(24),name:'Ofis geliştirici',phase:'working',role:'Arayüz',task:'Dot ofisi arayüzü',modelId:'agent-model-01'},{id:'b'.repeat(24),name:'Yayın hazırlığı',phase:'completed',role:'Teslim',task:'Paket doğrulandı',modelId:'agent-model-02'}]};
const openBot=Array.from({length:20},(_,i)=>({id:'ob'+i,name:i===0?'boss':'OpenBot '+i,phase:'idle'}));
test('real coordinator and active Dot subagent share the office; Elif manages, OpenBot boss remains reachable, completed subagent panel-only',()=>{
 const snap=dotSnapshot(null,raw,now),roster=mergedOfficeAgents(openBot,snap,new Map());
 assert.equal(snap.status,'connected');assert.equal(snap.agents.length,2);assert.equal(dotRoster(snap).length,2);
 assert.ok(isDotAgent(roster[0]));assert.equal(roster[0].name,'Elif');assert.equal(roster[1].name,'Ofis geliştirici');
 assert.equal(roster.length,22);assert.equal(officePage(roster).boss.name,'Elif');
 const all=[];for(let p=0;p<officePage(roster).total;p++)for(const [role,a] of officePage(roster,p).assignments)if(role!=='boss'&&a)all.push(a.id);
 assert.equal(new Set(all).size,21);assert.ok(openBot.every(a=>all.includes(a.id)));
 assert.equal(officePage(roster).assignments.get('boss').name,'Elif');assert.ok(all.includes(roster[1].id));
 assert.equal(WORKSTATION_CAPACITY,12);assert.ok(!JSON.stringify(snap).includes(raw.agents[0].id));
});
test('stale, failure and unavailable do not leave active Dot phantoms; bounded history',()=>{
 const snapshot=dotSnapshot(null,raw,now);
 for(const s of [dotSnapshot(snapshot,null,now+1),dotSnapshot(null,raw,now+DOT_TTL+1)]){
  assert.equal(s.status,'stale');assert.equal(dotRoster(s).length,0);assert.equal(s.agents.length,2);assert.equal(mergedOfficeAgents(openBot,s).length,20);
 }
 assert.equal(dotSnapshot(snapshot,null,now+DOT_HISTORY_TTL+1).status,'unavailable');
 assert.equal(dotSnapshot(snapshot,{...raw,status:'unavailable'},now).agents.length,0);
 assert.equal(dotSnapshot(snapshot,{...raw,dispatch:true},now).status,'unavailable');
 assert.equal(dotSnapshot(snapshot,{...raw,source:'unknown'},now).status,'unavailable');
 assert.equal(dotSnapshot(snapshot,{...raw,observedAt:new Date(now+10000).toISOString()},now).status,'unavailable');
});
test('sanitized labels and alias isolation, only Dot coordinator can take reserved boss seat',()=>{
 const a={...raw.agents[0],name:'boss',task:'\u0000'+('x'.repeat(150)),prompt:'never persist',result:'private'};
 const snap=dotSnapshot(null,{...raw,agents:[a,{...a,id:'bad'},a]},now);
 assert.equal(snap.agents.length,1);assert.equal(snap.agents[0].name,'Dot alt ajanı');assert.equal(snap.agents[0].task.length,100);assert.ok(!JSON.stringify(snap).includes('never persist'));assert.ok(!JSON.stringify(snap).includes(a.id));
 assert.equal(officePage(mergedOfficeAgents(openBot,snap)).boss.name,'Elif');
});
test('existing verified local avatar metadata is used safely; fallback if absent or invalid',()=>{
 const fit={table:0,keyboard:0,chairBack:0,seat:0,accessories:0,seatY:.4,backZ:1.14,poses:28,sampled:100000};
 const catalog=parseDotModelCatalog({version:1,models:[{id:'agent-model-01',fallbackAvatar:'aisha_formal',height:1.8,geometrySame:false,calibratedFit:fit},{id:'agent-model-02',fallbackAvatar:'sophia_formal',height:1.7,geometrySame:true},{id:'agent-model-03',fallbackAvatar:'leo_smart',height:1.8,geometrySame:false,calibratedFit:{...fit,table:1}}]});
 assert.equal(catalog.size,2);
 const snap=dotSnapshot(null,raw,now),roster=dotRoster(snap,catalog);
 assert.equal(roster[0].profile.avatar,'sophia_formal');
 assert.equal(roster[1].profile.modelId,'agent-model-01');assert.equal(roster[1].profile.modelHeight,1.8);assert.equal(roster[1].profile.modelCalibratedFit.seatY,.4);
 assert.equal(dotRoster(snap,new Map())[1].profile.modelId,undefined);
 assert.notEqual(dotFingerprint(snap,catalog),dotFingerprint(snap,new Map()));
});
