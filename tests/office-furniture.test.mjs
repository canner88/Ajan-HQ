
import test from 'node:test';
import assert from 'node:assert/strict';
import {avatarForAgent} from '../shared-src/avatar-selection.mjs';
import {readFile} from 'node:fs/promises';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {chairBase,deskDetails} from '../shared-src/furniture.js';
const mat=Object.fromEntries(['black','charcoal','frame'].map(k=>[k,new THREE.MeshStandardMaterial()]));
test('actual agent profile selects its designated rig on every page',async()=>{
 const profiles=JSON.parse(await readFile(new URL('../agent-assignments.json',import.meta.url),'utf8')).profiles;
 const cache=JSON.parse(await readFile(new URL('../shared-src/fit-cache.json',import.meta.url),'utf8'));
 const names=Object.keys(cache.entries);
 assert.equal(profiles.length,20);
 for(const profile of profiles)assert.equal(avatarForAgent({profile},'daniel_formal',names),profile.avatar);
 assert.equal(avatarForAgent({profile:{avatar:'unknown'}},'daniel_formal',names),'daniel_formal');
});
test('chair wheel base batches three surfaces and sits at floor height',()=>{
 const g=new THREE.Group();const base=chairBase(g,mat);
 assert.equal(base.children.length,3);
 const b=new THREE.Box3().setFromObject(g);
 assert.ok(b.min.y>=.017&&b.min.y<=.020,b.min.y);
 assert.ok(b.max.y<.13&&b.max.x<.36&&b.min.x>-.36);
});
test('desk detail batches draw calls and preserves footprint',()=>{
 const g=new THREE.Group();deskDetails(g,mat);assert.equal(g.children.length,2);
 const b=new THREE.Box3().setFromObject(g);
 assert.ok(b.min.x>=-1.05&&b.max.x<=1.05&&b.min.z>=-.49&&b.max.z<=.49);
 assert.ok(b.max.y<.81);
});
