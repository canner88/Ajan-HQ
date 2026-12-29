import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import * as T from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {poseRig,applyLocomotion,LOCOMOTION_CYCLE_METERS} from '../../shared-src/human.js';
import {gaitFoot,gaitClearanceProfile} from '../../shared-src/biomechanical-gait.mjs';
import {loadOpenGameMotionLibrary,bindOpenGameMotion} from '../../shared-src/opengame-motion.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent{};
const ready=await Promise.all([fs.access(new URL('../../local-agent-models/manifest.json',import.meta.url)),fs.access((process.env.HQ_MOTION_DIR ?? (process.env.USERPROFILE ?? process.env.HOME ?? '.') + '/Projects/Elif-Pet/local-opengame') + '/standard_walk.glb')]).then(()=>true,()=>false);
test('18 real rigs: authored full-body gait, corrected planted ankles, floor and calibrated open/narrow envelopes',{skip:ready?false:'Private licensed model and motion assets not installed'},async()=>{
const loader=new GLTFLoader(),lib=await loadOpenGameMotionLibrary({baseUrl:(process.env.HQ_MOTION_DIR ?? (process.env.USERPROFILE ?? process.env.HOME ?? '.') + '/Projects/Elif-Pet/local-opengame') + '/',loader:{async loadAsync(p){const b=await fs.readFile(p);return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')}}});
const manifest=JSON.parse(await fs.readFile(new URL('../../local-agent-models/manifest.json',import.meta.url),'utf8'));
const assets=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart','sophia_formal'].map(id=>({id,path:'../humans/'+id+'.glb'})).concat(manifest.models.filter(m=>!m.geometrySame).map(m=>({id:m.id,path:'../local-agent-models/'+m.assetPath,stock:true,height:m.height})));
const rows=[];
for(const m of assets){
 const b=await fs.readFile(new URL('../'+m.path,import.meta.url)),len=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+len));
 j.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+len).toString('base64');delete j.extensionsUsed;delete j.extensionsRequired;delete j.images;delete j.textures;j.materials=j.materials.map(x=>({name:x.name}));
 const clearance=gaitClearanceProfile(m.id);const root=(await loader.parseAsync(JSON.stringify(j),'')).scene;if(m.stock){root.scale.setScalar(1.78/m.height);root.userData.stockCalibration=m.id}const a=poseRig(root);a.name=m.id;const carrier=new T.Group();carrier.add(root);a.gameMotion=bindOpenGameMotion(root,lib,{bindPose:a.bindPose});
 const pos=n=>a.b[n].getWorldPosition(new T.Vector3()),f=[],hands=[],heads=[],soles=[],planted=[[],[]];let minY=Infinity,maxRadius=0;
 function meshMetrics(){let floor=Infinity,radius=0,p=new T.Vector3();root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isSkinnedMesh)return;o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);floor=Math.min(floor,p.y);radius=Math.max(radius,Math.hypot(p.x,p.z-carrier.position.z))}});return {floor,radius}}
 for(let i=0;i<60;i++){const phase=i/60;applyLocomotion(a,{mode:'walk',phase,speed:.87,blend:clearance.open});root.updateMatrixWorld(true);const left=pos('LeftFoot'),right=pos('RightFoot');f.push(left.z-right.z);hands.push(pos('LeftHand').z-pos('RightHand').z);heads.push(pos('Head').y);for(const [idx,v] of [[0,left],[1,right]]){const foot=gaitFoot(phase+idx*.5);if(foot.stance)planted[idx].push(v.z+LOCOMOTION_CYCLE_METERS*clearance.open*foot.phase)}if(i%5===0){const metric=meshMetrics();soles.push(metric.floor);maxRadius=Math.max(maxRadius,metric.radius)}}
 const shortMetrics=[],shortPlanted=[[],[]];
 for(let i=0;i<60;i++){const p=i/60;applyLocomotion(a,{mode:'walk',phase:p,blend:clearance.short,speed:.62});for(const [ix,key] of [[0,'LeftFoot'],[1,'RightFoot']]){const foot=gaitFoot(p+ix*.5);if(foot.stance)shortPlanted[ix].push(pos(key).z+LOCOMOTION_CYCLE_METERS*clearance.short*foot.phase)}if(i%5===0)shortMetrics.push(meshMetrics())}
 let phase=.25,dist=0,blend=clearance.open,prior=[null,null],slide=0,slideSamples=0;
 for(let i=0;i<12;i++){const d=.067;dist+=d;phase+=d/(LOCOMOTION_CYCLE_METERS*clearance.open);carrier.position.z=dist;carrier.updateMatrixWorld(true);blend=clearance.open;applyLocomotion(a,{mode:'walk',phase,speed:.87,blend});for(const [idx,key] of [[0,'LeftFoot'],[1,'RightFoot']]){const foot=gaitFoot(phase+idx*.5),p=pos(key);if(foot.stance&&prior[idx]){slide+=Math.abs(p.z-prior[idx].z);slideSamples++}prior[idx]=foot.stance?p:null}}
 carrier.position.z=0;carrier.updateMatrixWorld(true);
 // Walking poses must preserve the actual rig anatomical axes, not merely the
 // carrier heading. Left/right shoulder axis crossed with up is chest forward;
 // fore-toe and available eye vectors independently check the signed axis.
 let minAnatomicalDot=1;
 for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI,-Math.PI/2,-Math.PI*3/4]){
  carrier.rotation.set(0,yaw,0);carrier.updateMatrixWorld(true);
  const expected=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),up=new T.Vector3(0,1,0);
  for(const phase of [.12,.37,.62,.87]){
   applyLocomotion(a,{mode:'walk',phase,speed:.87,blend:clearance.open});
   const shoulder=pos('LeftArm').sub(pos('RightArm'));shoulder.y=0;
   const anatomy=shoulder.normalize().cross(up);
   const toe=pos('LeftToeBase').sub(pos('LeftFoot')).add(pos('RightToeBase').sub(pos('RightFoot')));toe.y=0;
   const dot=Math.min(expected.dot(anatomy),expected.dot(toe.normalize()));minAnatomicalDot=Math.min(minAnatomicalDot,dot);
   assert.ok(dot>.75,m.id+' real anatomy is sideways/backward at '+yaw+': '+dot);
  }
 }
 carrier.rotation.set(0,0,0);carrier.updateMatrixWorld(true);
 const sourceFeet=[],sourceHands=[];for(let i=0;i<60;i++){a.gameMotion.sample('standard_walk',i/60,{weight:1});sourceFeet.push(pos('LeftFoot').z-pos('RightFoot').z);sourceHands.push(pos('LeftHand').z-pos('RightHand').z)}
 const range=x=>[Math.min(...x),Math.max(...x)].map(v=>Math.round(v*10000)/10000);
 rows.push({id:m.id,minAnatomicalDot,clearance,authoredFrames:a.locomotion.authoredFrames,authoredSource:a.locomotion.authoredSource,shortRadius:Math.max(...shortMetrics.map(x=>x.radius)),shortGround:[Math.min(...shortMetrics.map(x=>x.floor)),Math.max(...shortMetrics.map(x=>x.floor))],shortDrift:shortPlanted.map(x=>Math.max(...x)-Math.min(...x)),cycle:LOCOMOTION_CYCLE_METERS,cadence:.87/LOCOMOTION_CYCLE_METERS*120,feet:range(f),hands:range(hands),headBob:range(heads),steadyStanceDrift:planted.map(x=>range(x)[1]-range(x)[0]),startupPlantedSlide:slide,slideSamples,ground:range(soles),radius:maxRadius,authoredFeet:range(sourceFeet),authoredHands:range(sourceHands)});
 root.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()});
}
assert.equal(rows.length,18);
assert.ok(rows.every(x=>x.authoredSource==='standard_walk'&&x.authoredFrames===60),'full-body source was not baked');
const maxFull=Math.max(...rows.map(x=>x.radius)),maxShort=Math.max(...rows.map(x=>x.shortRadius)),maxDrift=Math.max(...rows.flatMap(x=>[...x.steadyStanceDrift,...x.shortDrift])),startup=Math.max(...rows.map(x=>x.startupPlantedSlide));
assert.ok(maxFull<.55&&maxShort<.44,JSON.stringify(rows.filter(x=>x.radius>=.55||x.shortRadius>=.44)));
assert.ok(maxDrift<.007,JSON.stringify(rows.map(x=>[x.id,x.steadyStanceDrift,x.shortDrift])));
assert.ok(startup<.01);
assert.ok(rows.every(x=>[...x.ground,...x.shortGround].every(y=>y>=.015&&y<=.022)));
console.log(JSON.stringify({models:rows.length,authoredFrames:1080,maxFull,maxShort,maxDrift,startup,minAnatomicalDot:Math.min(...rows.map(r=>r.minAnatomicalDot))}));
});
