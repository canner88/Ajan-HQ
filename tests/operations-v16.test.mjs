import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOperations} from '../shared-src/operations-model.mjs';
import {validateProviderEventFile,providerEventView} from '../src/v8-events.mjs';
const now=Date.parse('2026-12-29T10:00:00Z'),stamp=new Date(now-1000).toISOString();
const task=(id,status='running',project='agent-office')=>({id,title:id,project,status,depends:[]});
const tasks=[task('task-aa'),task('task-bb','awaiting_owner'),task('task-cc','blocked'),task('task-dd','review'),task('task-other','running','ebru')];
const state={tasks},agent='a'.repeat(24);
const event=(id,run,taskId,extra={})=>({source:'codex-cli',eventId:id,runId:run,taskId,kind:'start',observedAt:stamp,...extra});
const view=events=>providerEventView(validateProviderEventFile({version:1,events},state,now),now);
test('explicit parent, source, model, measured usage and wrong scope become a real tree and alert',()=>{
 const pv=view([event('evt-1','run-root','task-aa',{model:'gpt-5.4',agentId:agent,observedProject:'agent-office'}),event('evt-2','run-child','task-aa',{parentRunId:'run-root',agentId:agent,observedProject:'ebru',model:'claude-test',usage:{basis:'provider-cumulative',inputTokens:42,outputTokens:10}})]);
 const v=buildOperations({tasks,providerEvents:pv},{status:'connected',agents:[{id:agent,name:'Boss',phase:'working'}]},now);
 assert.equal(v.roots.length,1);assert.equal(v.roots[0].children[0].runId,'run-child');
 const child=v.roots[0].children[0];assert.equal(child.model,'claude-test');assert.equal(child.inputTokens,42);
 assert.equal(child.agentName,'Boss');assert.equal(child.scope,'mismatch');assert.ok(v.alerts.some(a=>a.kind==='scope'));
 assert.ok(v.alerts.some(a=>a.kind==='approval'));assert.ok(v.alerts.some(a=>a.kind==='blocked'));assert.ok(v.alerts.some(a=>a.kind==='review'));
});
test('unknown project and parent stay unknown; stale scope does not claim wrong project',()=>{
 const fresh=view([event('evt-1','run-root','task-aa',{parentRunId:'unseen-run'}),event('evt-2','run-hidden','task-other')]);
 const v=buildOperations({tasks,providerEvents:fresh},{status:'unavailable',agents:[]},now);
 assert.equal(v.runs.length,1);assert.equal(v.runs[0].scope,'unknown');assert.equal(v.roots[0].parentUnavailable,true);assert.equal(v.runs[0].model,null);assert.equal(v.runs[0].inputTokens,null);
 assert.ok(!v.alerts.some(a=>a.kind==='scope'));
 const older=view([event('evt-1','run-root','task-aa',{observedProject:'ebru',observedAt:new Date(now-180000).toISOString()})]);
 const aged=buildOperations({tasks,providerEvents:older},null,now);
 assert.equal(aged.runs[0].phase,'unknown');assert.ok(aged.alerts.some(a=>a.kind==='stale'));assert.ok(!aged.alerts.some(a=>a.kind==='scope'));
});
test('run ancestry cannot self-parent, form a cycle or silently change assignment identity',()=>{
 assert.throws(()=>view([event('evt-1','run-root','task-aa',{parentRunId:'run-root'})]),/parent/);
 assert.throws(()=>view([event('evt-1','run-root','task-aa',{parentRunId:'run-child'}),event('evt-2','run-child','task-aa',{parentRunId:'run-root'})]),/cycle/);
 assert.throws(()=>view([event('evt-1','run-root','task-aa',{agentId:agent}),event('evt-2','run-root','task-aa',{agentId:'b'.repeat(24)})]),/identity changed/);
 assert.throws(()=>view([event('evt-1','run-root','task-aa',{model:'sk-test-secret'})]),/Invalid model/);
});
test('real OpenBot waiting is shown without asserting approval or retaining disconnected phase',()=>{
 const v=buildOperations({tasks:[],providerEvents:{runs:[]}},{status:'connected',agents:[{id:agent,name:'Boss',phase:'waiting'}]},now);
 assert.equal(v.count,1);assert.equal(v.alerts[0].kind,'waiting');
 assert.equal(buildOperations({tasks:[]},{status:'unavailable',agents:[{id:agent,name:'Boss',phase:'waiting'}]},now).count,0);
});