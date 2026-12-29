import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose,applyLocomotion,LOCOMOTION_CYCLE_METERS} from '../../shared-src/human.js';
import {gaitFoot} from '../../shared-src/biomechanical-gait.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function loadGeometry(name){
 const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');
 delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
 return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
}
const pos=b=>b.getWorldPosition(new THREE.Vector3());
function soles(a){
 let low=Infinity;const v=new THREE.Vector3();a.root.updateMatrixWorld(true);
 a.root.traverse(o=>{if(!o.isSkinnedMesh||!/shoe/i.test(o.name))return;o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i++){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);low=Math.min(low,v.y)}});return low;
}
function check(a,name,mode){
 const floor=soles(a),head=pos(a.b.Head),hips=pos(a.b.Hips),leftHand=pos(a.b.LeftHand),rightHand=pos(a.b.RightHand);
 assert.ok(Number.isFinite(floor)&&floor>=-.012&&floor<.052,name+' '+mode+' sole '+floor);
 assert.ok(head.y>hips.y+.38&&head.y<2.1,name+' '+mode+' head '+head.y);
 assert.ok(leftHand.distanceTo(rightHand)>.17,name+' '+mode+' hands crossing');
 for(const side of ['Left','Right']){const hip=pos(a.b[side+'UpLeg']),k=pos(a.b[side+'Leg']),foot=pos(a.b[side+'Foot']);assert.ok(Math.abs(hip.distanceTo(k)-a.lengths[side][0])<.00001);assert.ok(Math.abs(k.distanceTo(foot)-a.lengths[side][1])<.00001);}
}
test('all ten actual GLBs: calibrated sit-stand-walk and foot/arm stride, then exact seated restore',async()=>{
 for(const name of HUMAN_FILES){
  const a=poseRig(await loadGeometry(name)),carrier=new THREE.Group();carrier.add(a.root);carrier.rotation.y=.47;carrier.position.set(2,0,-1);carrier.updateMatrixWorld(true);a.name=name;
  a.lengths=Object.fromEntries(['Left','Right'].map(s=>[s,[pos(a.b[s+'UpLeg']).distanceTo(pos(a.b[s+'Leg'])),pos(a.b[s+'Leg']).distanceTo(pos(a.b[s+'Foot']))]]));
  const seatedY=a.root.position.y,seatedHead=pos(a.b.Head).y,seatedHand=pos(a.b.LeftHand).clone(),groupBefore=carrier.position.clone();
  for(let i=0;i<=32;i++){applyLocomotion(a,{mode:'transition',progress:i/32});check(a,name,'transition '+i)}
  const standHead=pos(a.b.Head).y;assert.ok(standHead-seatedHead>.22,name+' rise '+(standHead-seatedHead));assert.equal(a.root.parent,carrier);assert.ok(carrier.position.equals(groupBefore));
  const f=[],hands=[],planted=[[],[]];for(let i=0;i<120;i++){applyLocomotion(a,{mode:'walk',phase:i/120,speed:i<60?.35:.9});check(a,name,'walk '+i);const left=carrier.worldToLocal(pos(a.b.LeftFoot)),right=carrier.worldToLocal(pos(a.b.RightFoot));assert.ok(left.x>right.x+.04,name+' crossed feet');f.push(left.z-right.z);for(const [idx,foot] of [[0,left],[1,right]]){const ref=gaitFoot(i/120+idx*.5);if(ref.stance)planted[idx].push(foot.z+LOCOMOTION_CYCLE_METERS*ref.phase);}hands.push(carrier.worldToLocal(pos(a.b.LeftHand)).z-carrier.worldToLocal(pos(a.b.RightHand)).z);}
  for(const p of planted)assert.ok(Math.max(...p)-Math.min(...p)<.007,name+' stance foot drift '+(Math.max(...p)-Math.min(...p)));
  assert.ok(Math.min(...f)<-.19&&Math.max(...f)>.19,name+' insufficient stride');assert.ok(Math.min(...hands)<-.11&&Math.max(...hands)>.11,name+' insufficient arm swing');
  for(let i=32;i>=0;i--){applyLocomotion(a,{mode:'transition',progress:i/32});check(a,name,'reverse '+i)}
  applyPose(a,'idleA');assert.ok(Math.abs(a.root.position.y-seatedY)<1e-9);assert.ok(pos(a.b.LeftHand).distanceTo(seatedHand)<1e-6);
 }
 assert.equal(LOCOMOTION_CYCLE_METERS,.88);
});
