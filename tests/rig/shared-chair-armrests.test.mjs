import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from '../../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {HUMAN_FILES,poseRig,applyPose,applyBlend,applyLocomotion} from '../../shared-src/human.js';
import {ARMRESTS,finishChairSeat} from '../../shared-src/furniture.js';
import {inside} from '../../shared-src/collision-math.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
async function geometry(name){const bytes=await readFile(new URL('../../humans/'+name+'.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));return (await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;}
test('armrests follow seat height and do not penetrate ten actual avatars during poses and rising',async()=>{
 const fit=JSON.parse(await readFile(new URL('../../shared-src/fit-cache.json',import.meta.url),'utf8')).entries;
 const hits=[];let count=0;
 for(const name of HUMAN_FILES){const a=poseRig(await geometry(name)),g=new THREE.Group();g.position.z=.87;g.rotation.y=Math.PI;g.add(a.root);a.name=name;
  const seat=new THREE.Group();seat.position.set(0,fit[name].seatY,.96);const mat={frame:new THREE.MeshStandardMaterial(),black:new THREE.MeshStandardMaterial()};const assembly=finishChairSeat(seat,mat);
  seat.updateMatrixWorld(true);const bbox=new THREE.Box3().setFromObject(assembly);assert.ok(bbox.min.x>=-.36&&bbox.max.x<=.36);assert.ok(bbox.min.z>=.52&&bbox.max.z<=1.4);
  function sample(label,slide=0){g.updateMatrixWorld(true);const boxes=ARMRESTS.map(o=>({min:[o.x-o.w/2,fit[name].seatY+o.y-o.h/2,.96+slide+o.z-o.d/2],max:[o.x+o.w/2,fit[name].seatY+o.y+o.h/2,.96+slide+o.z+o.d/2]}));const v=new THREE.Vector3();
   a.root.traverse(m=>{if(!m.isSkinnedMesh)return;m.skeleton.update();for(let j=0;j<m.geometry.attributes.position.count;j++){m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld);count++;if(boxes.some(b=>inside(v,b,.004))&&hits.length<20)hits.push({name,label,p:v.toArray()});}});
  }
  for(const p of Object.keys(a.poses)){applyPose(a,p);sample(p)}
  for(const p of Object.keys(a.poses).filter(p=>!p.startsWith('withdraw'))){applyBlend(a,p,p.startsWith('work')?'withdrawHigh':'withdrawLow',.5);sample(p+'-blend')}
  for(let i=0;i<=24;i++){const u=i/24;g.position.z=.87+.13*u;applyLocomotion(a,{mode:'transition',progress:u});sample('rise '+u,.94*u)}
 }
 console.log('armrest vertices',count,'deep hits',hits.length,JSON.stringify(hits.slice(0,4)));assert.equal(hits.length,0);
});
