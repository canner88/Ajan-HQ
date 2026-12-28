import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectState} from '../src/office-projection.mjs';
import {meetingAgenda,delegationHint,makeMeetingRecord,readMeetingArchive,writeMeetingArchive,mergeMeetingArchives} from '../studio-src/v9-meetings.mjs';
const data=projectState(JSON.parse(readFileSync(new URL('../portfolio-state.json',import.meta.url),'utf8')));
const create=(args={},id='meeting-1')=>makeMeetingRecord(data,{kind:'decision-note',projectId:'agent-office',participantIds:['engineering','qa'],subject:'Ofis karar kaydı',body:'Önce bağımsız kontrol yapılması gerekiyor.',taskId:'office-queue-bridge',...args},{id,now:'2026-12-28T07:00:00Z'});
test('agenda uses exact current project tasks, real recorded roles and cross-project dependencies',()=>{
 const a=meetingAgenda(data,'elif-avatar');
 assert.equal(a.total,data.tasks.filter(t=>t.project==='elif-avatar').length);
 assert.equal(a.open.length+a.completed,a.total);
 assert.ok(a.dependencies.some(t=>t.id==='office-connect-windows'));
 assert.ok(a.roles.some(r=>r.id==='operations'&&r.dependency>0));
 assert.ok(a.roles.some(r=>r.id==='creative'&&r.own>0));
 for(const t of a.open)assert.equal(t.project,'elif-avatar');
});
test('unknown project and task rejected',()=>{
 assert.throws(()=>meetingAgenda(data,'unknown'));
 assert.throws(()=>delegationHint(data,'agent-office','elif-avatar-model','creative'));
});
test('delegation warns missing dependencies and preserves current responsible role',()=>{
 const h=delegationHint(data,'agent-office','office-connect-windows','engineering');
 assert.equal(h.expectedOwner,'operations');assert.equal(h.isOwner,false);
 assert.ok(h.waiting.includes('office-queue-bridge'));
 assert.equal(h.eligible,false);
});
test('human-created note is unapplied and does not mutate state',()=>{
 const before=JSON.stringify(data);const r=create();
 assert.equal(r.applied,false);assert.equal(r.authorship,'human-entered-unverified');
 assert.equal(r.sourceRevision,data.revision);assert.deepEqual(r.participantIds,['engineering','qa']);
 assert.equal(JSON.stringify(data),before);
});
test('delegation remains a proposal even for blocked task; unknown role or unrelated task invalid',()=>{
 const note=create({kind:'delegation-proposal',taskId:'office-connect-windows',proposedRole:'engineering'});
 assert.equal(note.applied,false);assert.equal(note.proposedRole,'engineering');
 assert.throws(()=>create({kind:'delegation-proposal',proposedRole:'unknown'}));
 assert.throws(()=>create({taskId:'elif-avatar-model'}));assert.throws(()=>create({participantIds:['fake']}));
});
test('archive round-trip is deterministic and duplicate identical notes deduplicate',()=>{
 const a=create(),b=create({subject:'İkinci not'},'meeting-2'),r=readMeetingArchive(writeMeetingArchive([a,b]));
 assert.deepEqual(r,[a,b]);
 assert.equal(mergeMeetingArchives([a],[a,b]).length,2);
});
test('archive conflicting ID, invalid fields, oversized input, credential text, and forged approval rejected',()=>{
 const a=create(),b=create({subject:'İçerik değişti'});
 assert.throws(()=>mergeMeetingArchives([a],[b]),/kimlik/);
 assert.throws(()=>readMeetingArchive(JSON.stringify({schema:1,records:[{...a,applied:true}]})));
 assert.throws(()=>readMeetingArchive(JSON.stringify({schema:1,records:[{...a,execute:'now'}]})));
 assert.throws(()=>readMeetingArchive(' '.repeat(129000)),/sınır/);
 assert.throws(()=>create({body:'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxx'}),/Gizli/);
 assert.throws(()=>create({participantIds:['engineering','engineering']}));
});
