import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSafetyReplay,replayAt} from '../shared-src/office-safety-replay.mjs';
const now=Date.parse('2026-12-29T12:00:00.000Z'),at=n=>new Date(now+n).toISOString();
const task1='alpha-task',task2='beta-task',task3='gamma-task';
const tasks=[{id:task1},{id:task2},{id:task3}];
const event=(i,kind='failure',o={})=>({source:'codex-cli',runId:'run-one',taskId:task1,eventId:'event-'+i,observedAt:at(-10000+i*1000),sequence:i,kind,errorCode:'failed',category:'shell',...o});
const model=(events=[],runs=[],diagnostics={},status='local-records',options={})=>buildSafetyReplay({tasks,providerEvents:{status,recentEvents:events,runs},diagnostics},{now,...options});
const run=(id,taskId=task1,source='codex-cli',o={})=>({source,runId:id,taskId,phase:'working',phaseAt:at(-500),stale:false,...o});

test('empty or invalid provider input does not invent history or live work',()=>{
 const a=model();assert.equal(a.start,null);assert.equal(a.end,null);assert.equal(a.counts.alerts,0);assert.equal(a.coverage.available,false);
 assert.deepEqual(replayAt(a),{at:null,lanes:[],visibleEvents:[]});
 const b=model([event(0),event(1),event(2)],[run('run-a'),run('run-b')],{},'invalid-events');
 assert.equal(b.counts.events,0);assert.equal(b.alerts.length,0);
});
test('three consecutive same classified error observations warn but never imply identical command',()=>{
 const es=[event(0),event(1,'tool'),event(2),event(3,'tool'),event(4)];
 const out=model(es);const warning=out.alerts.find(a=>a.kind==='classified-error-loop');
 assert.equal(warning.count,3);assert.equal(warning.fresh,true);assert.equal(warning.errorCode,'failed');assert.equal(warning.category,'shell');assert.equal(warning.advisory,true);
 assert.match(warning.notice,/aynı komut|Aynı komut/i);
 assert.equal(model([es[0],es[0],es[2]]).alerts.length,0);
 const conflicting=[event(0),event(1),event(1,'think'),event(2)];
 assert.equal(model(conflicting).alerts.length,0);
});
test('success, terminal transition, unknown category or different classified code breaks streak; old fixture failures never live',()=>{
 for(const reset of [event(2,'think'),event(2,'finish'),event(2,'failure',{errorCode:'unknown'}),event(2,'failure',{errorCode:'timeout'}),event(2,'test-pass')]){
  assert.equal(model([event(0),event(1),reset,event(3),event(4)]).alerts.filter(a=>a.kind==='classified-error-loop').length,0);
 }
 assert.equal(model([event(0),event(1),event(2),event(3,'finish')]).alerts.length,0);
 const stale=[0,1,2].map(i=>event(i,'failure',{observedAt:at(-300000+i*1000)}));
 assert.equal(model(stale).alerts[0].fresh,false);
 const old=[0,1,2].map(i=>event(i,'failure',{observedAt:at(-1900000+i*1000)}));
 assert.equal(model(old).alerts.length,0);
 const fixtures=[0,1,2].map(i=>event(i,'failure',{source:'manual-test'}));const x=model(fixtures);
 assert.equal(x.alerts.length,0);assert.equal(x.coverage.fixtureEvents,3);assert.ok(x.lanes.every(l=>l.fixture));
});
test('distinct same-task fresh runs warn, but fixture/stale/terminal/duplicate records do not',()=>{
 const a=run('run-a'),b=run('run-b',task1,'claude-code');
 const x=model([], [a,b,a,run('run-fixture',task1,'manual-test'),run('run-old',task1,'codex-cli',{phaseAt:at(-120001)}),run('run-ended',task1,'codex-cli',{phase:'done'}),run('run-other',task2)]);
 const r=x.alerts.find(a=>a.kind==='parallel-task-runs');assert.equal(r.count,2);assert.deepEqual(r.runIds,['claude-code:run-b','codex-cli:run-a']);
 assert.equal(model([],[a,a]).alerts.length,0);
 const conflict=run('run-a',task2);assert.equal(model([],[a,conflict,b]).alerts.length,0);
});
test('declared overlap and waiting report only valid task/resource IDs; provider-only conflicts require real fresh non-fixture runs',()=>{
 const overlap={resource:'workspace-edit',taskIds:[task1,task2]};
 const waits={resource:'workspace-edit',taskId:task3,heldBy:[task1,task2]};
 const diagnostics={resources:{overlaps:[overlap,{resource:'C:\\private\\file.txt',taskIds:[task1,task2]}],waiting:[waits]},providerResources:{overlaps:[overlap,{resource:'fixture-scope',taskIds:[task1,task3]}]}};
 const x=model([], [run('run-a'),run('run-b',task2),run('run-test',task3,'manual-test')], diagnostics);
 assert.equal(x.alerts.length,2);const a=x.alerts.find(x=>x.kind==='declared-resource-overlap');assert.deepEqual(a.channels,['queue','provider']);assert.deepEqual(a.taskIds,[task1,task2]);
 assert.equal(x.counts.waiting,1);assert.ok(!JSON.stringify(x).includes('private'));
 const onlyFixture=model([], [run('run-a'),run('run-test',task3,'manual-test')], {providerResources:{overlaps:[{resource:'fixture-scope',taskIds:[task1,task3]}]}});
 assert.equal(onlyFixture.alerts.length,0);
});
test('timeline lanes use actual canonical events, dedup legacy overlapping observation, and preserve fixture/unknown phase at cursor',()=>{
 const es=[event(0,'join'),event(1,'start'),event(2,'usage'),event(3,'finish'),event(5,'start',{source:'manual-test',runId:'test-one',taskId:task2})];
 const d={timeline:[{taskId:task1,when:at(-12000),kind:'queued'},{taskId:task1,when:at(-7000),kind:'qa-pass'},{taskId:task1,when:at(-9000),kind:'provider-running',source:'codex-cli'},{taskId:task1,when:at(-9000),kind:'event-start',source:'codex-cli'}]};
 const x=model(es,[],d);assert.equal(x.counts.events,7);assert.equal(x.counts.lanes,3);
 const before=replayAt(x,now-11000);assert.equal(before.lanes.find(a=>a.kind==='provider'&&a.source==='codex-cli').phase,'unknown');
 assert.equal(before.lanes.find(a=>a.kind==='task').phase,'queued');assert.equal(before.visibleEvents.length,1);
 const middle=replayAt(x,now-8000);assert.equal(middle.lanes.find(a=>a.source==='codex-cli').phase,'working');assert.equal(middle.lanes.find(a=>a.source==='codex-cli').lastEvent.type,'usage');
 const end=replayAt(x,x.end);assert.equal(end.lanes.find(a=>a.source==='codex-cli').phase,'done');assert.equal(end.lanes.find(a=>a.source==='manual-test').fixture,true);
});
test('bounded deterministic timeline strips unapproved metadata; current queue is not replay state',()=>{
 const es=Array.from({length:9},(_,i)=>event(i,'tool',{rawPrompt:'PRIVATE-SECRET',command:'PRIVATE-SECRET',path:'PRIVATE-SECRET'}));
 const d={timeline:[{taskId:'unknown-task',when:at(-1000),kind:'queued'},{taskId:task1,when:at(-100000000),kind:'queued'},{taskId:task1,when:at(30000),kind:'blocked'}]};
 const snapshot=JSON.stringify(es);const x=model(es,[],d,'local-records',{limit:3});assert.equal(x.counts.events,3);assert.equal(x.coverage.capped,true);assert.equal(x.coverage.bounded,true);assert.equal(x.events[0].sequence,6);assert.equal(JSON.stringify(es),snapshot);
 assert.ok(!JSON.stringify(x).includes('PRIVATE-SECRET'));assert.equal(x.start,x.events[0].at);assert.equal(x.end,x.events.at(-1).at);
 assert.equal(model([...es].reverse(),[],d,'local-records',{limit:3}).events.map(e=>e.id).join(),x.events.map(e=>e.id).join());
});
test('historical warnings remain advisory with no arbitrary metadata or fake fixture run',()=>{
 const diagnostics={warnings:[{kind:'repeat-qa-failure',taskId:task1,count:2,lastAt:at(-120000),source:'PRIVATE-SECRET',detail:'PRIVATE-SECRET'}, {kind:'repeat-run-error',taskId:task2,source:'manual-test',count:8,lastAt:at(-1000)}]};
 const x=model([],[],diagnostics);assert.equal(x.alerts.length,1);assert.equal(x.alerts[0].kind,'repeat-qa-failure');assert.equal(x.alerts[0].fresh,false);assert.equal(x.alerts[0].advisory,true);assert.ok(!JSON.stringify(x).includes('PRIVATE-SECRET'));
});
