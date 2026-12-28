import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectState} from '../src/office-projection.mjs';
import {REPOSITORIES,projectSummary,dependencyState,projectTimeline,approvalStatus,actionDraft} from '../studio-src/v8-projects.mjs';
const data=projectState(JSON.parse(readFileSync(new URL('../portfolio-state.json',import.meta.url),'utf8')));
test('project summary uses actual tasks and counts, validates project',()=>{
 const s=projectSummary(data,'agent-office');
 assert.equal(s.total,data.tasks.filter(t=>t.project==='agent-office').length);
 assert.equal(Object.values(s.counts).reduce((a,b)=>a+b,0),s.total);
 assert.equal(s.done,s.counts.done);assert.equal(s.priority,'P0');
 assert.throws(()=>projectSummary(data,'nonexistent'),/bulunamadı/);
});
test('dependencies retain cross-project relationships and never mark unknown dependency ready',()=>{
 const d=dependencyState(data,'elif-avatar-model');
 assert.equal(d.ready,false);assert.equal(d.waiting[0].id,'office-connect-windows');
 const fake={...data,tasks:[{id:'t',depends:['missing']}]};assert.equal(dependencyState(fake,'t').ready,false);
});
test('timeline only uses actual project records, latest first and bounded',()=>{
 const h=projectTimeline(data,'agent-office');
 assert.ok(h.length);assert.ok(h.length<=48);
 for(const row of h)assert.ok(data.tasks.some(t=>t.id===row.taskId&&t.project==='agent-office'&&t.history.some(x=>x.when===row.when&&x.event===row.event)));
 for(let i=1;i<h.length;i++)assert.ok(Date.parse(h[i-1].when)>=Date.parse(h[i].when));
});
test('drafts are unapplied, strict mapped repository and task, never mutate state',()=>{
 const before=JSON.stringify(data);
 const input={projectId:'agent-office',taskId:'office-queue-bridge',kind:'worktree',repo:REPOSITORIES['agent-office'][0].repo,reason:'İzole dal önerisi'};
 const r=actionDraft(data,input);
 assert.equal(r.applied,false);assert.equal(r.branchProposal,'office/office-queue-bridge');assert.equal(r.baseBranch,null);assert.equal(r.requiresUserApproval,true);
 assert.equal(JSON.stringify(data),before);
 for(const x of [{repo:'other/repo'},{projectId:'ebru-atlasi'},{reason:'x'},{kind:'execute'}])assert.throws(()=>actionDraft(data,{...input,...x}));
});
test('blocked dependency bars worktree/PR; issue draft can describe blocker',()=>{
 let i={projectId:'agent-office',taskId:'office-connect-windows',kind:'worktree',repo:REPOSITORIES['agent-office'][0].repo,reason:'Bloklanmış iş taslağı'};
 assert.throws(()=>actionDraft(data,i),/bağımlılıkları/);assert.throws(()=>actionDraft(data,{...i,kind:'pull-request'}));
 assert.equal(actionDraft(data,{...i,kind:'issue'}).type,'github-issue-proposal');
});
test('approval eligibility requires evidence for QA and satisfied dependencies for owner decision',()=>{
 assert.equal(approvalStatus(data,'office-queue-bridge').ready,true);
 assert.equal(approvalStatus(data,'elif-dot-final').ready,false);
 const approval=actionDraft(data,{projectId:'agent-office',taskId:'office-queue-bridge',kind:'approval',reason:'Kanıt inceleme'});
 assert.equal(approval.outcome,'not-decided');assert.equal(approval.applied,false);
 assert.throws(()=>actionDraft(data,{projectId:'elif-avatar',taskId:'elif-dot-final',kind:'approval',reason:'Karar inceleme'}));
});
test('done or unlinked projects cannot draft new Git actions',()=>{
 const input={projectId:'agent-office',taskId:'office-source-review',kind:'issue',repo:REPOSITORIES['agent-office'][0].repo,reason:'Yeni iş'};
 assert.throws(()=>actionDraft(data,input),/Tamamlanmış/);
 assert.equal(REPOSITORIES['personal-ops'].length,0);
});
