import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from '../../studio-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../studio-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose,applyBlend,MOTION_STATES} from '../../studio-src/human.js';
import {fitContacts} from '../../studio-src/contacts.js';

// The same geometry, bind matrices and skin weights as production GLBs. Strip
// image-only data in memory: a CPU geometry test has no WebGL image decoder.
globalThis.self??=globalThis;
globalThis.ProgressEvent??=class ProgressEvent {};
async function loadGeometry(name){
 const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url));
 const len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');
 delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;
 json.materials=json.materials.map(m=>({name:m.name}));
 return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
}
function shoeBottom(root){
 let bottom=Infinity;const p=new THREE.Vector3();root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isSkinnedMesh||!/shoe/i.test(o.name))return;
 o.skeleton.update();for(let i=0;i<o.geometry.attributes.position.count;i++){
 o.getVertexPosition(i,p);bottom=Math.min(bottom,p.applyMatrix4(o.matrixWorld).y);
 }});
 return bottom;
}
test('all production rig soles stay planted throughout seated endpoints and blends; furniture is contact fit',async()=>{
 for(const name of HUMAN_FILES){
  const root=await loadGeometry(name);const actor=poseRig(root);
  const desk=new THREE.Group(),group=new THREE.Group();
  group.position.z=.87;group.rotation.y=Math.PI;group.add(root);desk.add(group);
  const feet=['LeftFoot','RightFoot'].map(k=>actor.b[k].getWorldPosition(new THREE.Vector3()));
  const check=label=>{
   assert.ok(Math.abs(shoeBottom(root)-.018)<.001,`${name} ${label}: visible sole missed the floor`);
   for(const [i,k] of ['LeftFoot','RightFoot'].entries())assert.ok(actor.b[k].getWorldPosition(new THREE.Vector3()).distanceTo(feet[i])<.001,`${name} ${label}: foot drift`);
  };
  for(const key of Object.keys(actor.poses)){applyPose(actor,key);check(key)}
  for(const pair of Object.values(MOTION_STATES)){for(const mix of [.25,.5,.75]){applyBlend(actor,...pair,mix);check(pair.join('→'))}}
  const report=fitContacts(actor,desk);
  assert.ok(report.seatY>=.36&&report.seatY<=.46,`${name}: unnatural chair seat height`);
  assert.ok(report.backZ>=1.1&&report.backZ<=1.18,`${name}: chair back too distant`);
  for(const field of ['table','keyboard','chairBack','seat','accessories'])assert.equal(report[field],0,`${name}: ${field} contact regression`);
 }
});
