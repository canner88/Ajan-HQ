import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDailyGovernance} from '../shared-src/office-daily-governance.mjs';
const now=Date.parse('2026-12-29T21:10:00Z'), previous='2026-12-29T20:59:00Z', current='2026-12-29T21:01:00Z';
const idA='a'.repeat(24),idB='b'.repeat(24),idC='c'.repeat(24);
const t=(id,x={})=>({id,project:'agent-office',role:'engineering',status:'review',title:id,evidenceCount:1,history:[],...x});
const a=(id,name,profile={},phase='idle')=>({id,phase,name,profile:{id,name,providerAssignment:'applied',dispatch:false,skills:[{name:'Testing'}],...profile}});
const p=agents=>({source:'openbot-local-db',status:'connected',observedAt:new Date(now).toISOString(),agents});
test('real retained event day in Istanbul, scope and dedup, no inferred work',()=>{
 const tasks=[t('first-task',{status:'done',history:[{when:previous,event:'QA onayladı'},{when:current,event:'QA onayladı'},{when:current,event:'QA onayladı'},{when:current,event:'fabricated'}]}),t('second-task',{status:'blocked',history:[{when:current,event:'Engellendi'}]}),t('external-task',{project:'other',history:[{when:current,event:'QA onayladı'}]})];
 const orig=JSON.stringify(tasks),m=buildDailyGovernance({tasks,next:[]},p([]),{now});assert.equal(m.day,'2026-12-30');assert.equal(m.coverage.retainedEvents,2);assert.equal(m.coverage.complete,false);assert.equal(m.departments.find(d=>d.id==='engineering').today.reviewPassed,1);assert.equal(m.meetingAgenda.length,1);assert.equal(JSON.stringify(tasks),orig);
});
test('independent QA requires evidence, verified role and no worker collision, never passes',()=>{
 const tasks=[t('review-work',{workerAgentId:idA}),t('qa-work',{role:'qa'}),t('lack-evidence',{evidenceCount:0}),t('linked-work',{status:'done'})];
 const m=buildDailyGovernance({tasks,next:[]},p([a(idA,'Dr. Eggbot'),a(idB,'claude',{relatedTask:'linked-work'}),a(idC,'Bug Fixer',{},'working')]),{now});
 const row=m.reviewQueue.find(r=>r.taskId==='review-work');assert.equal(row.reviewer.agentId,idB);assert.equal(row.workerIdentityRecorded,true);assert.equal(row.workerIdentityVerified,false);assert.equal(row.draft.verdict,null);assert.equal(row.draft.dispatch,false);assert.equal(m.reviewQueue.find(r=>r.taskId==='qa-work').status,'coordination-review-required');assert.equal(m.reviewQueue.find(r=>r.taskId==='lack-evidence').status,'evidence-required');
});
test('no fake live reviewers, recorded linked task not reallocated, task worker unknown stated',()=>{
 const tasks=[t('review-one'),t('review-two')];
 const agents=[a(idA,'Dr. Eggbot',{relatedTask:'review-one'}),a(idB,'claude'),a(idC,'Bug Fixer',{relatedTask:'outside-task'})];
 let m=buildDailyGovernance({tasks,next:[]},p(agents),{now});
 assert.equal(m.reviewQueue[0].reviewer.agentId,idB);assert.equal(m.reviewQueue[0].workerIdentityVerified,false);assert.equal(m.reviewQueue[1].reviewer,null);
 m=buildDailyGovernance({tasks,next:[]},p(agents),{now:now+60000});assert.equal(m.connected,false);assert.equal(m.reviewQueue[0].reviewer,null);
});

test('unavailable queue is explicit and active provider conflicts block idle reviewers',()=>{
 const task=t('review-real');
 const providerEvents={status:'local-records',available:true,runs:[{source:'openbot',runId:'run-1',taskId:'external-work',agentId:idA,phase:'working',stale:false,phaseAt:new Date(now).toISOString(),observedAt:new Date(now).toISOString()}]};
 const m=buildDailyGovernance({tasks:[task],providerEvents},p([a(idA,'Dr. Eggbot'),a(idB,'claude')]),{now});
 assert.equal(m.reviewQueue[0].reviewer.agentId,idB);
 assert.equal(buildDailyGovernance(null,p([]),{now}).available,false);
});