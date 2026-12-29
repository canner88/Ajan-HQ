import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {createOfficeLife} from '../shared-src/office-life.js';
import {OFFICE_STATIONS,ISLANDS,ISLAND_SPINE_WIDTH,stationFootprint} from '../shared-src/office-layout.mjs';
import {ZONES,NEW_FOOTPRINTS} from '../shared-src/office-zone-data.mjs';
import {EXTENSION_FOOTPRINTS} from '../shared-src/office-extension-data.mjs';
import {boxRect} from '../shared-src/walk.mjs';
import {MIN_AGENT_DISTANCE,distance} from '../shared-src/crowd-motion.mjs';
function actualTopology(){
 const scene=new THREE.Scene(),stations=new Map(),obstacles=[];
 const base=[[-6.65,2.95,2.5,.09],[-3.65,2.95,1,.09],[-3.1,4.22,.09,2.55],[3.25,2.95,1.55,.09],[6.8,2.95,2.4,.09],[2.47,4.22,.09,2.55],[4.4,4.4,2.7,.85],[5.9,-4.65,1.5,.7],[-7.15,-4.55,.8,.8],[7.1,-4.5,.8,.8],[3.6,3.62,.57,.57],[5.15,3.62,.57,.57],[-7.18,4.32,.9,.39],[-8,-3.16,.16,4.68],[-8,3.16,.16,4.68]];
 for(let k=0;k<5;k++)base.push([-5.8+k*1.04,-5.13,1,.45]);
 obstacles.push(...base.map(v=>boxRect(...v)),...NEW_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)),...EXTENSION_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)));
 for(const island of ISLANDS)obstacles.push(boxRect(island.x,island.z,ISLAND_SPINE_WIDTH,.10));
 for(const station of OFFICE_STATIONS){
  const {role,index,x,z,rotation}=station,g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;scene.add(g);
  const group=new THREE.Group();group.position.z=.87;group.rotation.y=Math.PI;g.add(group);
  const chair=new THREE.Group();chair.position.z=.96;g.add(chair);const fp=stationFootprint(station),chairObstacle=boxRect(fp.chair.x,fp.chair.z,fp.chair.w,fp.chair.d);
  obstacles.push(boxRect(fp.desk.x,fp.desk.z,fp.desk.w,fp.desk.d),chairObstacle);
  stations.set(role,{role,index,g,actor:{group,b:{}},agent:{id:'a'+index,name:role==='boss'?'boss':'Ajan '+index,phase:'idle'},chairParts:[{mesh:chair,z:.96}],chairObstacle});
 }
 scene.updateMatrixWorld(true);return {scene,stations,obstacles};
}
test('actual shared-office topology supports independent concurrent groups, separated bodies and safe preemption/return',()=>{
 const {scene,stations,obstacles}=actualTopology(),all=[...stations.values()],arrivals=new Map(),ends=new Map();
 const initiallyWorking=all[2],dot=all[4];initiallyWorking.agent.phase='working';dot.agent.source='dot-explicit-lifecycle';dot.agent.name='Elif';
 let connected=true,peakWalking=0,peakGroups=0,peakMovers=0,worker=null,returned=false,postPreempt=false,minDistance=Infinity;
 const sim=createOfficeLife({scene,stations,obstacles,zones:ZONES,maxGroups:3,maxMovers:5,spawnInterval:2.5,allowSolo:true,preferSolo:s=>s.index%3===0,active:()=>connected,applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(members,zone,solo,meta)=>{assert.ok(meta.groupId);assert.ok(!arrivals.has(meta.groupId));arrivals.set(meta.groupId,{zone,solo})},onVisitEnd:(members,zone,solo,meta)=>{assert.ok(meta.groupId);assert.ok(!ends.has(meta.groupId));ends.set(meta.groupId,{zone,completed:meta.completed})}});
 for(let i=0;i<3000;i++){
  sim.tick(.1);scene.updateMatrixWorld(true);const status=sim.status(),entries=sim.entries(),active=status.groups.flatMap(g=>g.memberIds);
  peakWalking=Math.max(peakWalking,status.walking);peakGroups=Math.max(peakGroups,status.groups.length);peakMovers=Math.max(peakMovers,status.roaming);
  assert.ok(status.groups.length<=3&&status.roaming<=5);
  assert.equal(new Set(status.groups.map(g=>g.zone)).size,status.groups.length,'duplicate zone reservation');
  assert.equal(new Set(active).size,active.length,'agent assigned twice');
  assert.ok(!active.includes(initiallyWorking.agent.id));assert.ok(!active.includes(dot.agent.id));
  for(let a=0;a<entries.length;a++)for(let b=a+1;b<entries.length;b++){const d=distance(entries[a].position,entries[b].position);minDistance=Math.min(minDistance,d);assert.ok(d>=MIN_AGENT_DISTANCE-1e-6,'overlap '+JSON.stringify([entries[a],entries[b],d]))}
  if(!worker&&peakWalking>=3&&arrivals.size>=1){const moving=entries.find(e=>e.state==='outbound'||e.state==='social');if(moving){worker=stations.get(moving.role);worker.agent.phase='working'}}
  if(worker&&!postPreempt&&!sim.hasVisit(worker)){postPreempt=true;connected=false}
  if(postPreempt){assert.ok(!sim.hasVisit(worker),'working agent roamed after preemption');if(status.roaming===0){returned=true;break}}
 }
 assert.ok(peakWalking>=3,'fewer than 3 simultaneous walkers '+JSON.stringify({peakWalking,peakGroups,peakMovers,status:sim.status()}));
 assert.ok(peakGroups>=2&&peakMovers>=3);assert.ok(worker&&postPreempt,'actual work did not preempt and reseat agent');assert.ok(returned,'groups did not safely return '+JSON.stringify({status:sim.status(),entries:sim.entries()}));
 assert.ok(arrivals.size>=1);assert.ok(ends.size>=2);assert.ok([...ends.values()].some(x=>!x.completed),'aborted visit incorrectly counted as completed');
 for(const s of all){assert.equal(s.actor.group.parent,s.g);assert.equal(s.chairParts[0].mesh.position.z,.96)}
 console.log(JSON.stringify({peakWalking,peakGroups,peakMovers,minDistance,arrivals:arrivals.size,ends:ends.size,returned}));
});

