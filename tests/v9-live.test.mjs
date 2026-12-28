import test from 'node:test';
import assert from 'node:assert/strict';
import {liveSummary,bridgeCommand} from '../studio-src/v9-live.mjs';
import {workstationState} from '../studio-src/v8-live.mjs';
const now=Date.now(),t={id:'task-01',status:'review'},r={source:'codex-cli',runId:'run-01',taskId:t.id,phase:'working',observedAt:new Date(now-1000).toISOString()};
test('V9 status deduplicates same source and run; stale terminal and test distinct',()=>{
 const x=liveSummary({tasks:[t],providerEvents:{runs:[r,{...r,source:'manual-test'},{...r,runId:'old-01',observedAt:new Date(now-180000).toISOString()},{...r,runId:'finished-01',phase:'done'}]},telemetry:{runs:[r]}},now);
 assert.equal(x.actual.length,3);assert.equal(x.active.length,1);assert.equal(x.stale.length,1);assert.equal(x.tests.length,1);assert.deepEqual(x.activeTasks,[t.id]);
});
test('V9 accepts only known safe task id in CLI command',()=>{assert.match(bridgeCommand(t.id,[t]),/task-01 --accept-codex-json$/);assert.throws(()=>bridgeCommand('task-01 & echo x',[t]));assert.throws(()=>bridgeCommand('task-02',[t]));});
test('Manual test cannot shadow a real provider record for same task',()=>{const x=workstationState({providerEvents:{runs:[r,{...r,source:'manual-test',phase:'error',observedAt:new Date(now).toISOString()}]}},t,now);assert.equal(x.visual,'running');assert.equal(x.observed.source,'codex-cli')});
test('Overflow keeps a live task visible without creating extra physical desks',async()=>{
 const {officeSlots}=await import('../studio-src/model.js');
 const tasks=Array.from({length:9},(_,i)=>({id:'task-'+(10+i),project:'agent-office',status:i===0?'done':'review',lastEvent:new Date(now+i).toISOString()}));
 const p={tasks,providerEvents:{runs:[{...r,taskId:tasks[0].id}]}};
 const slots=officeSlots(p);
 assert.equal(slots.length,8);
 assert.ok(slots.some(s=>s.task.id===tasks[0].id));
 assert.equal(new Set(slots.map(s=>s.x+','+s.z)).size,8);
});
