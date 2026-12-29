import fs from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig} from '../shared-src/human.js';import {fitContacts} from '../shared-src/contacts.js';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent{};
const sha=b=>createHash('sha256').update(b).digest('hex');
const files=['human.js','stock-calibration.mjs','contacts.js','collision-math.mjs','social-motion.mjs','human-performance.mjs','office-motion-curves.json','biomechanical-gait.mjs','gait-reference.json'];const sourceFiles={};for(const n of files)sourceFiles[n]=sha(await fs.readFile(new URL('../shared-src/'+n,import.meta.url)));
const entries={};for(const name of HUMAN_FILES){
 const bytes=await fs.readFile(new URL('../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
 const root=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene,actor=poseRig(root),desk=new THREE.Group(),group=new THREE.Group();group.position.z=.87;group.rotation.y=Math.PI;group.add(root);desk.add(group);
 const r=fitContacts(actor,desk);const {poses,sampled,table,keyboard,chairBack,seat,accessories,backZ,seatY}=r;
 if([table,keyboard,chairBack,seat,accessories].some(v=>v!==0)||!(seatY>=.36&&seatY<=.46)||!(backZ>=1.1&&backZ<=1.18))throw Error('fit regression '+name);
 entries[name]={assetHash:sha(bytes),poses,sampled,table,keyboard,chairBack,seat,accessories,backZ,seatY};
}await fs.writeFile(new URL('../shared-src/fit-cache.json',import.meta.url),JSON.stringify({version:1,sourceFiles,entries},null,2));console.log('Geometry-only calibrated models:',Object.keys(entries).length);
