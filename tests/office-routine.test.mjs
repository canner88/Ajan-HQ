import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {createOfficeRoutine,officeIntent,verifiedWorkVisual} from '../shared-src/office-routine.mjs';
import {createOfficeLife} from '../shared-src/office-life.js';
import {OFFICE_STATIONS,ISLANDS,ISLAND_SPINE_WIDTH,stationFootprint} from '../shared-src/office-layout.mjs';
import {ZONES,NEW_FOOTPRINTS} from '../shared-src/office-zone-data.mjs';
import {EXTENSION_FOOTPRINTS} from '../shared-src/office-extension-data.mjs';
import {LIVING_FOOTPRINTS} from '../shared-src/office-living-data.mjs';
import {boxRect} from '../shared-src/walk.mjs';
import {MIN_AGENT_DISTANCE,distance} from '../shared-src/crowd-motion.mjs';
const mem=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
const agent=(id,phase='idle')=>({id,name:id,phase});
test('deterministic individual Turkey-time dayparts, no timers or writes until actual visual routine starts',()=>{
 let now=Date.parse('2026-12-29T06:30:00Z');const storage=mem(),r=createOfficeRoutine({clock:()=>now,storage,seed:'test'}),a=agent('a'),b=agent('b'),zones=['coffee','bistro','library','archive','winter-garden','living','lounge'];
 assert.equal(r.current().daypart,'morning');
 const p=r.plan(a,zones),q=r.plan(b,zones);assert.ok(p&&q);assert.deepEqual(p,r.plan(a,zones));assert.notEqual(p.token,q.token);assert.equal(p.simulated,true);assert.equal(r.metrics().writes,0);
 assert.equal(r.mark(p,'started'),true);assert.equal(r.plan(a,zones),null);assert.equal(r.mark(p,'completed'),false);assert.equal(r.mark(p,'arrived'),true);assert.equal(r.mark(p,'completed'),true);
 const reload=createOfficeRoutine({clock:()=>now,storage,seed:'test'});assert.equal(reload.plan(a,zones),null);assert.equal(reload.inspect(a).marks[0].state,'completed');
 now=Date.parse('2026-12-29T10:30:00Z');assert.equal(reload.current().daypart,'midday');assert.ok(reload.plan(a,zones));
 now=Date.parse('2026-12-29T17:15:00Z');assert.equal(reload.current().daypart,'evening');assert.ok(reload.plan(a,zones));
 assert.equal(reload.metrics().providerCalls,0);assert.equal(reload.metrics().networkCalls,0);
});
test('routine and actual working source are separated; approved intents only',()=>{
 const r=createOfficeRoutine({clock:()=>Date.parse('2026-12-29T06:30:00Z'),storage:null});
 assert.equal(r.plan(agent('worker','working'),['coffee']),null);
 assert.equal(r.plan({...agent('dot'),source:'dot-explicit-lifecycle'},['coffee']),null);
 assert.equal(r.plan(agent('x'),['coffee'],{connected:false}),null);
 assert.equal(officeIntent('read').type,'book');assert.equal(officeIntent('water').type,'plant');assert.equal(officeIntent('bell').solo,false);assert.equal(officeIntent('unknown'),null);assert.equal(officeIntent('__proto__'),null);
 assert.equal(verifiedWorkVisual(agent('x','working'),{connected:false}),null);
 const v=verifiedWorkVisual(agent('x','working'),{connected:true});assert.equal(v.pose,'running');assert.equal(v.specificTask,null);assert.equal(v.taskKindVerified,false);
});
function actualOffice(){
 const scene=new THREE.Scene(),stations=new Map(),obstacles=[];
 const base=[[-6.65,2.95,2.5,.09],[-3.65,2.95,1,.09],[-3.1,4.22,.09,2.55],[3.25,2.95,1.55,.09],[6.8,2.95,2.4,.09],[2.47,4.22,.09,2.55],[4.4,4.4,2.7,.85],[5.9,-4.65,1.5,.7],[-7.15,-4.55,.8,.8],[7.1,-4.5,.8,.8],[3.6,3.62,.57,.57],[5.15,3.62,.57,.57],[-7.18,4.32,.9,.39],[-8,-3.16,.16,4.68],[-8,3.16,.16,4.68],[-4.55,5.44,6.8,.12],[4.55,5.44,6.8,.12]];
 for(let k=0;k<5;k++)base.push([-5.8+k*1.04,-5.13,1,.45]);
 obstacles.push(...base.map(v=>boxRect(...v)),...[...NEW_FOOTPRINTS,...EXTENSION_FOOTPRINTS,...LIVING_FOOTPRINTS].map(f=>boxRect(f.x,f.z,f.w,f.d)));
 for(const island of ISLANDS)obstacles.push(boxRect(island.x,island.z,ISLAND_SPINE_WIDTH,.10));
 for(const station of OFFICE_STATIONS){
  const {role,index,x,z,rotation}=station,g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;scene.add(g);
  const group=new THREE.Group();group.position.z=.87;group.rotation.y=Math.PI;g.add(group);
  const chair=new THREE.Group();chair.position.z=.96;g.add(chair);const fp=stationFootprint(station),chairObstacle=boxRect(fp.chair.x,fp.chair.z,fp.chair.w,fp.chair.d);
  obstacles.push(boxRect(fp.desk.x,fp.desk.z,fp.desk.w,fp.desk.d),chairObstacle);stations.set(role,{role,index,g,actor:{group,b:{}},agent:{id:'a'+index,name:role==='boss'?'boss':'Ajan '+index,phase:'idle'},chairParts:[{mesh:chair,z:.96}],chairObstacle});
 }
 scene.updateMatrixWorld(true);return {scene,stations,obstacles};
}
test('actual living-wing library and garden visit intentions reach real zones, complete safely and return',()=>{
 for(const [type,zone] of [['book','library'],['plant','winter-garden']]){
  const state=actualOffice(),station=[...state.stations.values()][5];let arrival=false,ended=false;
  const life=createOfficeLife({...state,zones:ZONES.filter(z=>z.id===zone),allowSolo:true,permitIdleVisit:()=>false,maxGroups:3,maxMovers:5,applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(members,z,solo,meta)=>{assert.equal(members[0],station);assert.equal(z,zone);assert.equal(solo,true);assert.equal(meta.intent.type,type);assert.equal(meta.intent.simulated,true);arrival=true},onVisitEnd:(members,z,solo,meta)=>{assert.equal(meta.intent.type,type);assert.equal(meta.completed,true);ended=true}});
  assert.equal(life.requestIntent(type,{agentId:station.agent.id}),true);
  for(let i=0;i<1600;i++){life.tick(.1);state.scene.updateMatrixWorld(true);if(ended&&!life.status().roaming)break}
  assert.ok(arrival&&ended&&!life.status().roaming,'unreached '+zone+' '+JSON.stringify({status:life.status(),entries:life.entries()}));
  assert.equal(station.actor.group.parent,station.g);
 }
});
test('automatic routine records arrival and completion only following real physical visit; work preempts pending visit',()=>{
 const state=actualOffice(),storage=mem(),r=createOfficeRoutine({clock:()=>Date.parse('2026-12-29T06:30:00Z'),storage,seed:'fixture'});let completed=false,owner=null;
 const life=createOfficeLife({...state,zones:ZONES,allowSolo:true,routine:r,applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(members,z,solo,meta)=>{assert.equal(meta.intent.source,'routine');assert.equal(solo,true);owner=members[0];assert.equal(r.inspect(owner.agent).marks[0].state,'arrived')},onVisitEnd:(members,z,solo,meta)=>{if(meta.completed){completed=true;assert.equal(r.inspect(owner.agent).marks[0].state,'completed')}}});
 for(let i=0;i<1400;i++){life.tick(.1);if(completed){life.setEnabled(false);if(!life.status().roaming)break}}
 assert.ok(completed);assert.equal(r.metrics().marks,1);assert.equal(r.metrics().providerCalls,0);
 owner.agent.phase='working';assert.equal(life.requestIntent('coffee',{agentId:owner.agent.id}),false);
});
test('meeting bell never fabricates a solo meeting; working and Dot agents excluded',()=>{
 const state=actualOffice(),all=[...state.stations.values()];for(const s of all)s.agent.phase='working';all[5].agent.phase='idle';all[6].agent.phase='idle';all[6].agent.source='dot-explicit-lifecycle';let arrived=false;
 const life=createOfficeLife({...state,zones:ZONES,allowSolo:true,maxGroups:3,maxMovers:5,permitIdleVisit:()=>false,applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(members,z,solo,meta)=>{assert.equal(members.length,2);assert.equal(solo,false);assert.equal(z,'meeting');assert.equal(meta.intent.type,'meeting');arrived=true}});
 assert.equal(life.requestIntent('bell'),true);for(let i=0;i<60;i++)life.tick(.1);assert.equal(life.status().roaming,0);
 for(const st of all)if(st!==all[6]&&st!==all[2])st.agent.phase='idle';for(let i=0;i<1500;i++){life.tick(.1);if(arrived){life.setEnabled(false);if(!life.status().roaming)break}}assert.ok(arrived,JSON.stringify({status:life.status(),entries:life.entries()}));
});
