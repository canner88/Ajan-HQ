import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {normalizeProviderEvent,validateProviderEventFile,providerEventView,importProviderEvents,providerObservationRecords,PROVIDER_INPUT_LIMIT} from '../src/v8-events.mjs';
import {validateObservation} from '../src/observation.mjs';
const state=JSON.parse(await readFile(new URL('../portfolio-state.json',import.meta.url),'utf8'));
const task=state.tasks[0].id,otherTask=state.tasks[1].id,now=Date.now(),date=n=>new Date(now+n).toISOString();
const raw=(over={})=>({eventId:'event-01',source:'codex-cli',runId:'office-run',taskId:task,kind:'start',observedAt:date(-5000),...over});
const usage=(inputTokens,outputTokens,extra={})=>({basis:'provider-cumulative',inputTokens,outputTokens,...extra});
const append=(events,batch)=>importProviderEvents({version:1,events},batch,state,now);
test('empty provider file means unknown usage, no live agents',()=>{
 const v=providerEventView(validateProviderEventFile({version:1,events:[]},state,now),now);
 assert.equal(v.available,false);assert.equal(v.status,'not-connected');assert.equal(v.freshRuns,0);
 assert.equal(v.usage.inputTokens,null);assert.deepEqual(v.usage.reportedCosts,{});
});
test('drop all unapproved metadata and map native event types only',()=>{
 const v=normalizeProviderEvent(raw({kind:undefined,providerEvent:'agent-turn-complete',raw:'secret',phase:'working',prompt:'private',command:'unsafe',filePath:'private',usage:{...usage(120,45),raw:'private'}}),state,now);
 assert.equal(v.kind,'finish');assert.equal(v.phase,'done');assert.equal(v.usage.inputTokens,120);
 for(const field of ['raw','prompt','command','filePath','providerEvent'])assert.ok(!Object.hasOwn(v,field));
 assert.ok(!Object.hasOwn(v.usage,'raw'));
 const types=[['claude-code','PermissionRequest','waiting'],['openbot','running','working'],['cursor','beforeSubmitPrompt','thinking']];
 for(const [source,providerEvent,phase] of types)assert.equal(normalizeProviderEvent(raw({source,kind:undefined,providerEvent}),state,now).phase,phase);
});
test('unknown source/task/kind/invalid timestamp, sequence or counters fail closed',()=>{
 for(const bad of [{source:'unknown'},{taskId:'unknown'},{kind:'__proto__'},{runId:'../../secret'},{eventId:'bad key'},{observedAt:'2026-02-30T12:00:00Z'},{observedAt:date(61_000)},{sequence:-1},{kind:'usage'},{providerEvent:'Stop'},{usage:{basis:'delta',inputTokens:10}},{usage:usage(1,2,{cachedInputTokens:3})},{usage:usage(-1,0)},{usage:usage(1,0,{reportedCostMicros:4,currency:'USD'})},{kind:'tool',category:'anything'},{kind:'failure',errorCode:'api-key-secret'},{kind:'message',targetRunId:'office-run'}]) assert.throws(()=>normalizeProviderEvent(raw(bad),state,now));
});
test('identical event replay deduplicates, conflicting event fails; stable run task binding',()=>{
 const a=append([],raw());assert.equal(a.added,1);
 const b=append(a.file.events,raw());assert.equal(b.added,0);assert.equal(b.duplicates,1);
 assert.throws(()=>append(b.file.events,raw({kind:'finish'})),/Conflicting duplicate/);
 assert.throws(()=>append(b.file.events,raw({eventId:'event-02',taskId:otherTask})),/move between tasks/);
 assert.throws(()=>validateProviderEventFile({version:1,events:[raw(),raw()]},state,now),/Duplicate/);
});
test('cumulative usage history retained on status change, never double counted, stale uses phase timestamp',()=>{
 const es=append([],[
  raw({usage:usage(100,20,{cachedInputTokens:10,reportedCostMicros:10,currency:'USD',costBasis:'provider-reported'})}),
  raw({eventId:'event-02',kind:'usage',observedAt:date(-4000),usage:usage(150,30,{reportedCostMicros:15,currency:'USD',costBasis:'provider-reported'})}),
  raw({eventId:'event-03',kind:'finish',observedAt:date(-3000)}),
  raw({source:'openbot',runId:'other-run',taskId:otherTask,eventId:'event-4',kind:'wait',observedAt:date(-2500)}),
 ]).file.events;
 let v=providerEventView(es,now);assert.equal(v.usage.inputTokens,150);assert.equal(v.usage.outputTokens,30);assert.equal(v.usage.cachedInputTokens,10);assert.deepEqual(v.usage.reportedCosts,{USD:15});assert.equal(v.observedRuns,2);assert.equal(v.statusCounts.done,1);assert.equal(v.statusCounts.waiting,1);
 v=providerEventView(es,now+180_000);assert.equal(v.freshRuns,0);assert.equal(v.statusCounts.done,0);
 const compat=providerObservationRecords(es,now);assert.equal(compat.length,2);
 assert.equal(compat.find(x=>x.source==='codex-cli').status,'completed');
 for(const e of compat)assert.doesNotThrow(()=>validateObservation(e,state,now));
 assert.throws(()=>append(es,raw({eventId:'event-05',observedAt:date(-1000),usage:usage(149,40)})),/decreased/);
 assert.throws(()=>append(es,raw({eventId:'event-06',observedAt:date(-1000),usage:usage(200,40,{reportedCostMicros:20,currency:'EUR',costBasis:'provider-reported'})})),/currency/);
});
test('known collaboration targets only; usage or message do not resurrect stale agent',()=>{
 const old=raw({observedAt:date(-180_000)});const msg=raw({eventId:'message-1',kind:'message',targetRunId:'target-run',targetSource:'openbot',observedAt:date(-1000)});
 assert.throws(()=>append([old],msg),/target/);
 const events=append([old],[raw({source:'openbot',eventId:'target-1',runId:'target-run',taskId:otherTask,kind:'join',observedAt:date(-180_000)}),msg,raw({eventId:'usage-01',kind:'usage',usage:usage(0,0),observedAt:date(-100)})]).file.events;
 const v=providerEventView(events,now);assert.equal(v.freshRuns,0);assert.equal(v.usage.inputTokens,0);assert.equal(v.recentEvents[1].targetRunId,'target-run');
});
test('strict CLI entrypoint uses explicit bounded stdin, validates atomic file, lock and path',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'elif-v8-events-'));t.after(()=>rm(dir,{recursive:true,force:true}));const s=join(dir,'state.json'),f=join(dir,'v8-events.json');
 await writeFile(s,JSON.stringify(state));const cli=fileURLToPath(new URL('../src/v8-events-cli.mjs',import.meta.url));
 const run=(command,input='',target=f)=>spawnSync(process.execPath,[cli,s,target,command],{input,encoding:'utf8',maxBuffer:1_000_000});
 let r=run('brief');assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).available,false);
 const fixture=raw({source:'manual-test',usage:usage(11,2)});r=run('import',JSON.stringify(fixture));assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).added,1);
 const initial=await readFile(f,'utf8');r=run('import',JSON.stringify(fixture));assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).duplicates,1);assert.equal(await readFile(f,'utf8'),initial);
 assert.notEqual(run('import',' '.repeat(PROVIDER_INPUT_LIMIT+1)).status,0);assert.notEqual(run('import',JSON.stringify([fixture,raw({taskId:'unknown'})])).status,0);assert.equal(await readFile(f,'utf8'),initial);
 await writeFile(f+'.lock','lock');assert.notEqual(run('import',JSON.stringify(raw({eventId:'new-event'}))).status,0);assert.equal(await readFile(f,'utf8'),initial);
 assert.notEqual(run('import',JSON.stringify(fixture),s).status,0);
 const linkDir=join(dir,'linked');await import('node:fs/promises').then(m=>m.mkdir(linkDir));await symlink(s,join(linkDir,'v8-events.json'));assert.notEqual(run('import',JSON.stringify(fixture),join(linkDir,'v8-events.json')).status,0);
 assert.deepEqual(JSON.parse(await readFile(s,'utf8')),state);
});

test('explicit test events do not conflate test status and whole provider turn phase',()=>{
 const events=append([],[
  raw(),
  raw({eventId:'test-01',kind:'test-start',observedAt:date(-4000)}),
  raw({eventId:'test-02',kind:'test-fail',observedAt:date(-3000),errorCode:'failed',severity:'major'}),
  raw({eventId:'test-03',kind:'test-pass',observedAt:date(-2000)})
 ]).file.events;
 const view=providerEventView(events,now);
 assert.equal(view.runs[0].phase,'working');assert.equal(view.runs[0].phaseAt,date(-5000));
 assert.equal(view.recentEvents[0].kind,'test-pass');assert.equal(view.recentEvents[0].category,'test');
 assert.equal(view.recentEvents[1].errorCode,'failed');assert.equal(view.recentEvents[1].severity,'major');
 assert.equal(view.recentEvents[0].phase,null);assert.equal(view.recentEvents[1].phase,null);
});
