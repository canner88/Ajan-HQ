import {LIVING_FOOTPRINTS} from '../shared-src/office-living-data.mjs';
import {OFFICE_STATIONS,ISLANDS,ISLAND_SPINE_WIDTH,stationFootprint} from '../shared-src/office-layout.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {ZONES,NEW_FOOTPRINTS,zoneSummary,metricText} from '../shared-src/office-zone-data.mjs';import {EXTENSION_FOOTPRINTS} from '../shared-src/office-extension-data.mjs';import {boxRect,walkable,walkStep} from '../shared-src/walk.mjs';
const existing=[[-6.65,2.95,2.5,.09],[-3.65,2.95,1,.09],[-3.1,4.22,.09,2.55],[3.25,2.95,1.55,.09],[6.8,2.95,2.4,.09],[2.47,4.22,.09,2.55],[4.4,4.4,2.7,.85],[5.9,-4.65,1.5,.7],[-7.15,-4.55,.8,.8],[7.1,-4.5,.8,.8],[3.6,3.62,.57,.57],[5.15,3.62,.57,.57],[-7.18,4.32,.9,.39]];
for(let k=0;k<5;k++)existing.push([-5.8+k*1.04,-5.13,1,.45]);
for(const station of OFFICE_STATIONS){const fp=stationFootprint(station);for(const f of [fp.desk,fp.chair])existing.push([f.x,f.z,f.w,f.d]);}for(const a of ISLANDS)existing.push([a.x,a.z,ISLAND_SPINE_WIDTH,.10]);
const obstacles=[...existing.map(x=>boxRect(...x)),...NEW_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)),...EXTENSION_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)),...LIVING_FOOTPRINTS.map(f=>boxRect(f.x,f.z,f.w,f.d)),boxRect(-4.55,5.44,6.8,.12),boxRect(4.55,5.44,6.8,.12),boxRect(-8,-3.16,.16,4.68),boxRect(-8,3.16,.16,4.68)];
test('thirteen zones share one office and do not obstruct the spawn',()=>{assert.equal(new Set(ZONES.map(z=>z.id)).size,13);assert.ok(walkable(0,3.7,obstacles));for(const f of NEW_FOOTPRINTS)assert.equal(walkable(f.x,f.z,obstacles),false);});
test('every zone has a reachable interior waypoint',()=>{
 const step=.1,start=[0,3.7],seen=new Set(['0,0']),queue=[[0,0]];
 for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){const next=[x+dx,z+dz],key=next.join(',');if(seen.has(key))continue;const px=start[0]+next[0]*step,pz=start[1]+next[1]*step;if(walkable(px,pz,obstacles)){seen.add(key);queue.push(next)}}}
 for(const z of ZONES){const key=[Math.round((z.waypoint[0]-start[0])/step),Math.round((z.waypoint[1]-start[1])/step)].join(',');assert.ok(seen.has(key),z.id+' waypoint is blocked');}
});
test('zone boards distinguish disconnected from zero and reflect only observed values',()=>{assert.equal(metricText(null),'Doğrulanmadı');assert.deepEqual(zoneSummary('office',null,null).map(v=>v[1]),[null,null,null]);const state={tasks:[{status:'review'},{status:'done'},{status:'blocked'}]},presence={status:'connected',agents:[{phase:'working'},{phase:'idle'}]};assert.deepEqual(zoneSummary('office',state,presence).map(v=>v[1]),[2,1,3]);assert.deepEqual(zoneSummary('qa',state,presence).map(v=>v[1]),[1,1,1]);assert.equal(zoneSummary('coffee',state,presence).length,0)});
