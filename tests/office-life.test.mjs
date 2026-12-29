import {OFFICE_STATIONS,ISLANDS,ISLAND_SPINE_WIDTH,stationFootprint} from '../shared-src/office-layout.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from '../shared-src/node_modules/three/build/three.module.js';import {createOfficeLife} from '../shared-src/office-life.js';import {boxRect} from '../shared-src/walk.mjs';import {MIN_AGENT_DISTANCE,distance} from '../shared-src/crowd-motion.mjs';
function makeScene(){const scene=new THREE.Scene(),stations=new Map(),obstacles=[];for(let i=0;i<2;i++){const x=i===0?-1.25:1.25,g=new THREE.Group();scene.add(g);g.position.x=x;const group=new THREE.Group();group.position.z=.87;group.rotation.y=Math.PI;g.add(group);const chair=new THREE.Group();chair.position.z=.96;g.add(chair);const chairObstacle=boxRect(x,.96,.72,.88);obstacles.push(boxRect(x,0,2.1,.98),chairObstacle);stations.set('s'+i,{role:'s'+i,index:i,g,actor:{group,b:{}},agent:{id:'a'+i,name:'Ajan '+i,phase:'idle'},chairParts:[{mesh:chair,z:.96}],chairObstacle});}scene.updateMatrixWorld(true);return {scene,stations,obstacles};}
test('two live idle agents rise, navigate, visually meet and reseat without body overlap',()=>{const state=makeScene(),seen=new Set();const sim=createOfficeLife({...state,zones:[{id:'lounge',waypoint:[0,3.6]}],applyLocomotion:(a,v)=>seen.add(v.mode),applyPose:()=>seen.add('seated')});let social=false,returned=false;
 for(let i=0;i<1000;i++){sim.tick(.1);state.scene.updateMatrixWorld(true);const s=sim.status(),actors=[...state.stations.values()].map(x=>{const p=x.actor.group.getWorldPosition(new THREE.Vector3());return {x:p.x,z:p.z}});assert.ok(distance(...actors)>=MIN_AGENT_DISTANCE-1e-6);if(s.social){social=true;sim.setEnabled(false);}if(social&&s.roaming===0){returned=true;break;}}
 assert.ok(social,'agents never met');assert.ok(returned,'agents never reseated');for(const k of ['transition','walk','stand','seated'])assert.ok(seen.has(k));for(const s of state.stations.values()){assert.equal(s.actor.group.parent,s.g);assert.equal(s.chairParts[0].mesh.position.z,.96);} });
test('working or unconnected agents do not begin a visual break',()=>{const state=makeScene();for(const s of state.stations.values())s.agent.phase='working';const sim=createOfficeLife({...state,zones:[{id:'lounge',waypoint:[0,3.6]}],applyLocomotion:()=>assert.fail('working agent roamed'),applyPose:()=>{}});for(let i=0;i<100;i++)sim.tick(.1);assert.equal(sim.status().roaming,0);});

import {ZONES,NEW_FOOTPRINTS} from '../shared-src/office-zone-data.mjs';import {EXTENSION_FOOTPRINTS} from '../shared-src/office-extension-data.mjs';
test('actual office topology, 12 common seats plus management, requested west-wing visit and safe return',()=>{const scene=new THREE.Scene(),stations=new Map(),obstacles=[];
 const base=[[-6.65,2.95,2.5,.09],[-3.65,2.95,1,.09],[-3.1,4.22,.09,2.55],[3.25,2.95,1.55,.09],[6.8,2.95,2.4,.09],[2.47,4.22,.09,2.55],[4.4,4.4,2.7,.85],[5.9,-4.65,1.5,.7],[-7.15,-4.55,.8,.8],[7.1,-4.5,.8,.8],[3.6,3.62,.57,.57],[5.15,3.62,.57,.57],[-7.18,4.32,.9,.39],[-8,-3.16,.16,4.68],[-8,3.16,.16,4.68]];
 for(let k=0;k<5;k++)base.push([-5.8+k*1.04,-5.13,1,.45]);obstacles.push(...base.map(x=>boxRect(...x)),...NEW_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)),...EXTENSION_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)));
 for(const island of ISLANDS)obstacles.push(boxRect(island.x,island.z,ISLAND_SPINE_WIDTH,.10));
 for(const station of OFFICE_STATIONS){const {role,index,x,z,rotation}=station,g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;scene.add(g);const group=new THREE.Group();group.position.z=.87;group.rotation.y=Math.PI;g.add(group);const chair=new THREE.Group();chair.position.z=.96;g.add(chair);const fp=stationFootprint(station),chairObstacle=boxRect(fp.chair.x,fp.chair.z,fp.chair.w,fp.chair.d);obstacles.push(boxRect(fp.desk.x,fp.desk.z,fp.desk.w,fp.desk.d),chairObstacle);stations.set(role,{role,index,g,actor:{group,b:{}},agent:{id:'a'+index,name:role==='boss'?'boss':'Ajan '+index,phase:'idle'},chairParts:[{mesh:chair,z:.96}],chairObstacle});}
 scene.updateMatrixWorld(true);const sim=createOfficeLife({scene,stations,obstacles,zones:ZONES,applyLocomotion:()=>{},applyPose:()=>{}});assert.equal(sim.requestVisit('design'),true);let met=false,returned=false;
 for(let i=0;i<1800;i++){sim.tick(.1);scene.updateMatrixWorld(true);const status=sim.status(),entries=sim.entries();if(entries.length===2)assert.ok(distance(entries[0].position,entries[1].position)>=MIN_AGENT_DISTANCE-1e-6,'agent overlap');if(status.social&&status.zone==='design'){met=true;sim.setEnabled(false);}if(met&&!status.roaming){returned=true;break;}}
 assert.ok(met,'requested design room never reached: '+JSON.stringify(sim.status())+' '+JSON.stringify(sim.entries()));assert.ok(returned,'room visitors did not return');});

