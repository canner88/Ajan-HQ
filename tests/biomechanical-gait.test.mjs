import test from 'node:test';
import assert from 'node:assert/strict';
import {gaitFoot,gaitReference,gaitTorso,CYCLE_METERS,STANCE_FRACTION,advanceTravelPhase,SHORT_STRIDE,gaitClearanceProfile} from '../shared-src/biomechanical-gait.mjs';
import data from '../shared-src/gait-reference.json' with {type:'json'};
test('real reference provenance and sampled periodic curves',()=>{
 assert.equal(data.participants,24);assert.equal(data.license,'CC-BY-4.0');
 for(const values of Object.values(data.curves)){assert.equal(values.length,51);assert.ok(values.every(Number.isFinite));assert.equal(values[0],values.at(-1))}
 assert.ok(gaitReference(.72).knee_flexion>55);assert.ok(gaitReference(.4).knee_flexion<10);
 assert.deepEqual(gaitReference(0),gaitReference(1));
});
test('stance contacts have no longitudinal sliding, alternating swing and no flight',()=>{
 let peak=0,dual=0;
 for(let i=0;i<600;i++){const p=i/600,a=gaitFoot(p),b=gaitFoot(p+.5);assert.ok(a.stance||b.stance);if(a.stance&&b.stance)dual++;
  if(a.stance){assert.equal(a.y,0);assert.ok(Math.abs(a.z+CYCLE_METERS*p-CYCLE_METERS*STANCE_FRACTION*.5)<1e-9)}
  else peak=Math.max(peak,a.y);
  assert.ok(Math.abs(a.pitch)<=.105&&Math.abs(a.turnout)<=.06);assert.ok(Math.abs(gaitTorso(p).shift)<=.012);
 }
 assert.ok(peak>.055&&peak<.085);assert.ok(dual>=118&&dual<=122);
});
test('foot path stays continuous through phase boundaries',()=>{
 for(const p of [0,.6,1]){const a=gaitFoot(p-.000001),b=gaitFoot(p+.000001);assert.ok(Math.abs(a.z-b.z)<.00001);assert.ok(Math.abs(a.y-b.y)<.00001)}
});

test('travel phase follows actual meters at both stride sizes and cadence is not a rapid shuffle',()=>{assert.ok(.87/CYCLE_METERS*120<125);for(const stride of [1,SHORT_STRIDE,gaitClearanceProfile('agent-model-04').short]){const p=.25,d=.09,n=advanceTravelPhase(p,d,stride,stride);assert.ok(Math.abs((n-p)*CYCLE_METERS*stride-d)<1e-9)}const p=.35,n=advanceTravelPhase(p,0,1,.70);assert.ok(Math.abs(gaitFoot(p).z*.70-gaitFoot(n).z)<1e-8)});
