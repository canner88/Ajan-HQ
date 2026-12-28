import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {TABLE,KEYBOARD} from '../shared-src/collision-math.mjs';
import {enhanceStation,enhanceChair} from '../shared-src/office-station-quality.js';
const mat=Object.fromEntries(['frame','walnut','charcoal','white'].map(k=>[k,new THREE.MeshStandardMaterial()]));
const eps=.00001;
test('desk details stay within the original desk footprint and do not enter seated keyboard/reach region',()=>{
 for(let i=0;i<10;i++){
  const g=new THREE.Group(), root=enhanceStation(g,mat,i);
  const b=new THREE.Box3().setFromObject(root);
  assert.ok(b.min.x>=TABLE.min[0]-eps&&b.max.x<=TABLE.max[0]+eps);
  assert.ok(b.min.z>=TABLE.min[2]-eps&&b.max.z<=TABLE.max[2]+eps);
  assert.ok(b.min.y>=.14&&b.max.y<=1.12);
  assert.equal(root.children.length,4);
  // Actual transformed vertices, not a broad merged AABB. No extra contact surface
  // in the keyboard or the central working area above the table.
  root.traverse(o=>{
   if(!o.isMesh)return;
   const a=o.geometry.attributes.position;
   for(let n=0;n<a.count;n++){
    const [x,y,z]=[a.getX(n),a.getY(n),a.getZ(n)];
    assert.ok(!(x>KEYBOARD.min[0]&&x<KEYBOARD.max[0]&&y>KEYBOARD.min[1]&&y<1.17&&z>KEYBOARD.min[2]&&z<KEYBOARD.max[2]));
    assert.ok(!(Math.abs(x)<.52&&y>TABLE.max[1]+eps&&z>-.14),'central work area');
   }
  });
 }
});
test('rear chair geometry is entirely behind the existing body-facing contact surface and stays inside chair footprint',()=>{
 const rear=new THREE.Group(),base=new THREE.Group();base.add(rear);
 const root=enhanceChair(rear,mat),b=new THREE.Box3().setFromObject(root);
 assert.ok(b.min.z>=.049&&b.max.z<=.10);
 assert.ok(b.min.x>=-.245&&b.max.x<=.245&&b.min.y>=-.275&&b.max.y<=.275);
 assert.equal(root.children.length,2);
 for(const z of [1.14,1.158,1.28]){
  rear.position.set(0,.77,z);const world=new THREE.Box3().setFromObject(root);
  assert.ok(world.max.z<.96+.44);
 }
});
test('new detail is economical and finite',()=>{
 const g=new THREE.Group();enhanceStation(g,mat,9);enhanceChair(g,mat);
 let mesh=0,vertices=0;g.traverse(o=>{if(!o.isMesh)return;mesh++;vertices+=o.geometry.attributes.position.count;assert.ok([...o.geometry.attributes.position.array].every(Number.isFinite))});
 assert.equal(mesh,6);assert.ok(vertices<5000,vertices);
});