test('visual pair interaction alternates bounded lead/listener gestures, then leaves without any provider call',()=>{const state=makeScene(),gestures=[];const sim=createOfficeLife({...state,zones:[{id:'lounge',waypoint:[0,3.6]}],applyLocomotion:()=>{},applyPose:()=>{},applySocialGesture:(a,v)=>gestures.push(v)});let completed=false;for(let i=0;i<1000;i++){sim.tick(.1);if(sim.status().finishedVisits){completed=true;sim.setEnabled(false);}if(completed&&!sim.status().roaming)break;}assert.ok(completed);assert.ok(gestures.some(v=>v.lead&&v.intensity>.5));assert.ok(gestures.some(v=>!v.lead&&v.intensity>.5));assert.ok(gestures.every(v=>v.intensity>=0&&v.intensity<=1));assert.equal(sim.status().roaming,0);});

test('disconnection during a visual visit returns agents without creating a new visit',()=>{const state=makeScene();let connected=true;const sim=createOfficeLife({...state,zones:[{id:'lounge',waypoint:[0,3.6]}],active:()=>connected,applyLocomotion:()=>{},applyPose:()=>{}});let met=false;for(let i=0;i<1500;i++){sim.tick(.1);if(sim.status().social){connected=false;met=true;for(const s of state.stations.values())s.agent.phase='unknown';}if(met&&!sim.status().roaming)break;}assert.ok(met);assert.equal(sim.status().roaming,0);for(let i=0;i<100;i++)sim.tick(.1);assert.equal(sim.status().roaming,0);});
test('independent agent can choose safe solo visit and return without imaginary partner',()=>{const state=makeScene();let arrivals=0,done=0,gestures=0;const sim=createOfficeLife({...state,zones:[{id:'lounge',waypoint:[0,3.6]}],allowSolo:true,preferSolo:()=>true,applyLocomotion:()=>{},applyPose:()=>{},applySocialGesture:()=>gestures++,onSocialStart:(members,zone,solo)=>{assert.equal(members.length,1);assert.equal(zone,'lounge');assert.equal(solo,true);arrivals++},onVisitEnd:(members,zone,solo)=>{assert.equal(solo,true);done++}});for(let i=0;i<1500;i++){sim.tick(.1);const state=sim.status();assert.ok(state.roaming<=1);if(done){sim.setEnabled(false);if(!state.roaming)break}}assert.equal(arrivals,1);assert.equal(done,1);assert.equal(gestures,0);assert.equal(sim.status().roaming,0)});

import {createAgentAutonomy} from '../shared-src/agent-autonomy.mjs';
test('actual room arrival commits separate local memories and simulated dialogue, then persists across reload',()=>{const sceneData=makeScene(),map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},context={connected:true};let now=200000,dialogue=null,ended=false;const autonomy=createAgentAutonomy({storage:store,clock:()=>now});
 const sim=createOfficeLife({...sceneData,zones:[{id:'lounge',label:'Dinlenme',waypoint:[0,3.6]}],applyLocomotion:()=>{},applyPose:()=>{},rankZones:(s,z)=>autonomy.rankZones(s.agent,z,context).map(x=>z.find(y=>y.id===x.id)),rankPeople:s=>s,onSocialStart:(members,zone,solo)=>{assert.equal(solo,false);for(const s of members)assert.equal(autonomy.recordVisit(s.agent,zone,context),true);dialogue=autonomy.startDialogue(members[0].agent,members[1].agent,{...context,zoneId:zone});assert.ok(dialogue?.simulated);assert.ok(dialogue.turns.length>=2)},onVisitEnd:()=>{ended=true}});
 for(let i=0;i<1300;i++){now+=100;sim.tick(.1);if(ended){sim.setEnabled(false);if(!sim.status().roaming)break}}
 assert.ok(dialogue&&ended);const reload=createAgentAutonomy({storage:store,clock:()=>now});for(const s of sceneData.stations.values()){const a=reload.inspect(s.agent);assert.equal(a.stats.visits,1);assert.equal(a.stats.dialogues,1);assert.ok(a.memories.every(m=>m.simulated));}assert.equal(reload.metrics().providerCalls,0);assert.equal(reload.metrics().networkCalls,0);
});


