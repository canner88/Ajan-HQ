import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {GLTFLoader} from '../shared-src/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import {addDetailedWorkstation,makeIslandLight,placeCabinetWithin,CABINET_FIT} from '../shared-src/furniture.js';
import {ISLANDS} from '../shared-src/office-layout.mjs';
globalThis.self??=globalThis;globalThis.ProgressEvent??=class ProgressEvent {};
const mat=Object.fromEntries(['black','frame','charcoal','chrome','gray','white','walnut'].map(k=>[k,new THREE.MeshStandardMaterial()]));
test('desk v14 detail modules fit the workstation envelope; lamp, notebook and tower are actual geometry',()=>{
 for(let i=0;i<13;i++){const p=new THREE.Group(),g=addDetailedWorkstation(p,mat,i);p.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g);
 assert.ok(b.min.x>=-1.05&&b.max.x<=1.05&&b.min.z>=-.49&&b.max.z<=.49,JSON.stringify(b));
 assert.ok(b.min.y>=.799&&b.max.y<=1.26,JSON.stringify(b));
 let mesh=0,n=0;g.traverse(o=>{if(o.isMesh){mesh++;n+=o.geometry.attributes.position.count;assert.ok([...o.geometry.attributes.position.array].every(Number.isFinite))}});
 assert.ok(mesh>8&&n<25000);assert.ok(g.getObjectByName('Powder-coated workstation tower'));if(i%4===0||i===12)assert.ok(g.getObjectByName('Adjustable task lamp'));}
});
test('suspended fixtures remain clear of heads and floor, three independent modules',()=>{
 const p=new THREE.Group();for(const a of ISLANDS){const g=makeIslandLight(p,mat,a);p.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g);assert.ok(b.min.y>2.48&&b.max.y<2.96);assert.ok(b.min.x>a.x-1.9&&b.max.x<a.x+1.9)}assert.equal(p.children.length,3)
});
test('actual optimized licensed cabinet fits the already registered obstacle, floor baseline and closed drawer geometry',async()=>{
 const bytes=await readFile(new URL('../shared-assets/drawer_cabinet_polyhaven.glb',import.meta.url)),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+len));
 const triangleCount=json.meshes.reduce((n,m)=>n+m.primitives.reduce((q,p)=>q+json.accessors[p.indices].count/3,0),0);assert.ok(triangleCount>5000&&triangleCount<6500);
 assert.ok(json.images.length>=2&&json.materials.some(m=>m.normalTexture));
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+len).toString('base64');delete json.extensionsUsed;delete json.extensionsRequired;delete json.images;delete json.textures;json.materials=json.materials.map(m=>({name:m.name}));
 const src=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const parent=new THREE.Group(),g=placeCabinetWithin(parent,src,-5.8,-5.13),b=new THREE.Box3().setFromObject(g);
 assert.ok(Math.abs(b.min.y)<.001&&Math.abs(b.max.y-CABINET_FIT.height)<.001);assert.ok(b.min.x>=-6.3&&b.max.x<=-5.3&&b.min.z>=-5.355&&b.max.z<=-4.905);
});
