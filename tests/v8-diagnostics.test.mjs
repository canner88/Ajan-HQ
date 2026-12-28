import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDiagnostics,parseNodeTestSummary,loadArchivedTestReports} from '../src/v8-diagnostics.mjs';
import {proofRegistry} from '../src/evidence-registry.mjs';
import {fileURLToPath} from 'node:url';
const now=Date.parse('2026-12-28T07:00:00Z'),iso=n=>new Date(now+n).toISOString(),root=fileURLToPath(new URL('..',import.meta.url));
const task=(id,status='running',resources=[])=>({id,status,resources});
const state=(tasks,audit=[])=>({tasks,audit});
const o=(runId,status,n,other={})=>({runId,taskId:'aa-task',source:'codex-cli',status,observedAt:iso(n),...other});
test('no telemetry is missing, never zero tokens or costs; archived test counts are not live',()=>{
 const d=buildDiagnostics({state:state([task('aa-task')]),now});
 assert.equal(d.observationUsage.inputTokens,null);assert.equal(d.observationUsage.cacheRate,null);assert.deepEqual(d.observationUsage.reportedCosts,{});assert.deepEqual(d.tests.archived,[]);assert.equal(d.warnings.length,0)
});
test('latest cumulative run counted once, currencies only provider-reported; cache denominator comparable',()=>{
 const d=buildDiagnostics({state:state([task('aa-task')]),now,observations:[o('run1','running',-10000,{inputTokens:10,cachedInputTokens:5,outputTokens:2}),o('run1','completed',-5000,{inputTokens:20,cachedInputTokens:10,outputTokens:9,reportedCostMicros:1200,currency:'USD',costBasis:'provider-reported'}),o('run2','completed',-2000,{inputTokens:100,outputTokens:12,reportedCostMicros:400,currency:'EUR',costBasis:'guessed'}),o('run3','waiting',-1000,{inputTokens:300,cachedInputTokens:400,outputTokens:null})]});
 const u=d.observationUsage;assert.equal(u.runCount,3);assert.equal(u.inputTokens,420);assert.equal(u.outputTokens,21);assert.equal(u.cacheRate,50);assert.equal(u.outputPerCompletedRun,11);assert.deepEqual(u.reportedCosts,{USD:1200})
});
test('repeat errors count distinct consecutive terminal runs rather than same run snapshots',()=>{
 const s=state([task('aa-task')]);let d=buildDiagnostics({state:s,now,observations:[o('run1','error',-7000),o('run1','error',-6000),o('run1','error',-5000)]});
 assert.equal(d.warnings.length,0);
 d=buildDiagnostics({state:s,now,observations:[o('run1','error',-6000),o('run2','error',-4000),o('run3','error',-2000)]});
 assert.equal(d.warnings[0].count,3);assert.equal(d.warnings[0].kind,'repeat-run-error');
 d=buildDiagnostics({state:s,now,observations:[o('run1','error',-6000),o('run2','error',-4000),o('run3','error',-2000),o('run4','completed',-1000)]});
 assert.equal(d.warnings.length,0)
});
test('queue collision uses explicit IDs and QA repeat warnings reset after approval',()=>{
 const tasks=[task('aa-task','running',['office-ui','/secret/path']),task('bb-task','review',['office-ui']),task('cc-task','queued',['office-ui'])];
 const events=[{taskId:'aa-task',event:'review-fail',when:iso(-4000),detail:'private path'},{taskId:'aa-task',event:'review-fail',when:iso(-3000)},{taskId:'bb-task',event:'review-fail',when:iso(-2000)},{taskId:'bb-task',event:'review-pass',when:iso(-1000)}];
 const d=buildDiagnostics({state:state(tasks,events),now});
 assert.deepEqual(d.resources.overlaps,[{resource:'office-ui',taskIds:['aa-task','bb-task']}]);assert.equal(d.resources.waiting.length,1);assert.equal(d.warnings.length,1);
 assert.equal(d.warnings[0].kind,'repeat-qa-failure');assert.equal(d.warnings[0].count,2);
 assert.ok(!JSON.stringify(d).includes('secret'));assert.ok(!JSON.stringify(d).includes('private path'));
});
test('strictly parse terminal summary, reject duplicate or inconsistent evidence',()=>{
 const text='ℹ tests 3\nℹ pass 2\nℹ fail 1\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0';
 assert.equal(parseNodeTestSummary(text).verdict,'failed');
 assert.equal(parseNodeTestSummary(text.replace('tests 3','tests 4')),null);
 assert.equal(parseNodeTestSummary(text+'\n# pass 2'),null);
 assert.equal(parseNodeTestSummary('93 tests passed'),null);
});
test('actual archive log evidence supplies known results without claiming live',async()=>{
 const a=await loadArchivedTestReports(root,proofRegistry());const v7=a.find(t=>t.version==='v7'&&t.suite==='Birim / HTTP');
 assert.equal(v7.total,40);assert.equal(v7.passed,40);assert.equal(v7.failed,0);assert.ok(v7.archived);assert.equal(a.find(t=>t.version==='v7'&&t.suite==='İnsan rig geometri').total,1)
});
test('provider event usage scope is distinct; repeated failures and test events are recorded without invented counts',()=>{
 const s=state([task('aa-task','running',['office-ui']),task('bb-task','queued',['office-ui'])]);
 const e=(i,kind,phase,fields={})=>({eventId:'evt'+i,source:'codex-cli',runId:'run1',taskId:'aa-task',observedAt:iso(-10000+i*1000),sequence:i,kind,phase,...fields});
 const events=[e(1,'start','working'),e(2,'usage','working',{usage:{basis:'provider-cumulative',inputTokens:9,outputTokens:2}}),e(3,'usage','working',{usage:{basis:'provider-cumulative',inputTokens:20,outputTokens:3}}),e(4,'test-fail',null,{errorCode:'timeout',category:'test'}),e(5,'test-fail',null,{errorCode:'timeout',category:'test'}),e(6,'test-fail',null,{errorCode:'timeout',category:'test'}),e(7,'start','working'),e(8,'start','working',{taskId:'bb-task',runId:'run2'})];
 const d=buildDiagnostics({state:s,now,events,observations:[o('run1','running',-1000,{inputTokens:20,outputTokens:3})]});
 assert.equal(d.observationUsage.inputTokens,20);assert.equal(d.providerUsage.inputTokens,20);
 assert.equal(d.warnings.find(x=>x.kind==='repeat-provider-error').count,3);
 assert.equal(d.tests.provider.length,3);assert.ok(d.tests.provider.every(t=>t.total===null));
 assert.deepEqual(d.providerResources.overlaps,[{resource:'office-ui',taskIds:['aa-task','bb-task']}]);
});
test('provider partial cumulative measurements do not erase earlier known fields; stale status cannot be refreshed by usage only',()=>{
 const s=state([task('aa-task')]);const event=(id,n,kind,phase,usage)=>({eventId:'evt'+id,source:'codex-cli',runId:'same',taskId:'aa-task',observedAt:iso(n),sequence:id,kind,phase,usage});
 const d=buildDiagnostics({state:s,now,events:[event(1,-180000,'start','working',null),event(2,-170000,'usage',null,{basis:'provider-cumulative',inputTokens:90,reportedCostMicros:100,costBasis:'provider-reported',currency:'USD'}),event(3,-1000,'usage',null,{basis:'provider-cumulative',outputTokens:30})]});
 assert.equal(d.providerUsage.inputTokens,90);assert.equal(d.providerUsage.outputTokens,30);assert.deepEqual(d.providerUsage.reportedCosts,{USD:100});assert.equal(d.providerUsage.freshActiveRuns,0);
});
test('real validated v8 bridge test events reach diagnostics without treating run completion as test success',async()=>{
 const {validateProviderEventFile}=await import('../src/v8-events.mjs');
 const s=state([task('aa-task')]);
 const e=(i,kind,other={})=>({source:'codex-cli',eventId:'evt'+i,runId:'run1',taskId:'aa-task',observedAt:iso(-5000+i*500),sequence:i,kind,...other});
 const events=validateProviderEventFile({version:1,events:[e(1,'start'),e(2,'test-start'),e(3,'test-pass'),e(4,'test-fail',{errorCode:'timeout'}),e(5,'finish')]},s,now);
 const d=buildDiagnostics({state:s,events,now});
 assert.equal(d.tests.provider.length,2);
 assert.equal(d.tests.provider[0].verdict,'failed');
 assert.equal(d.tests.provider[1].verdict,'passed');
 assert.equal(d.tests.provider[0].total,null);
 assert.equal(d.providerUsage.completedRuns,1);
});
