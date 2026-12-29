import test from 'node:test';import assert from 'node:assert/strict';import {factoryLayout,shadowFootprints} from '../shared-src/office-depth.js';
test('factory-reference props remain entirely beyond office glass',()=>{const rows=factoryLayout();assert.ok(rows.length>=45);for(const r of rows){assert.ok(r.x-r.w/2>=7.99||r.z-r.d/2>=5.49,r.kind+' intrudes into office');assert.ok(r.w>0&&r.h>0&&r.d>0)}assert.ok(rows.some(r=>r.kind==='lamp'));assert.ok(rows.some(r=>r.kind==='yellow'));});
test('contact shadows align with both facing directions of real desk geometry',()=>{const r=shadowFootprints([{x:1,z:2,rotation:0},{x:-1,z:-2,rotation:Math.PI}]);assert.equal(r.length,8);assert.equal(r[1].z,2.96);assert.equal(r[3].z,-2.96);assert.ok(Math.abs(r[3].x+1)<.00001);});

test('living wing replaces south factory hall without overlapping',()=>{assert.ok(factoryLayout(false).every(r=>r.x-r.w/2>=7.99));});
