import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTENSION_BOUNDS,EXTENSION_DOORS,EXTENSION_ZONES,EXTENSION_FOOTPRINTS} from '../shared-src/office-extension-data.mjs';
const inside=(x,z,r=.30)=>x>=-13.98+r&&x<=-7.2&&z>=-5.48+r&&z<=5.48-r;
const walls=[...EXTENSION_FOOTPRINTS,{x:-8,z:-3.1,w:.1,d:4.7},{x:-8,z:3.1,w:.1,d:4.7}];
const free=(x,z,r=.30)=>inside(x,z,r)&&!walls.some(f=>{const dx=x-Math.max(f.x-f.w/2,Math.min(x,f.x+f.w/2)),dz=z-Math.max(f.z-f.d/2,Math.min(z,f.z+f.d/2));return Math.hypot(dx,dz)<r-1e-7;});
test('west wing has exactly three distinct shared spaces; all furniture stays in bounds',()=>{assert.equal(EXTENSION_ZONES.length,3);assert.equal(new Set(EXTENSION_ZONES.map(z=>z.id)).size,3);for(const f of EXTENSION_FOOTPRINTS){assert.ok(f.x-f.w/2>=EXTENSION_BOUNDS.xmin-.000001);assert.ok(f.x+f.w/2<=EXTENSION_BOUNDS.xmax+.000001);assert.ok(f.z-f.d/2>=EXTENSION_BOUNDS.zmin-.000001);assert.ok(f.z+f.d/2<=EXTENSION_BOUNDS.zmax+.000001);}});
test('three doorway apertures are clear for capsule radius .3; every room waypoint reachable from existing office',()=>{for(const d of EXTENSION_DOORS){assert.equal(free(d.x,d.z),true,'door '+d.z);assert.equal(free(d.x+.5,d.z),true);assert.equal(free(d.x-.5,d.z),true);}
 const cell=.1,start=[-7.3,0],queue=[[0,0]],seen=new Set(['0,0']);for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){const t=[x+dx,z+dz],key=t.join(',');if(seen.has(key))continue;if(free(start[0]+t[0]*cell,start[1]+t[1]*cell)){seen.add(key);queue.push(t);}}}
 for(const zone of EXTENSION_ZONES){const key=[Math.round((zone.waypoint[0]-start[0])/cell),Math.round((zone.waypoint[1]-start[1])/cell)].join(',');assert.ok(seen.has(key),zone.id+' unreachable');}});
test('individual furniture footprints do not penetrate each other',()=>{const all=EXTENSION_FOOTPRINTS.filter(f=>f.kind==='furniture');for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],b=all[j];const xx=(a.w+b.w)/2-Math.abs(a.x-b.x),zz=(a.d+b.d)/2-Math.abs(a.z-b.z);assert.ok(!(xx>.006&&zz>.006),a.id+' overlapping '+b.id);}});

test('actual Three.js room builder exposes only real room displays with bounded geometry',async()=>{
 const THREE=await import('../shared-src/node_modules/three/build/three.module.js');
 const {buildOfficeExtension}=await import('../shared-src/office-extension.js');
 const canvas={width:512,height:288,getContext(){return {fillStyle:'',font:'',fillRect(){},fillText(){}};}};
 const old=globalThis.document;Object.defineProperty(globalThis,'document',{value:{createElement:()=>({...canvas})},configurable:true});
 try{
  const mat=Object.fromEntries(['roomTile','frame','walnut','veneer','textile','chrome','charcoal','black','screen','glass'].map(k=>[k,new THREE.MeshStandardMaterial({color:'#999999'})]));
  const parent=new THREE.Group(), seen=[];const wing=buildOfficeExtension(parent,mat,(x,z,w,d)=>seen.push({x,z,w,d}),()=>[]);
  assert.equal(parent.children.length,2);assert.equal(wing.ceiling.parent,parent);assert.equal(wing.interactive.length,3);
  assert.deepEqual(wing.interactive.map(o=>o.userData.zoneId),EXTENSION_ZONES.map(z=>z.id));
  assert.equal(seen.length,EXTENSION_FOOTPRINTS.length);
  const bounds=new THREE.Box3().setFromObject(wing.root);
  assert.ok(bounds.min.x>=-14.03&&bounds.max.x<=-7.97,'x bounds '+bounds.min.x+','+bounds.max.x);
  assert.ok(bounds.min.z>=-5.53&&bounds.max.z<=5.53,'z bounds '+bounds.min.z+','+bounds.max.z);
  assert.ok(bounds.min.y>=-.16&&bounds.max.y<=2.85,'y bounds');
  let count=0;wing.root.traverse(o=>{if(o.isMesh){count++;assert.ok(o.geometry.attributes.position.count>0);}});
  assert.ok(count>=150 && count<700,'geometry details '+count);
  wing.draw({tasks:[]},{status:'connected',agents:[]});
 }finally{if(old===undefined)delete globalThis.document;else Object.defineProperty(globalThis,'document',{value:old,configurable:true});}
});
