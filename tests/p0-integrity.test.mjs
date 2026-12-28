import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {init,addTask,validate,verifyAudit,claim,handoff,review,sealState} from '../src/core.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function fixture(){
 let s=init(['project-a'],{maxActive:1});
 for(let i=0;i<3;i++)s=addTask(s,{id:'task-'+i,project:'project-a',title:'test',role:'engineering',kind:'code',priority:'P0',resources:['repo-a'],depends:i===2?['task-0']:[]});
 return s;
}
// Rehash only the final event in these tests so semantic policy is tested independently of the digest.
function rehash(s){const last=s.audit.at(-1),{hash:old,...body}=last;body.stateDigest=hash(canonical({version:s.version,projects:s.projects,maxActive:s.maxActive,tasks:s.tasks}));s.audit[s.audit.length-1]={...body,hash:hash(body)};return s}
test('state-only tamper invalidates audit and validator',()=>{const s=fixture();s.tasks[0].title='edited';assert.equal(verifyAudit(s),false);assert.throws(()=>validate(s),/Invalid state or audit/)});
test('policy rejects over-cap running even with recomputed digest',()=>{const s=fixture();s.tasks[0].status='running';s.tasks[1].status='running';assert.throws(()=>validate(rehash(s)),/Active work cap/)});
test('policy rejects running and review sharing a resource',()=>{const s=fixture();s.maxActive=2;s.tasks[0].status='running';s.tasks[1].status='review';s.tasks[1].evidence=['test evidence'];assert.throws(()=>validate(rehash(s)),/Overlapping resource lock/)});
test('policy rejects unfinished dependencies across lifecycle',()=>{for(const status of ['running','review','done']){const s=fixture();s.tasks[2].status=status;s.tasks[2].evidence=['test evidence'];assert.throws(()=>validate(rehash(s)),/Unfinished dependency/)}});
test('policy rejects empty review evidence',()=>{const s=fixture();s.tasks[0].status='review';assert.throws(()=>validate(rehash(s)),/Review\/done without evidence/)});
test('policy rejects review without review requirement',()=>{const s=fixture();s.tasks[0].status='review';s.tasks[0].reviewRequired=false;s.tasks[0].evidence=['e'];assert.throws(()=>validate(rehash(s)),/Unexpected review state/)});
test('policy rejects stale blocker',()=>{const s=fixture();s.tasks[0].blocker='old';assert.throws(()=>validate(rehash(s)),/Stale blocker/)});
test('valid lifecycle retains digest and independent reviewer',()=>{let s=fixture();s=claim(s,'task-0','engineering');s=handoff(s,'task-0','engineering',['unit-test']);s=review(s,'task-0','qa','pass','reviewed');assert.equal(s.tasks[0].status,'done');assert.ok(verifyAudit(s));assert.ok(validate(s));assert.equal(s.version,2)});
test('legacy read only, explicit seal, old history unchanged',()=>{const s={version:1,projects:['project-a'],maxActive:2,tasks:[],audit:[]};const body={seq:1,when:'2026-12-28T00:00:00.000Z',event:'init',actor:'elif',taskId:null,detail:'legacy',prev:'genesis'};s.audit.push({...body,hash:hash(body)});assert.ok(validate(s));assert.throws(()=>addTask(s,{id:'task-a'}),/seal explicitly/);const sealed=sealState(s);assert.equal(sealed.version,2);assert.deepEqual(sealed.audit.slice(0,-1),s.audit);assert.deepEqual(sealed.tasks,s.tasks);assert.ok(validate(sealed));assert.deepEqual(sealState(sealed),sealed);});
test('v2 cannot drop its last state digest even with regenerated event hash',()=>{const s=fixture();const {hash:old,stateDigest:removed,...body}=s.audit.at(-1);s.audit[s.audit.length-1]={...body,hash:hash(body)};assert.equal(verifyAudit(s),false)});
