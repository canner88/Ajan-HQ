import test from 'node:test';
import assert from 'node:assert/strict';
import {workstationState,observationForTask} from '../studio-src/v8-live.mjs';
const task={id:'t1',status:'review'},now=Date.now(),event={taskId:'t1',source:'codex-cli',runId:'r1',phase:'working',observedAt:new Date(now-500).toISOString()};
test('fresh explicitly ingested observation drives visual, not queue state',()=>{const d={providerEvents:{runs:[event]}};const v=workstationState(d,task,now);assert.equal(v.queue,'review');assert.equal(v.visual,'running');assert.equal(v.fresh,true)});
test('stale and manual test data never masquerade as actual working',()=>{assert.equal(workstationState({providerEvents:{runs:[{...event,observedAt:new Date(now-130000).toISOString()}]}},task,now).visual,'review');assert.equal(workstationState({providerEvents:{runs:[{...event,source:'manual-test'}]}},task,now).visual,'review');assert.equal(workstationState({},task,now).observed,null)});
test('newest observation wins across providers, separates waiting pose',()=>{const d={telemetry:{runs:[{...event,status:'running',phase:undefined}]},providerEvents:{runs:[{...event,phase:'waiting',observedAt:new Date(now).toISOString()}]}};assert.equal(observationForTask(d,'t1',now).phase,'waiting');assert.equal(workstationState(d,task,now).visual,'awaiting_owner')});
