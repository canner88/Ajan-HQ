import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from '../shared-src/node_modules/three/build/three.module.js';
import {AMENITIES,createAmenityActions} from '../shared-src/office-amenities-data.mjs';
import {buildOfficeAmenities} from '../shared-src/office-amenities.js';
import {livingFootprint} from '../shared-src/office-living-data.mjs';
const m=Object.fromEntries(['brass','frame','white','chrome'].map(k=>[k,new THREE.MeshStandardMaterial()]));
test('local actions emit one minimal kind and zone, reject invalid or repeated clicks, and end reversibly',()=>{
 const events=[],a=createAmenityActions(e=>events.push(e));assert.deepEqual(a.activate('unknown',0),{ok:false,reason:'invalid'});assert.deepEqual(a.activate('bistro-coffee',NaN),{ok:false,reason:'invalid'});
 for(const row of AMENITIES){const x=a.activate(row.id,1000);assert.ok(x.ok&&x.callbackOk);assert.deepEqual(x.event,{kind:row.kind,zone:row.zone});assert.equal(a.activate(row.id,1001).reason,'cooldown');assert.equal(a.frame(row.id,1000+row.duration/2).active,true);assert.equal(a.frame(row.id,1000+row.duration).active,false);}
 assert.equal(events.length,4);assert.deepEqual(events,AMENITIES.map(a=>({kind:a.kind,zone:a.zone})));
 assert.ok(a.activate(AMENITIES[0].id,1000+AMENITIES[0].cooldown).ok);a.reset();assert.ok(a.status(5000).every(x=>!x.active&&x.cooldown===0));
 const failed=createAmenityActions(()=>{throw Error('callback failed');}).activate('bistro-coffee',3);assert.ok(failed.ok&&!failed.callbackOk);
});
test('all four actual props click, stay on existing furniture envelopes and expose no provider authority',()=>{
 const parent=new THREE.Group(),events=[],x=buildOfficeAmenities(parent,m,e=>events.push(e));assert.deepEqual(new Set(x.interactive.map(o=>o.userData.amenityId)),new Set(AMENITIES.map(a=>a.id)));assert.ok(x.interactive.every(o=>o.isMesh&&o.userData.amenityLabel));
 const meetings={x:4.4,z:4.4,w:2.7,d:.85};
 const fits=(g,f)=>{const b=new THREE.Box3().setFromObject(g);assert.ok(b.min.x>=f.x-f.w/2-.004&&b.max.x<=f.x+f.w/2+.004&&b.min.z>=f.z-f.d/2-.004&&b.max.z<=f.z+f.d/2+.004,g.name+' '+JSON.stringify(b));};
 for(const a of AMENITIES){const g=x.root.getObjectByName('Amenity '+a.id);assert.ok(g);fits(g,a.zone==='meeting'?meetings:livingFootprint(a.footprint));assert.ok(x.activate(a.id,1000).ok);x.tick(1000+a.duration/2);fits(g,a.zone==='meeting'?meetings:livingFootprint(a.footprint));x.tick(1000+a.duration);assert.equal(x.status(1000+a.duration).find(v=>v.id===a.id).active,false);}
 const steam=x.root.getObjectByName('Coffee steam (visual only)'),drops=x.root.getObjectByName('Garden droplets (visual only)');assert.ok(steam&&drops);x.reset();assert.ok(!steam.visible&&!drops.visible);fits(steam,livingFootprint('bistro-counter'));fits(drops,livingFootprint('garden-plant-east1'));assert.equal(events.length,4);
 let meshes=0,triangles=0;x.root.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});console.log('Amenity geometry '+JSON.stringify({meshes,triangles}));assert.ok(meshes<=55);assert.ok(triangles<10000);
});
