import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildDependencyGraph,buildRoleMatrix,makeBudgetDraft,evaluateBudget,buildEvidenceTimeline,taskProofs} from '../studio-src/v9-management.mjs';
import {projectState} from '../src/office-projection.mjs';
const now=Date.parse('2026-12-28T08:00:00Z'),iso=n=>new Date(now+n).toISOString();
const t=(id,status,depends=[],project='office',role='engineering',priority='P1',evidenceCount=0)=>({id,title:id,project,status,depends,role,priority,evidenceCount});
const data=(tasks,extra={})=>({tasks,projects:[{id:'office'},{id:'ebru'}],team:[{id:'engineering',name:'Yazılım',role:'Yazılım'},{id:'director',name:'Elif',role:'Koordinasyon'}],maxActive:2,next:[],...extra});
test('DAG layers, cross-project prerequisites, longest unfinished chain and affected P0 descendants',()=>{
 const d=data([t('aa','done'),t('bb','review',['aa']),t('cc','blocked',['bb'],'ebru','engineering','P0'),t('dd','queued',['cc'],'ebru','engineering','P0'),t('ee','queued',['bb'],'office','elif','P2'),t('ff','done')]);
 const before=JSON.stringify(d),g=buildDependencyGraph(d,{projectId:'ebru',openOnly:true});
 assert.deepEqual(g.layers.map(l=>l.nodes.map(n=>n.id)),[['aa'],['bb'],['cc'],['dd']]);
 assert.deepEqual(g.longest,['bb','cc','dd']);assert.equal(g.edges.length,3);assert.equal(g.visibleCount,4);
 assert.equal(g.blockers[0].taskId,'bb');assert.equal(g.blockers[0].critical,2);assert.equal(g.blockers[0].downstream,3);assert.equal(g.blockers[0].kind,'review');assert.ok(g.blockers[0].root);assert.equal(JSON.stringify(d),before);
});
test('DAG cycles / unknown dependency never fabricate path and tolerate disconnected tasks',()=>{
 const d=data([t('aa','queued',['bb']),t('bb','queued',['aa']),t('cc','queued',['unknown']),t('dd','done')]);const g=buildDependencyGraph(d);
 assert.deepEqual(g.longest,[]);assert.ok(g.errors.includes('dependency-cycle-or-blocked-by-cycle'));assert.ok(g.errors.includes('missing-dependency:cc'));assert.deepEqual(g.cycles,['aa','bb']);
});
test('done dependency does not propagate open descendant impact',()=>{
 const d=data([t('aa','blocked'),t('bb','done',['aa']),t('cc','queued',['bb'],'office','engineering','P0')]);
 const g=buildDependencyGraph(d);assert.equal(g.blockers.find(b=>b.taskId==='aa').downstream,0);
});
test('expertise from assigned tasks, fresh explicit event only, no claim of live availability',()=>{
 const d=data([t('aa','running'),t('bb','done',[],'office','engineering','P0',3),t('cc','queued',[],'ebru','elif','P0')],{
  next:[{id:'cc'}],telemetry:{runs:[{source:'manual-test',runId:'run1',taskId:'cc',status:'running',observedAt:iso(-300)},{source:'codex-cli',runId:'run2',taskId:'aa',status:'running',observedAt:iso(-4000)}]},
  providerEvents:{runs:[{source:'codex-cli',runId:'run2',taskId:'aa',phase:'working',phaseAt:iso(-1000),observedAt:iso(-100)}, {source:'openbot',runId:'run3',taskId:'cc',phase:'working',phaseAt:iso(-180000),observedAt:iso(-100)},{source:'cursor',runId:'run4',taskId:'cc',phase:'working',phaseAt:null,observedAt:iso(-10)}]}
 });
 const m=buildRoleMatrix(d,now),eng=m.roles[0],elif=m.roles[1];assert.equal(eng.assigned,2);assert.equal(eng.done,1);assert.equal(eng.projects[0].evidence,3);assert.equal(eng.freshRuns,1);assert.equal(eng.queueState,'busy');assert.equal(eng.availability,'unknown');
 assert.equal(elif.eligible.length,1);assert.equal(elif.freshRuns,0);assert.equal(elif.staleRuns,1);assert.equal(elif.queueState,'eligible');assert.equal(elif.availability,'unknown');
});
test('budgets validate exact scope and source; absent counters never zero or under-budget',()=>{
 assert.throws(()=>makeBudgetDraft({ledger:'all',source:'codex-cli',limitTokens:50}));assert.throws(()=>makeBudgetDraft({ledger:'observations',source:'cursor',limitTokens:50}));assert.throws(()=>makeBudgetDraft({ledger:'provider',source:'codex-cli',limitTokens:'5e5'}));assert.throws(()=>makeBudgetDraft({ledger:'provider',source:'codex-cli',limitTokens:0}));
 const draft=makeBudgetDraft({ledger:'provider',source:'codex-cli',limitTokens:'100'});
 assert.equal(draft.applied,false);assert.equal(evaluateBudget({},draft).knownTokens,null);assert.equal(evaluateBudget({},draft).status,'unknown');
});
test('separate ledgers, incomplete counters label lower bound; exceeded is true even partial',()=>{
 const draft={ledger:'provider',source:'codex-cli',limitTokens:'100'};
 const d={diagnostics:{providerUsageBySource:[{source:'codex-cli',inputTokens:80,outputTokens:null,runCount:1,measuredRuns:1}],usageBySource:[{source:'codex-cli',inputTokens:999,outputTokens:999,runCount:5}]},providerEvents:{runs:[{source:'codex-cli',runId:'aaa',inputTokens:80,outputTokens:null}]}};
 const result=evaluateBudget(d,draft);assert.equal(result.knownTokens,80);assert.equal(result.status,'partial');assert.equal(result.fullCoverage,false);
 assert.equal(evaluateBudget(d,{...draft,limitTokens:79}).status,'exceeded');assert.equal(evaluateBudget(d,{...draft,limitTokens:80}).status,'at-limit');
});
test('verified coverage needs matching complete measured source rows and distinct run identity',()=>{
 const draft={ledger:'provider',source:'codex-cli',limitTokens:100};const d={diagnostics:{providerUsageBySource:[{source:'codex-cli',inputTokens:20,outputTokens:10,runCount:1,measuredRuns:1}]},providerEvents:{runs:[{source:'codex-cli',runId:'aaa',inputTokens:20,outputTokens:10}]}};
 let info=evaluateBudget(d,draft);assert.equal(info.fullCoverage,true);assert.equal(info.status,'within-records');assert.equal(info.percent,30);
 d.diagnostics.providerUsageBySource[0].runCount=2;info=evaluateBudget(d,draft);assert.equal(info.fullCoverage,false);assert.equal(info.status,'partial');
});
test('evidence timeline accepts only local allowlisted proof references with task mapping; status memory is historical',()=>{
 const d=data([t('aa','blocked',[],'office','engineering','P0',3),t('bb','done',[],'ebru')],{diagnostics:{timeline:[{taskId:'bb',when:iso(-100),kind:'qa-pass'},{taskId:'aa',when:iso(-3000000),kind:'qa-fail'}],warnings:[{taskId:'aa',kind:'repeat-qa-failure',count:2,lastAt:iso(-3000000)}]},proofRegistry:{proofs:[{id:'p1',taskId:'aa',type:'text',url:'/studio-proof/evidence/v8-unit.txt',title:'Arşiv',version:'v8'},{id:'p2',taskId:'bb',type:'image',url:'/studio-proof/evidence/b.png',title:'B'},{taskId:'aa',type:'text',url:'https://example.test/secret',title:'x'},{taskId:'aa',type:'text',url:'/studio-proof/evidence/../secret',title:'x'}]}});
 const tl=buildEvidenceTimeline(d,{projectId:'office',now});assert.equal(tl.events.length,1);assert.equal(tl.events[0].historical,true);assert.equal(tl.events[0].proofs.length,1);assert.equal(tl.events[0].evidenceCount,3);assert.equal(tl.warnings[0].historical,true);assert.equal(taskProofs(d,'bb').length,1)
});
test('actual current portfolio fixture generates a valid management graph / role matrix',async()=>{
 const state=JSON.parse(await readFile(new URL('../portfolio-state.json',import.meta.url),'utf8'));const d=projectState(state);const graph=buildDependencyGraph(d,{openOnly:true}),roles=buildRoleMatrix(d,now);
 assert.deepEqual(graph.errors,[]);assert.equal(graph.totalCount,state.tasks.length);assert.ok(graph.visibleCount<=state.tasks.length);assert.ok(graph.longest.length>0);assert.equal(roles.roles.length,d.team.length);assert.equal(roles.roles.reduce((n,r)=>n+r.assigned,0),d.tasks.length);assert.equal(roles.active,d.counts.running);
});
