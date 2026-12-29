import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose,applyBlend,applyLocomotion} from '../../shared-src/human.js';
import {addDetailedWorkstation} from '../../shared-src/furniture.js';import {inside} from '../../shared-src/collision-math.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function geometry(name){const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;}
test('ten real rigs remain clear of desk accessories in all seated endpoints, blends and rise',async()=>{
 const mat=Object.fromEntries(['black','frame','charcoal','chrome','gray','white','walnut'].map(k=>[k,new THREE.MeshStandardMaterial()]));
 let sampled=0;const hits=[];
 for(const [i,name] of HUMAN_FILES.entries()){const a=poseRig(await geometry(name)),p=new THREE.Group(),carrier=new THREE.Group();carrier.position.z=.87;carrier.rotation.y=Math.PI;p.add(carrier);carrier.add(a.root);a.name=name;
  const desk=new THREE.Group();desk.scale.x=1.9/2.1;p.add(desk);const kit=addDetailedWorkstation(desk,mat,i);p.updateMatrixWorld(true);const boxes=[];
  kit.traverse(o=>{if(!o.isMesh)return;const b=new THREE.Box3().setFromObject(o);boxes.push({min:b.min.toArray(),max:b.max.toArray()})});
  function sample(label){p.updateMatrixWorld(true);const v=new THREE.Vector3();a.root.traverse(m=>{if(!m.isSkinnedMesh)return;m.skeleton.update();for(let j=0;j<m.geometry.attributes.position.count;j++){m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld);sampled++;if(boxes.some(b=>inside(v,b,.004))&&hits.length<20) hits.push({name,label,point:v.toArray()})}})}
  for(const p of Object.keys(a.poses)){applyPose(a,p);sample(p)}
  for(const p of Object.keys(a.poses).filter(p=>!p.startsWith('withdraw'))){applyBlend(a,p,p.startsWith('work')?'withdrawHigh':'withdrawLow',.5);sample(p+' blended')}
  for(let j=0;j<=16;j++){const u=j/16;carrier.position.z=.87+.13*u;applyLocomotion(a,{mode:'transition',progress:u});sample('rise '+u)}
 }
 console.log('detailed accessory vertices',sampled,'deep hits',hits.length,JSON.stringify(hits.slice(0,3)));assert.equal(hits.length,0)
});
