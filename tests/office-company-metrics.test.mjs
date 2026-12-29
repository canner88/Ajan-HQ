import test from 'node:test';import assert from 'node:assert/strict';
import {buildCompanyMetrics,providerRunEvidence,activeProviderWorkload} from '../shared-src/office-company-metrics.mjs';
const now=Date.parse('2026-12-29T12:00:00Z'),at=new Date(now).toISOString(),before=new Date(now-10000).toISOString(),old=new Date(now-180000).toISOString();
const A='a'.repeat(24),B='b'.repeat(24),C='c'.repeat(24);
const task=(id,extra={})=>({id,project:'agent-office',status:'queued',...extra});
const agent=(id,phase='idle',relatedTask=null)=>({id,name:id===A?'Murat':'Deniz',phase,profile:{id,name:id===A?'boss':'Oyun Geliştirici',relatedTask}});
const presence=(agents,status='connected',observedAt=at)=>({source:'openbot-local-db',status,observedAt,agents});
const run=(runId,taskId,extra={})=>({runId,taskId,source:'openbot',observedAt:at,phaseAt:at,phase:'done',stale:false,inputTokens:null,outputTokens:null,cachedInputTokens:null,reportedCostMicros:null,currency:null,...extra});
const records=(runs,observedRuns=runs.length)=>({status:'local-records',available:true,observedRuns,runs});
test('no observed provider attribution means unknown not zero per-agent; real queue and live phase stay distinct',()=>{
 const p={tasks:[task('hq-one'),task('outside',{project:'ebru-atlasi',status:'running'})],maxActive:2,telemetry:{inputTokens:999,outputTokens:999},providerEvents:records([run('r1','hq-one',{inputTokens:100,outputTokens:10,reportedCostMicros:200,currency:'USD'})])};
 const m=buildCompanyMetrics(p,presence([agent(A,'idle','hq-one'),agent(B,'working','outside')]),{now});
 assert.equal(m.queue.total,1);assert.equal(m.queue.counts.running,0);assert.equal(m.roster.working,1);assert.equal(m.agentMetrics[0].linkedTask.id,'hq-one');assert.equal(m.agentMetrics[1].linkedTask,null);
 for(const a of m.agentMetrics){assert.equal(a.inputTokens,null);assert.equal(a.outputTokens,null);assert.equal(a.reportedCosts,null);assert.equal(a.completedRuns,null);assert.equal(a.workload.activeAttributedRuns,null);}
 assert.equal(m.coverage.hqRuns,1);assert.equal(m.coverage.attributedHqRuns,0);assert.equal(m.unattributed.inputTokens,100);assert.deepEqual(m.unattributed.reportedCosts,{USD:200});assert.equal(m.unattributed.missingAgentId,1);assert.equal(m.dispatch,false);
});
test('explicit agent-attributed cumulative run counts and partial measured tokens/costs, no cross-currency totals or duplicate legacy usage',()=>{
 const runs=[run('r1','hq-one',{agentId:A,observedAt:before,inputTokens:100,outputTokens:20,reportedCostMicros:50,currency:'USD'}),
  run('r1','hq-one',{agentId:A,inputTokens:150,outputTokens:30,cachedInputTokens:40,reportedCostMicros:70,currency:'USD'}),
  run('r2','hq-one',{agentId:A,phase:'error',inputTokens:0,reportedCostMicros:0,currency:'EUR'}),
  run('r3','hq-one',{agentId:B,source:'codex-cli',phase:'working',inputTokens:12,outputTokens:5}),
  run('test-1','hq-one',{source:'manual-test',agentId:B,inputTokens:999,outputTokens:999,reportedCostMicros:999,currency:'USD'}),
  run('r4','outside',{agentId:A,inputTokens:999,currency:'USD',reportedCostMicros:999}),
  run('r5','hq-one',{agentId:C,inputTokens:9})];
 const p={tasks:[task('hq-one'),task('outside',{project:'personal-ops'})],providerEvents:records(runs,101),telemetry:{inputTokens:9000,reportedCosts:{USD:9000}},diagnostics:{observationUsage:{inputTokens:9000}}};
 const m=buildCompanyMetrics(p,presence([agent(A),agent(B)]),{now}),a=m.agentMetrics.find(x=>x.id===A),b=m.agentMetrics.find(x=>x.id===B);
 assert.equal(a.observedRuns,2);assert.equal(a.completedRuns,1);assert.equal(a.failedRuns,1);assert.equal(a.observedCompletionRate,.5);assert.equal(a.inputTokens,150);assert.equal(a.outputTokens,30);assert.equal(a.cachedInputTokens,40);assert.deepEqual(a.reportedCosts,{USD:70,EUR:0});assert.equal(a.measurementCoverage.complete.inputTokens,true);assert.equal(a.measurementCoverage.complete.outputTokens,false);
 assert.equal(b.observedRuns,1);assert.equal(b.inputTokens,12);assert.equal(b.activeRuns,1);assert.equal(b.completedRuns,0);assert.equal(b.observedCompletionRate,null);assert.equal(b.reportedCosts,null);
 assert.equal(m.coverage.localTestRuns,1);assert.equal(m.coverage.nonHqOrUnknownScopeRuns,1);assert.equal(m.coverage.unknownAgentId,undefined);assert.equal(m.unattributed.unknownAgentId,1);assert.equal(m.unattributed.inputTokens,9);assert.equal(m.coverage.truncated,true);
 assert.ok(!JSON.stringify(m).includes('r1'),'run keys not exposed');
});
test('workload guard includes explicit active fresh runs across projects, excludes test/stale, ambiguous attribution blocks',()=>{
 const p={providerEvents:records([run('active','external-task',{agentId:A,phase:'working'}),run('stale','hq-one',{agentId:B,phase:'waiting',observedAt:old,phaseAt:old,stale:true}),run('test','hq-one',{agentId:B,source:'manual-test',phase:'working'}),run('conflict','hq-one',{agentId:B}),run('conflict','hq-two',{agentId:C})])};
 const e=providerRunEvidence(p,{now});assert.equal(activeProviderWorkload(e,A).activeAttributedRuns,1);assert.equal(activeProviderWorkload(e,B).activeAttributedRuns,null);assert.equal(activeProviderWorkload(e,B).conflict,true);assert.equal(activeProviderWorkload(e,C).conflict,true);
 assert.equal(activeProviderWorkload(providerRunEvidence({}, {now}),A).known,false);
});
test('stale presence and duplicate profiles do not invent active counts; no records stay null, measured zero remains zero',()=>{
 const p={tasks:[task('hq-one')],providerEvents:records([run('zero','hq-one',{agentId:A,inputTokens:0,outputTokens:0,reportedCostMicros:0,currency:'TRY',observedAt:old,phaseAt:old,stale:true})])};
 const m=buildCompanyMetrics(p,presence([agent(A,'working'),agent(B),agent(B)],'connected',old),{now});assert.equal(m.status,'stale');assert.equal(m.roster.working,null);assert.equal(m.roster.unknown,1);assert.equal(m.coverage.duplicateRosterIds,1);assert.equal(m.agentMetrics.length,1);assert.equal(m.agentMetrics[0].inputTokens,0);assert.deepEqual(m.agentMetrics[0].reportedCosts,{TRY:0});assert.equal(m.agentMetrics[0].activeRuns,null);
 const unknown=buildCompanyMetrics(null,presence([agent(A)]),{now});assert.equal(unknown.queue.total,null);assert.equal(unknown.coverage.hqRuns,null);assert.equal(unknown.agentMetrics[0].inputTokens,null);
});
