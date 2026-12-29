import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {createExtendedMotionLibrary,validateExtendedCatalog} from '../shared-src/opengame-extended-motion.mjs';

const catalogDir=process.env.HQ_EXTENDED_MOTION_DIR??(process.env.HQ_MOTION_DIR ?? (process.env.USERPROFILE ?? process.env.HOME ?? '.') + '/Projects/Elif-Pet/local-opengame') + '/movement-catalog-v1';
const manifestFile=new URL('../local-agent-models/stock-candidates/manifest.json',import.meta.url);
const localReady=await Promise.all([access(catalogDir+'/inventory.json'),access(manifestFile)]).then(()=>true,()=>false);
const apiEntry={id:'breathing_idle',name:'Breathing idle',group:'Idle',path:'idle-and-stance/breathing_idle.glb',loops:true,seconds:9.93,bytes:285324,sha256:'a'.repeat(64),core:true,previewOnly:false};
test('extended catalog allows exact verified IDs, no path traversal, no duplicate or unsolicited retrieval',async()=>{
 const good={version:1,motions:[apiEntry]};
 assert.equal(validateExtendedCatalog(good).eligible.length,1);
 assert.equal(validateExtendedCatalog({version:1,motions:[{...apiEntry,path:'../breathing_idle.glb'}]}).eligible.length,0);
 assert.throws(()=>validateExtendedCatalog({version:1,motions:[apiEntry,apiEntry]}),/Duplicate/);
 assert.throws(()=>validateExtendedCatalog({version:1,motions:[{...apiEntry,id:'../x'}]}),/Invalid/);
 let calls=0;
 const lib=createExtendedMotionLibrary(good,{loader:{loadAsync(){calls++;throw Error('offline')}}});
 assert.equal(await lib.load('../x'),null);assert.equal(calls,0);
 assert.equal(await lib.load('breathing_idle'),null);assert.equal(calls,1);
 assert.deepEqual(lib.status('breathing_idle'),{state:'error',reason:'offline'});
});

async function target(file,id){
 const b=await readFile(file),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12))),joints=new Set(j.skins[0].joints);
 const nodes=j.nodes.map((n,i)=>{
  const o=joints.has(i)?new THREE.Bone():new THREE.Object3D();
  o.name=THREE.PropertyBinding.sanitizeNodeName(n.name??'node'+i);
  if(n.matrix)new THREE.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);
  if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);
  return o;
 });
 j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
 const root=new THREE.Group();j.scenes[j.scene??0].nodes.forEach(i=>root.add(nodes[i]));
 const bones=nodes.filter(o=>o.isBone),bindPose=Object.fromEntries(bones.map(o=>[o.name.replace(/^mixamorig[:_]?/i,''),o.quaternion.clone()]));
 return {id,root,bones,bindPose};
}
test('all real locally verified catalog GLBs parse and retarget to 18 actual rig variants, finite and translation-free',{skip:localReady?false:'Private local motion/model assets not installed'},async()=>{
 const inventory=JSON.parse(await readFile(catalogDir+'/inventory.json','utf8'));
 const {eligible,rejected}=validateExtendedCatalog(inventory);
 const localMap=new Map(eligible.map(e=>[e.id,e])),loader=new GLTFLoader();let calls=0,verifiedHash=0;
 const lib=createExtendedMotionLibrary(inventory,{maxCached:2,loader:{async loadAsync(url){
  calls++;const id=url.split('/').at(-1).replace(/\.glb$/,''),e=localMap.get(id);
  assert.ok(e,'unallowlisted load');
  const b=await readFile(catalogDir+'/'+e.path);
  assert.equal(b.length,e.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),e.sha256);
  verifiedHash++;
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
 }}});
 const models=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart','sophia_formal'];
 const rigs=[];
 for(const m of models)rigs.push(await target(new URL('../humans/'+m+'.glb',import.meta.url),m));
 const stock=JSON.parse(await readFile(manifestFile,'utf8'));
 for(const m of stock.models)rigs.push(await target(new URL('../local-agent-models/'+m.assetPath,import.meta.url),'stock/'+m.id));
 assert.equal(rigs.length,18);
 let sources=0,pairs=0,samples=0;const failures=[];
 assert.equal(calls,0,'catalog initialization should not load any media');
 for(const e of lib.catalog){
  const source=await lib.load(e.id);
  if(!source){failures.push({id:e.id,source:lib.status(e.id)});continue}
  sources++;
  for(const r of rigs){
   try{
    const ctrl=await lib.bind(r.root,e.id,{bindPose:r.bindPose});
    if(!ctrl)throw Error('target rig incompatible');
    const before=r.bones.map(b=>b.position.clone());
    for(const phase of [.13,.61,.91]){
     if(!ctrl.sample(e.id,phase,{loop:e.loops}))throw Error('sample rejected');
     if(!r.bones.every((b,i)=>Number.isFinite(b.quaternion.length())&&Math.abs(b.quaternion.length()-1)<1e-4&&b.position.equals(before[i])))throw Error('nonfinite or translated pose');
     samples++;
    }
    pairs++;
   }catch(err){failures.push({id:e.id,rig:r.id,error:String(err?.message??err)})}
  }
 }
 console.log(JSON.stringify({catalog:inventory.entries.length,eligible:eligible.length,rejected:rejected.length,sourceRigs:sources,verifiedHash,rigVariants:rigs.length,compatiblePairs:pairs,samples,lazyRequests:calls,maxCache:lib.cachedCount(),failures}));
 assert.equal(sources,eligible.length,'source rig mismatch');
 assert.equal(pairs,eligible.length*rigs.length,'target rig mismatch');
 assert.equal(calls,eligible.length,'lazy cache duplicated an asset load');
 assert.ok(lib.cachedCount()<=2);
 assert.equal(failures.length,0,JSON.stringify(failures.slice(0,5)));
});
