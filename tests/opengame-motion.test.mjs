import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {loadOpenGameMotionLibrary,bindOpenGameMotion,MOTION_IDS} from '../shared-src/opengame-motion.mjs';
const dir=process.env.HQ_MOTION_DIR??(process.env.HQ_MOTION_DIR ?? (process.env.USERPROFILE ?? process.env.HOME ?? '.') + '/Projects/Elif-Pet/local-opengame') + '';
async function load(path){const b=await readFile(path);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
const parser=new GLTFLoader();
const hasLocalMotions=await access(dir+'/standard_walk.glb').then(()=>true,()=>false);
const localOnly={skip:hasLocalMotions?false:'Private locally licensed OpenGame GLBs not installed'};
const libraryPromise=hasLocalMotions?loadOpenGameMotionLibrary({baseUrl:dir,loader:{async loadAsync(path){return parser.parseAsync(await load(path),'')}}}):Promise.resolve(null);
async function target(name='aisha_formal'){
 const b=await readFile(new URL('../humans/'+name+'.glb',import.meta.url));
 const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
 const joints=new Set(j.skins[0].joints);
 const nodes=j.nodes.map((n,i)=>{
  const o=joints.has(i)?new THREE.Bone():new THREE.Object3D();
  o.name=THREE.PropertyBinding.sanitizeNodeName(n.name??'node'+i);
  if(n.matrix){const m=new THREE.Matrix4().fromArray(n.matrix);m.decompose(o.position,o.quaternion,o.scale)}
  if(n.translation)o.position.fromArray(n.translation);
  if(n.rotation)o.quaternion.fromArray(n.rotation);
  if(n.scale)o.scale.fromArray(n.scale);return o;
 });
 j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
 const root=new THREE.Group();j.scenes[j.scene??0].nodes.forEach(i=>root.add(nodes[i]));
 return {root, hips:nodes.find(n=>n.name==='mixamorigHips'), bones:nodes.filter(o=>o.isBone)};
}
test('eleven real local GLBs parse into their authored clips',localOnly,async()=>{
 const lib=await libraryPromise;
 assert.deepEqual([...lib.clips.keys()].sort(),[...MOTION_IDS].sort(),JSON.stringify([...lib.errors]));
 assert.ok(lib.clips.get('standard_walk').clip.duration>1);
 assert.ok(lib.clips.get('breathing_idle').clip.duration>5);
});
test('existing target humanoids retarget all actual clips with finite quaternions, no translation; upper body leaves lower intact',localOnly,async()=>{
 const lib=await libraryPromise;
 for(const name of ['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart','sophia_formal']){
  const {root,bones,hips}=await target(name);
  const bind=bindOpenGameMotion(root,lib);
  assert.ok(bind,name);
  assert.deepEqual(bind.names.sort(),[...MOTION_IDS].sort(),name);
  const position=hips.position.clone();
  assert.equal(bind.sample('standard_walk',.13),true);
  const rotations=bones.map(x=>x.quaternion.clone());
  assert.equal(bind.sample('standard_walk',.61),true);
  assert.ok(bones.some((x,i)=>x.quaternion.angleTo(rotations[i])>.01));
  assert.ok(bones.every(x=>Math.abs(x.quaternion.length()-1)<1e-5));
  assert.ok(hips.position.equals(position));
  const lower=bones.filter(x=>/Hips|LeftUpLeg|RightUpLeg|LeftLeg|RightLeg|LeftFoot|RightFoot|Toe/.test(x.name));
  const lowerBefore=lower.map(x=>x.quaternion.clone());const footBefore=bones.filter(x=>/Foot$/.test(x.name)).map(x=>[x,x.getWorldPosition(new THREE.Vector3())]);
  assert.equal(bind.sample('clap',.45,{upperBody:true}),true);
  assert.ok(lower.every((x,i)=>x.quaternion.equals(lowerBefore[i])));assert.ok(footBefore.every(([x,p])=>x.getWorldPosition(new THREE.Vector3()).distanceTo(p)<1e-6),'upper-body overlay moved a planted ankle');
  const q=bones.map(x=>x.quaternion.clone());
  assert.equal(bind.sample('clap',.45,{upperBody:true}),true);
  assert.ok(bones.every((x,i)=>x.quaternion.equals(q[i])));
  assert.equal(bind.play('cheer',{loop:false,speed:1,upperBody:true}),true);
  assert.equal(bind.update(0.1),true);bind.stop();assert.equal(bind.update(.1),false);
 }
});
test('missing rig returns graceful fallback and unavailable clip is rejected',localOnly,async()=>{
 const lib=await libraryPromise;assert.equal(bindOpenGameMotion(new THREE.Group(),lib),null);
 const {root}=await target();const bind=bindOpenGameMotion(root,lib);assert.equal(bind.sample('nonexistent',.5),false);
});

test('anatomical retarget matches actual animation upper and lower bone directions despite target A-pose',localOnly,async()=>{
 const lib=await libraryPromise, {root}=await target();
 const bind=bindOpenGameMotion(root,lib);
 const {source,clip}=lib.clips.get('standard_walk');
 const mixer=new THREE.AnimationMixer(source.root),action=mixer.clipAction(clip);action.play();
 function direction(r,a,b){const p=r.getObjectByName('mixamorig'+a),q=r.getObjectByName('mixamorig'+b);return q.getWorldPosition(new THREE.Vector3()).sub(p.getWorldPosition(new THREE.Vector3())).normalize()}
 for(const phase of [.13,.35,.58,.81]){
  mixer.setTime(clip.duration*phase);source.root.updateMatrixWorld(true);
  bind.sample('standard_walk',phase);root.updateMatrixWorld(true);
  for(const side of ['Left','Right'])for(const [a,b] of [['Arm','ForeArm'],['ForeArm','Hand'],['UpLeg','Leg'],['Leg','Foot']]){
   const d=direction(root,side+a,side+b),reference=direction(source.root,side+a,side+b);
   assert.ok(d.dot(reference)>.995,`${side+a} at ${phase}: ${d.dot(reference)}`);
  }
 }
 action.stop();mixer.uncacheRoot(source.root);
});
