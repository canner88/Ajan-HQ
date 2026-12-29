import test from 'node:test';import assert from 'node:assert/strict';
import {motionCurve,postureMix,facePose,fingerTap} from '../shared-src/human-performance.mjs';
test('authored motion samples loop continuously and formal and casual gait are genuinely different',()=>{
 for(const k of ['formal','casual','standing','seated']){
  assert.deepEqual(motionCurve(k,0),motionCurve(k,1));
  assert.notDeepEqual(motionCurve(k,0),motionCurve(k,.5));
  for(let i=0;i<100;i++)assert.ok(Object.values(motionCurve(k,i/100)).flat().every(Number.isFinite));
 }
 assert.notDeepEqual(motionCurve('formal',.5),motionCurve('casual',.5));
});
test('distinct posture holds vary by person without step discontinuities',()=>{
 let varied=0,held=0;for(let i=0;i<600;i++){const t=i/60,a=postureMix(t,1),b=postureMix(t,2);assert.ok(a>=.15&&a<=.85);if(Math.abs(a-b)>.02)varied++;const c=postureMix(t+.01,1);assert.ok(Math.abs(a-c)<.02);if(a===c)held++}assert.ok(varied>350);assert.ok(held>100);
});
test('blinks have natural closed and open intervals; face weights and speech input are bounded',()=>{
 let blink=0,open=0,unique=0;for(let i=0;i<3600;i++){const t=i/60,a=facePose(t,1,'running'),b=facePose(t,2,'queued');for(const v of Object.values(a))assert.ok(v>=0&&v<=1);if(a.eyeBlinkLeft>.8)blink++;if(a.eyeBlinkLeft===0)open++;if(Math.abs(a.eyeBlinkLeft-b.eyeBlinkLeft)>.2)unique++}assert.ok(blink>15&&blink<200);assert.ok(open>3000);assert.ok(unique>30);assert.equal(facePose(1,1,'running',0).jawOpen,0);assert.ok(facePose(1,1,'running',1).jawOpen>.4);
});
test('individual typing fingers activate separately, rather than all moving continuously',()=>{
 for(const side of ['Left','Right'])for(let i=0;i<600;i++){const pulses=Array.from({length:4},(_,j)=>fingerTap(i/60,3,j,side));assert.ok(pulses.filter(x=>x>0).length<=1);assert.ok(pulses.every(x=>x>=0&&x<=1));}
});
