// Reproducible extraction of selected CC0 Quaternius UAL1 office animation curves.
// No mannequin mesh, weapon, unrelated animation, or source binary is distributed.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
const input=process.argv[2],output=process.argv[3]??new URL('../shared-src/office-motion-curves.json',import.meta.url);
if(!input)throw Error('Supply original UAL1_Standard.glb (CC0).');
const bytes=await fs.readFile(input),hash=createHash('sha256').update(bytes).digest('hex');
if(hash!=='69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997')throw Error('Unexpected source asset revision');
const len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');
delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
const gltf=await new GLTFLoader().parseAsync(JSON.stringify(json),'');const b={};gltf.scene.traverse(o=>{if(o.isBone)b[o.name]=o});
const p=n=>b[n].getWorldPosition(new THREE.Vector3()),round=x=>Number(x.toFixed(5)),frames=32;
function sample(clipName){
 const clip=gltf.animations.find(a=>a.name===clipName);if(!clip)throw Error('Missing '+clipName);
 const mixer=new THREE.AnimationMixer(gltf.scene);mixer.clipAction(clip).play();const rows=[];
 for(let i=0;i<frames;i++){
  mixer.setTime(i*clip.duration/frames);gltf.scene.updateMatrixWorld(true);
  const arm=s=>{const S=p('upperarm_'+s),E=p('lowerarm_'+s),W=p('hand_'+s);return W.sub(S).divideScalar(S.distanceTo(E)+E.distanceTo(p('hand_'+s))).toArray().map(round)};
  const shoulder=p('upperarm_l').sub(p('upperarm_r')),spine=p('neck_01').sub(p('spine_01')),head=p('Head').sub(p('neck_01'));
  rows.push({l:arm('l'),r:arm('r'),twist:round(Math.atan2(-shoulder.z,shoulder.x)),lean:round(Math.atan2(spine.z,spine.y)),tilt:round(Math.atan2(spine.x,spine.y)),head:round(Math.atan2(head.z,head.y))});
 }
 mixer.stopAllAction();mixer.uncacheRoot(gltf.scene);return {duration:round(clip.duration),frames:rows};
}
const result={source:'Quaternius Universal Animation Library Standard (CC0 1.0)',sourceSha256:hash,casual:sample('Walk_Loop'),formal:sample('Walk_Formal_Loop'),seated:sample('Sitting_Idle_Loop'),standing:sample('Idle_Loop')};
await fs.writeFile(output,JSON.stringify(result)+'\n');
