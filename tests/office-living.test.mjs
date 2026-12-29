import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {LIVING_BOUNDS,LIVING_DOORS,LIVING_ZONES,LIVING_FOOTPRINTS,livingFootprint} from '../shared-src/office-living-data.mjs';
import {buildOfficeLiving} from '../shared-src/office-living.js';
import {boxRect,walkable} from '../shared-src/walk.mjs';
import {batchStatic} from '../shared-src/static-batching.js';
const materials=Object.fromEntries(['roomTile','walnut','veneer','frame','charcoal','white','chrome','black','glass','screen','brass'].map(k=>[k,new THREE.MeshStandardMaterial(k==='glass'?{transparent:true,opacity:.12}:{})]));
function build(){const p=new THREE.Group(),registered=[];return {...buildOfficeLiving(p,materials,(x,z,w,d)=>registered.push({x,z,w,d})),p,registered}}
function stats(root){let meshes=0,tris=0;root.traverse(o=>{if(o.isMesh){meshes++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});return {meshes,tris};}
test('four independent living room zones, registered walls/furniture within wing',()=>{
 assert.deepEqual(LIVING_ZONES.map(z=>z.id),['bistro','library','living','winter-garden']);assert.equal(LIVING_DOORS.length,4);
 assert.equal(new Set(LIVING_FOOTPRINTS.map(f=>f.id)).size,LIVING_FOOTPRINTS.length);
 for(const f of LIVING_FOOTPRINTS){assert.ok(f.w>0&&f.d>0);assert.ok(f.x-f.w/2>=LIVING_BOUNDS.xmin-1e-7&&f.x+f.w/2<=LIVING_BOUNDS.xmax+1e-7,f.id);assert.ok(f.z-f.d/2>=LIVING_BOUNDS.zmin-1e-7&&f.z+f.d/2<=LIVING_BOUNDS.zmax+1e-7,f.id);}
 const x=build();assert.equal(x.registered.length,LIVING_FOOTPRINTS.length);assert.deepEqual(x.registered,LIVING_FOOTPRINTS.map(({x,z,w,d})=>({x,z,w,d})));
 assert.deepEqual(x.interactive.map(o=>o.userData.zoneId),LIVING_ZONES.map(z=>z.id));assert.deepEqual(Object.keys(x.cutaway),['west','east','south']);assert.ok(Object.values(x.cutaway).every(g=>g.children.length>4));
});
test('central aisle, four open doors and every room waypoint reachable with real player radius',()=>{
 const obstacles=LIVING_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)),limits={...LIVING_BOUNDS};
 for(let z=5.7;z<12.15;z+=.15)assert.ok(walkable(0,z,obstacles,.23,limits),'aisle obstruction '+z);
 for(const d of LIVING_DOORS){for(let t=0;t<=1;t+=.1)assert.ok(walkable(d.x+t*Math.sign(d.x)*.8,d.z,obstacles,.23,limits),'door '+d.x+','+d.z);}
 // Grid BFS from the central entrance; test all camera/waypoint and reachable
 // functional furniture approaches rather than just room labels.
 const q=[[0,5.8]],seen=new Set(['0,0']),step=.1;let head=0;while(head<q.length){const [x,z]=q[head++];for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const nx=x+dx,nz=z+dz,k=Math.round(nx/step)+','+Math.round((nz-5.8)/step);if(!seen.has(k)&&walkable(nx,nz,obstacles,.23,limits)){seen.add(k);q.push([nx,nz]);}}}
 function reachable(x,z){return q.some(p=>Math.hypot(p[0]-x,p[1]-z)<.16);}
 for(const room of LIVING_ZONES){assert.ok(reachable(...room.waypoint),room.id+' waypoint');assert.ok(reachable(room.camera[0],room.camera[2]),room.id+' camera');}
 for(const [x,z] of [[-6.70,7.22],[-4.35,5.75],[6.55,7.22],[4.55,6.55],[-4.0,11.1],[-3.7,10.8],[4.2,11.2],[6.4,10.03]])assert.ok(reachable(x,z),'functional approach '+x+','+z);
 assert.ok(!walkable(-4.35,7.22,obstacles,.23,limits));assert.ok(!walkable(7.95,9,obstacles,.23,limits));
});
test('every furniture mesh stays inside its exact registered envelope; static batching preserves geometry',()=>{
 const x=build();for(const f of LIVING_FOOTPRINTS.filter(v=>v.kind==='furniture')){const g=x.root.getObjectByName('Living furniture '+f.id);assert.ok(g,f.id);const b=new THREE.Box3().setFromObject(g);const eps=.0025;assert.ok(b.min.x>=f.x-f.w/2-eps&&b.max.x<=f.x+f.w/2+eps&&b.min.z>=f.z-f.d/2-eps&&b.max.z<=f.z+f.d/2+eps,f.id+' '+JSON.stringify(b));assert.ok(b.min.y>=-.011&&b.max.y<=2.3);}
 const before=stats(x.p);batchStatic(x.root,{exclude:[...x.interactive,...Object.values(x.cutaway)]});for(const wall of Object.values(x.cutaway))batchStatic(wall);batchStatic(x.ceiling);const after=stats(x.p);
 console.log('Living wing geometry: '+JSON.stringify({before,after}));assert.equal(after.tris,before.tris);assert.ok(after.meshes<100,'draw meshes '+after.meshes);assert.ok(after.tris<45000,'triangles '+after.tris);assert.ok(after.meshes<before.meshes*.35);
});