test('multiple independent solo groups finish naturally with isolated completion callbacks; no phantom work',()=>{
 const {scene,stations,obstacles}=actualTopology();const starts=new Set(),ends=new Map();let peak=0,done=false,returned=false;
 const sim=createOfficeLife({scene,stations,obstacles,zones:ZONES,maxGroups:3,maxMovers:4,spawnInterval:2.5,allowSolo:true,preferSolo:()=>true,applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(members,zone,solo,m)=>{assert.equal(solo,true);assert.equal(members.length,1);assert.ok(!starts.has(m.groupId));starts.add(m.groupId)},onVisitEnd:(members,zone,solo,m)=>{assert.ok(!ends.has(m.groupId));if(m.completed)assert.ok(starts.has(m.groupId));ends.set(m.groupId,m.completed)}});
 for(let i=0;i<2400;i++){sim.tick(.1);scene.updateMatrixWorld(true);const status=sim.status(),entries=sim.entries();peak=Math.max(peak,status.groups.length);for(let a=0;a<entries.length;a++)for(let b=a+1;b<entries.length;b++)assert.ok(distance(entries[a].position,entries[b].position)>=MIN_AGENT_DISTANCE-1e-6);if(status.finishedVisits>=2&&!done){done=true;sim.setEnabled(false)}if(done&&!status.roaming){returned=true;break}}
 assert.ok(peak>=2&&done&&returned);assert.equal([...ends.values()].filter(Boolean).length,sim.status().finishedVisits);
 for(const s of stations.values())assert.equal(s.actor.group.parent,s.g);
});
test('manual visit requests never enroll an idle Dot or a genuinely working OpenBot',()=>{
 const {scene,stations,obstacles}=actualTopology();for(const s of stations.values())s.agent.phase='working';
 const dot=[...stations.values()][0];dot.agent.phase='idle';dot.agent.source='dot-explicit-lifecycle';
 const sim=createOfficeLife({scene,stations,obstacles,zones:ZONES,maxGroups:3,maxMovers:5,allowSolo:true,applyLocomotion:()=>assert.fail('reserved agent roamed'),applyPose:()=>{}});
 assert.equal(sim.requestVisit('lounge'),true);for(let i=0;i<100;i++)sim.tick(.1);assert.equal(sim.status().roaming,0);
});
