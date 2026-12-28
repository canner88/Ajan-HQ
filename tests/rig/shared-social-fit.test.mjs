import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose,animateHuman} from '../../shared-src/human.js';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function loadGeometry(name){
 const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');
 delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
 return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
}
function run(a,focus){applyPose(a,'idleA');a.last=0;a.target=new THREE.Quaternion();a.micro=new THREE.Quaternion();a.phase=1;a.transition=null;a.motionStatus=undefined;a.socialState=null;for(let i=1;i<=32;i++)animateHuman(a,i/15,'queued',focus);a.root.updateMatrixWorld(true);return Object.fromEntries(['LeftFoot','RightFoot','LeftHand','RightHand','Head'].map(k=>[k,{p:a.b[k].getWorldPosition(new THREE.Vector3()),q:a.b[k].getWorldQuaternion(new THREE.Quaternion())}]));}
test('all ten shared production rigs: conversation gaze moves head but preserves feet and hands relative to identical idle motion',async()=>{for(const name of HUMAN_FILES){const actor=poseRig(await loadGeometry(name));const baseline=run(actor,null),focus=run(actor,{direction:{x:-1,y:.15,z:1},speaking:true,level:.35});for(const k of ['LeftFoot','RightFoot','LeftHand','RightHand'])assert.ok(baseline[k].p.distanceTo(focus[k].p)<.00001,name+' '+k+' moved');assert.ok(baseline.Head.q.angleTo(focus.Head.q)>.1,name+' no head gaze');assert.ok(baseline.Head.q.angleTo(focus.Head.q)<.8,name+' head over-rotated');}});
