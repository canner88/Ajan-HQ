import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm,symlink} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve,sep} from 'node:path';import {createHash,randomUUID} from 'node:crypto';
import {listAgentWorkbenchReceipts} from '../src/office-agent-workbench.mjs';
import {createWorkbenchSession,createWorkbenchRetention,deriveWorkbenchTask,normalizeWorkbenchReceipts,createAgentWorkbench} from '../shared-src/agent-workbench.mjs';
const alias=s=>createHash('sha256').update(s).digest('hex').slice(0,24),a=alias('provider-a'),b=alias('provider-b'),createdAt='2026-12-29T10:00:00.000Z';
const receipt=(providerAgent,key,phase='completed')=>({key,agent:alias(providerAgent),providerAgent,createdAt,phase,delivery:'RAW_DELIVERY_ID',text:'PRIVATE PROMPT',answer:'PRIVATE ANSWER',path:'C:/PRIVATE'});
function mem(){const map=new Map;return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};}
test('receipt projection reads only exact visible agent, verifies matching raw-ID hash, strips all content and raw provider identifiers',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'hq-workbench-test-'));t.after(async()=>{assert.ok(resolve(dir).startsWith(resolve(tmpdir())+sep));await rm(dir,{recursive:true,force:true});});
 const good=randomUUID(),other=randomUUID(),wrong=randomUUID(),malformed=randomUUID();
 await writeFile(join(dir,good+'.json'),JSON.stringify(receipt('provider-a',good)));
 await writeFile(join(dir,other+'.json'),JSON.stringify(receipt('provider-b',other)));
 await writeFile(join(dir,wrong+'.json'),JSON.stringify({...receipt('provider-b',wrong),agent:a}));
 await writeFile(join(dir,malformed+'.json'),'{bad');
 await writeFile(join(dir,'not-a-receipt.txt'),'secret');
 const x=await listAgentWorkbenchReceipts(dir,a,[a,b]);assert.equal(x.status,'ready');assert.equal(x.contentAvailable,false);assert.deepEqual(x.receipts,[{key:good,agentId:a,phase:'completed',createdAt}]);assert.equal(x.partial,true);
 assert.deepEqual(x.children,{status:'not-verified',entries:[]});const json=JSON.stringify(x);for(const s of ['PRIVATE','RAW_DELIVERY','provider-a','provider-b','C:/'])assert.ok(!json.includes(s));
 assert.equal((await listAgentWorkbenchReceipts(dir,b,[a])).status,'not-authorized');
 assert.equal((await listAgentWorkbenchReceipts(dir,'../x',[a])).status,'not-authorized');
 assert.equal((await listAgentWorkbenchReceipts(join(dir,'missing'),a,[a])).status,'not-configured');
});
test('local receipt limit caps collection; malformed/unauthorized metadata rejected by UI',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'hq-workbench-limit-'));t.after(async()=>{assert.ok(resolve(dir).startsWith(resolve(tmpdir())+sep));await rm(dir,{recursive:true,force:true});});
 for(let i=0;i<3;i++){const key=randomUUID();await writeFile(join(dir,key+'.json'),JSON.stringify({...receipt('provider-a',key),createdAt:'2026-12-29T10:00:0'+i+'.000Z'}));}
 const x=await listAgentWorkbenchReceipts(dir,a,[a],{limit:2});assert.equal(x.receipts.length,2);assert.equal(x.partial,true);assert.ok(x.receipts[0].createdAt>x.receipts[1].createdAt);
 const z=normalizeWorkbenchReceipts({...x,receipts:[...x.receipts,{...x.receipts[0],agentId:b},{...x.receipts[0],key:'../bad'}]},a);assert.equal(z.receipts.length,2);assert.equal(normalizeWorkbenchReceipts({status:'ready',source:'fake',receipts:x.receipts},a).status,'not-available');
});
test('session-only conversation state cannot leak across agents, invent answer or overwrite completed phase',()=>{
 const session=createWorkbenchSession(),key=randomUUID(),other=randomUUID();assert.ok(session.recordSent({agentId:a,key,text:'Merhaba',phase:'accepted'}));assert.ok(session.recordResult({agentId:a,key,phase:'running',answer:'not verified'}));assert.equal(session.list(a)[0].answer,'');
 assert.ok(session.recordResult({agentId:a,key,phase:'completed',answer:'Gerçek yanıt'}));assert.equal(session.list(a)[0].answer,'Gerçek yanıt');assert.equal(session.recordResult({agentId:a,key,phase:'running'}),false);
 assert.ok(session.recordSent({agentId:b,key:other,text:'Başka kişi',phase:'accepted'}));assert.equal(session.list(a).length,1);assert.equal(session.list(b).length,1);assert.equal(session.recordSent({agentId:'invalid',key,text:'no',phase:'accepted'}),false);assert.equal(session.recordSent({agentId:a,key,text:'different',phase:'accepted'}),false);
});
test('local history defaults off, explicit opt-in only, 50 rows and bounded prompt/answer, clear does not touch personal notes',()=>{
 const store=mem(),r=createWorkbenchRetention(store);const k=randomUUID();const row={agentId:a,key:k,phase:'completed',text:'Prompt',answer:'x'.repeat(3000),observedAt:createdAt};
 assert.equal(r.enabled(),false);assert.equal(r.saveVerified(row),false);assert.ok(r.setEnabled(true));assert.ok(r.saveVerified(row));assert.equal(r.list(a)[0].answer.length,2000);assert.equal(r.list(b).length,0);assert.equal(r.saveVerified({...row,phase:'running'}),false);assert.equal(r.saveVerified({...row,text:'x'.repeat(601)}),false);
 for(let i=0;i<55;i++)assert.ok(r.saveVerified({...row,key:randomUUID()}));assert.equal(r.list(a).length,50);
 assert.ok(r.setEnabled(false));assert.equal(r.saveVerified({...row,key:randomUUID()}),false);assert.equal(r.list(a).length,50);
 store.setItem('ajan-hq:agent-memory:v1:'+a,'note');assert.ok(r.clear());assert.equal(r.list(a).length,0);assert.equal(store.getItem('ajan-hq:agent-memory:v1:'+a),'note');
});
test('task relationships require exact relatedTask and show real prerequisites/no fabricated steps; observed events only',()=>{
 const p={tasks:[{id:'task-a',title:'Assigned',status:'running',depends:['task-b','unknown','task-b'],reviewRequired:true,evidence:[{path:'private'}]},{id:'task-b',title:'Precondition',status:'done',role:'Other'}]};
 const agent={id:a,profile:{relatedTask:'task-a',role:'Irrelevant'}},events=[{kind:'task',id:'task-a',from:'queued',to:'running',observedAt:createdAt,detail:'PRIVATE'},{kind:'task',id:'task-b',from:'queued',to:'done',observedAt:createdAt}];
 const m=deriveWorkbenchTask(agent,p,events);assert.equal(m.task.title,'Assigned');assert.equal(m.task.evidenceCount,1);assert.deepEqual(m.prerequisites.map(x=>[x.id,x.status]),[['task-b','done'],['unknown','unknown']]);assert.equal(m.events.length,1);assert.ok(!JSON.stringify(m).includes('PRIVATE')&&!JSON.stringify(m).includes('private'));
 assert.equal(deriveWorkbenchTask({id:a,profile:{role:'Irrelevant'}},p).status,'not-verified');
 assert.equal(deriveWorkbenchTask(agent,{tasks:[p.tasks[0],p.tasks[0]]}).status,'not-verified');
});
test('UI hooks retain only future completed text after explicit opt-in and ignore prior session text',async()=>{
 class E{constructor(tag){this.tagName=tag;this.children=[];this.style={};this.textContent='';this.value='';this.checked=false;this.className='';this.classList={add:()=>{},contains:()=>false};}append(...n){this.children.push(...n)}prepend(...n){this.children.unshift(...n)}replaceChildren(...n){this.children=[...n]}setAttribute(){}contains(){return false}}
 const root=new E('div'),store=mem();globalThis.document={createElement:t=>new E(t),activeElement:null};globalThis.window={confirm:()=>true,localStorage:store};
 const x=createAgentWorkbench({container:root,storage:store,loadReceipts:async()=>({source:'hq-local-receipts',status:'ready',receipts:[]})});
 const all=e=>[e,...e.children.flatMap(all)],agent={id:a,name:'Murat',phase:'idle',profile:{role:'Yönetim'}};
 x.show(agent,{tasks:[]});await new Promise(r=>setTimeout(r,0));const old=randomUUID();
 x.recordSent({agentId:a,key:old,text:'Old session prompt',phase:'accepted'});x.recordResult({agentId:a,key:old,phase:'completed',answer:'Old session answer'});assert.equal(createWorkbenchRetention(store).list(a).length,0);
 const checkbox=all(root).find(e=>e.tagName==='input'&&e.type==='checkbox');assert.ok(checkbox);checkbox.checked=true;checkbox.onchange();
 const fresh=randomUUID();x.recordSent({agentId:a,key:fresh,text:'New prompt',phase:'accepted'});x.recordResult({agentId:a,key:fresh,phase:'completed',answer:'New verified answer'});
 const retained=createWorkbenchRetention(store).list(a);assert.equal(retained.length,1);assert.equal(retained[0].key,fresh);assert.equal(retained[0].text,'New prompt');
 x.hide();assert.equal(root.children.length,0);
});