test('desk attachment cannot invert anatomical +Z heading on outbound or return routes',()=>{
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4,-Math.PI*3/4]){
  const {scene,stations}=makeScene(),r=new THREE.Matrix4().makeRotationY(yaw);
  for(const st of stations.values()){st.g.position.applyMatrix4(r);st.g.rotation.y=yaw;st.g.updateMatrixWorld(true);const chair=st.g.localToWorld(new THREE.Vector3(0,0,.96));Object.assign(st.chairObstacle,boxRect(chair.x,chair.z,.72,.88));}
  const goal=new THREE.Vector3(0,0,3.6).applyMatrix4(r);
  const modes=new Map(),sim=createOfficeLife({scene,stations,obstacles:[],zones:[{id:'lounge',waypoint:[goal.x,goal.z]}],applyLocomotion:(a,v)=>modes.set(a,v),applyPose:()=>{}});
  let moved=0,finished=false,worst=1;const headings=new Set();
  for(let i=0;i<1200;i++){
   const prev=new Map([...stations.values()].map(s=>[s,s.actor.group.getWorldPosition(new THREE.Vector3())]));
   const states=new Map(sim.entries().map(e=>[e.role,e.state]));
   sim.tick(.1);scene.updateMatrixWorld(true);
   for(const s of stations.values()){
    const g=s.actor.group,p=g.getWorldPosition(new THREE.Vector3()),d=p.clone().sub(prev.get(s));d.y=0;
    if(!['outbound','returning'].includes(states.get(s.role))||modes.get(s.actor)?.mode!=='walk')continue;
    if(d.length()<=.0001)continue;
    const f=new THREE.Vector3(0,0,1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));f.y=0;
    const dot=f.normalize().dot(d.normalize());worst=Math.min(worst,dot);moved++;headings.add(Math.round(Math.atan2(d.x,d.z)*4/Math.PI));
    assert.ok(dot>=Math.cos(.026),'side/backward movement from desk yaw '+yaw+'; true forward dot='+dot);
   }
   if(sim.status().finishedVisits){sim.setEnabled(false);if(!sim.status().roaming){finished=true;break}}
  }
  assert.ok(finished,'rotation '+yaw+' did not complete visit');
  assert.ok(moved>50&&headings.size>=2,'insufficient route samples: '+moved+' '+headings.size);
  console.log(JSON.stringify({deskYaw:yaw,movingFrames:moved,headings:headings.size,worstForwardDot:worst}));
 }
});

test('live interaction preempts ambient pair dialogue immediately; no false meeting or completed visit',()=>{
 const state=makeScene();let focus=null,started=0,ended=0,arrival,end;
 const sim=createOfficeLife({...state,zones:[{id:'meeting',waypoint:[0,3.6]}],engaged:s=>s===focus,focus:()=>({x:0,z:4}),applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(_,__,___,meta)=>{started++;arrival=meta;focus=[...state.stations.values()][0]},onVisitEnd:(_,__,___,meta)=>{ended++;end=meta}});
 assert.ok(sim.requestVisit('meeting'));
 for(let i=0;i<700&&!started;i++)sim.tick(.1);
 assert.equal(started,1);assert.equal(arrival.simulated,true);assert.equal(arrival.activity.actualMeeting,false);assert.equal(arrival.activity.actualConversation,false);assert.equal(arrival.activity.type,'social-visit');
 const before=focus.actor.group.getWorldPosition(new THREE.Vector3());sim.tick(.1);
 assert.equal(ended,1);assert.equal(end.reason,'live-interaction');assert.equal(end.completed,false);assert.equal(sim.status().finishedVisits,0);
 for(let i=0;i<15;i++)sim.tick(.1);
 assert.ok(focus.actor.group.getWorldPosition(new THREE.Vector3()).distanceTo(before)<.0001);
 assert.equal(sim.entries().find(e=>e.role===focus.role).attention,'local-interaction');
 focus.agent.phase='working';sim.setEnabled(false);
 for(let i=0;i<800&&sim.status().roaming;i++)sim.tick(.1);
 assert.equal(sim.status().roaming,0);assert.equal(ended,1);assert.equal(sim.status().finishedVisits,0);
});

test('ambient routines disclose their simulated rest type and never label a solo break as conversation',()=>{
 const state=makeScene();const station=[...state.stations.values()][0];let entered;
 const sim=createOfficeLife({...state,zones:[{id:'coffee',waypoint:[0,3.6]}],allowSolo:true,applyLocomotion:()=>{},applyPose:()=>{},onSocialStart:(members,zone,solo,meta)=>{entered={members,zone,solo,meta}}});
 assert.ok(sim.requestIntent('coffee',{agentId:station.agent.id}));
 for(let i=0;i<650&&!entered;i++)sim.tick(.1);
 assert.ok(entered);assert.equal(entered.solo,true);assert.equal(entered.meta.activity.type,'coffee-break');assert.equal(entered.meta.activity.actualConversation,false);assert.equal(entered.meta.simulated,true);
});
