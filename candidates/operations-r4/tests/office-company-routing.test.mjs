import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCompanyRouting} from '../shared-src/office-company-routing.mjs';
const now=Date.parse('2026-12-29T12:00:00Z'), ids=['a'.repeat(24),'b'.repeat(24),'c'.repeat(24)];
const t=(id,extra={})=>({id,project:'agent-office',role:'engineering',status:'queued',priority:'P1',depends:[],title:id,...extra});
const a=(id,p={},phase='idle')=>({id,name:'Example',phase,profile:{id,role:'Mühendis',dispatch:false,providerAssignment:'applied',skills:[{name:'Test-Driven Development'}],...p}});
const p=agents=>({source:'openbot-local-db',status:'connected',observedAt:new Date(now).toISOString(),agents});
const org={department:'engineering',queueRoles:['engineering']};
const route=(tasks,next,agents,extra={})=>buildCompanyRouting({tasks,next,maxActive:2},p(agents),{now,organizationAssignment:()=>org,...extra});
test('authoritative next only, project and dependencies enforced, no mutations',()=>{
 const tasks=[t('test-one'),t('test-two',{depends:['missing-task']}),t('test-three',{project:'other-project'}),t('test-four')];
 const before=JSON.stringify(tasks),r=route(tasks,tasks.slice(0,3),[a(ids[0]),a(ids[1])]);
 assert.equal(r.readyCount,1);assert.equal(r.proposals[0].taskId,'test-one');assert.equal(r.proposals[0].draft.dispatch,false);assert.equal(JSON.stringify(tasks),before);
 assert.equal(route(tasks,[],[a(ids[0])]).message,'Sırada uygulanabilir görev yok.');
});
test('explicit association preserved and one distinct agent per draft; no unrelated task repurposing',()=>{
 const tasks=[t('test-one'),t('test-two')];
 const r=route(tasks,tasks,[a(ids[0],{relatedTask:'test-two'}),a(ids[1],{relatedTask:'external-task'}),a(ids[2])]);
 assert.deepEqual(r.proposals.map(x=>x.agentId),[ids[2],ids[0]]);
 const blocked=route(tasks,tasks,[a(ids[0],{relatedTask:'test-one'},'working'),a(ids[2])]);
 assert.equal(blocked.blocked[0].taskId,'test-one');assert.equal(blocked.proposals[0].taskId,'test-two');
});
test('only fresh applied verified roles, no dispatch or blocked tasks',()=>{
 const tasks=[t('test-one'),t('test-two',{status:'blocked'}),t('test-three',{status:'done'}),t('test-four',{status:'awaiting_owner'})];
 assert.equal(route(tasks,tasks,[a(ids[0],{providerAssignment:'prepared'}),a(ids[1],{dispatch:true}),a(ids[2],{},'waiting')]).proposalCount,0);
 assert.equal(route(tasks,tasks,[a(ids[0])],{now:now+60000}).proposalCount,0);
 assert.equal(route(tasks,tasks,[a(ids[0])],{organizationAssignment:()=>({queueRoles:['creative']})}).proposalCount,0);
});
test('primary role outranks secondary; task-specific exact skills and installation evidence, no guessed title skills',()=>{
 const tasks=[t('test-one',{requiredSkills:['Test-Driven Development'],requiredInstalledSkills:['Local Tool']})];
 const agents=[a(ids[0],{skills:[{name:'Test-Driven Development'}],localSkills:[{name:'Local Tool',available:true,installed:false}]}),a(ids[1],{skills:[{name:'Test-Driven Development'}],localSkills:[{name:'Local Tool',available:true,installed:true}]}),a(ids[2],{skills:[{name:'Test-Driven Development'}],localSkills:[{name:'Local Tool',available:true,installed:true}]})];
 const orgFor=x=>({department:'engineering',queueRoles:x.id===ids[1]?['qa','engineering']:['engineering']});
 const r=route(tasks,tasks,agents,{organizationAssignment:orgFor});assert.equal(r.proposals[0].agentId,ids[2]);const e=r.proposals[0].matchEvidence;assert.equal(e.roleMatch,'primary');assert.deepEqual(e.matchedAssignedSkills,['Test-Driven Development']);assert.deepEqual(e.matchedInstalledSkills,['Local Tool']);assert.equal(e.workloadKnown,false);assert.equal(e.activeAttributedRuns,null);
 const unskilled=[t('test-one',{title:'Test-Driven Development and Local Tool'})];const only=route(unskilled,unskilled,[a(ids[0])]);assert.equal(only.proposals[0].matchEvidence.requirementsDeclared,false);assert.match(only.proposals[0].reason,/özel beceri şartı kayıtlı değil/);
 const bad=[t('test-one',{requiredSkills:'not-a-list'})];assert.match(route(bad,bad,[a(ids[0])]).blocked[0].reason,/biçimi/);
});
test('fresh explicit active workload conflict blocks idle agent, manual test alone cannot masquerade as active provider work',()=>{
 const tasks=[t('test-one')],agents=[a(ids[0])],r={source:'openbot',runId:'active-run',taskId:'external-task',agentId:ids[0],observedAt:new Date(now).toISOString(),phaseAt:new Date(now).toISOString(),phase:'working',stale:false};
 const base={tasks,next:tasks,maxActive:2,providerEvents:{status:'local-records',available:true,observedRuns:1,runs:[r]}};
 let result=buildCompanyRouting(base,p(agents),{now,organizationAssignment:()=>org});assert.equal(result.proposalCount,0);assert.match(result.blocked[0].reason,/etkin sağlayıcı/);
 result=buildCompanyRouting({...base,providerEvents:{...base.providerEvents,runs:[{...r,source:'manual-test'}]}},p(agents),{now,organizationAssignment:()=>org});assert.equal(result.proposalCount,1);assert.equal(result.proposals[0].matchEvidence.activeAttributedRuns,null);
});
test('duplicate queue and profile links fail closed instead of repurposing another agent',()=>{
 const tasks=[t('test-one'),t('test-two')];
 const duplicates=[...tasks,t('test-two',{status:'running'})];assert.equal(route(duplicates,tasks,[a(ids[0])]).proposalCount,0);
 const duplicateAgents=[a(ids[0],{relatedTask:'test-one'}),a(ids[0],{relatedTask:'test-one'}),a(ids[1])];
 const r=route(tasks,tasks,duplicateAgents);assert.equal(r.blocked[0].taskId,'test-one');assert.equal(r.proposals[0].taskId,'test-two');assert.equal(r.proposals[0].draft.dispatch,false);
});
