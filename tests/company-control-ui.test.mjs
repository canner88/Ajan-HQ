import test from 'node:test';
import assert from 'node:assert/strict';
import {companyDraft,mountCompanyControl} from '../shared-src/company-control-ui.mjs';
const A='a'.repeat(24),B='b'.repeat(24);
const task={id:'hq-ready-task',project:'agent-office',role:'engineering',status:'queued',priority:'P1',title:'Real task',depends:[]};
const p=(agents)=>({source:'openbot-local-db',status:'connected',observedAt:new Date().toISOString(),agents});
const agent=(id,name,phase='idle')=>({id,phase,profile:{id,name,providerAssignment:'applied',dispatch:false,skills:[{name:'Testing'}]}});
const draft={taskId:task.id,agentId:A,mode:'draft',dispatch:false,project:'agent-office'};
test('drafts require consistent recipient and task, never send or certify',()=>{
 const r={taskId:task.id,title:task.title,agentId:A,draft};
 assert.equal(companyDraft('assignment',r).agentId,A);assert.ok(companyDraft('assignment',r).message.length<=600);
 assert.equal(companyDraft('assignment',{...r,agentId:B}),null);
 assert.equal(companyDraft('assignment',{...r,draft:{...draft,dispatch:true}}),null);
 const q=companyDraft('quality',{...r,reviewer:{agentId:A}});assert.match(q.message,/aynı kişiysen dur/);assert.match(q.message,/Otomatik kabul/);
});
function makeDom(){const doc={createElement:(tag)=>({tag,ownerDocument:doc,textContent:'',children:[],attrs:{},append(...rows){this.children.push(...rows)},replaceChildren(...rows){this.children=rows},setAttribute(k,v){this.attrs[k]=v}})};return doc.createElement('div')}
const all=e=>[e,...e.children.flatMap(all)];
const find=(e,t)=>all(e).find(x=>x.textContent===t);
test('company panel renders all four tabs and keeps opening drafts explicit; stale candidates cannot be used',()=>{
 const root=makeDom(),opened=[],tasks=[task],portfolio={tasks,next:[task],maxActive:2};
 let snap={portfolio,presence:p([agent(A,'ultron'),agent(B,'Dr. Eggbot')])};
 const ui=mountCompanyControl({container:root,getSnapshot:()=>snap,onDraft:(...v)=>opened.push(v),onTask:()=>{},onMeeting:()=>{},onAgent:()=>{}});
 ui.update(snap);assert.equal(opened.length,0);assert.ok(find(root,'Taslak hazırla'));
 snap={...snap,presence:p([agent(A,'ultron','working'),agent(B,'Dr. Eggbot')])};find(root,'Taslak hazırla').onclick();assert.equal(opened.length,0);
 snap={...snap,presence:p([agent(A,'ultron'),agent(B,'Dr. Eggbot')])};ui.update(snap);find(root,'Taslak hazırla').onclick();assert.equal(opened.length,1);assert.equal(opened[0][0],A);
 for(const t of ['Kalite','Günlük rapor','Performans']){find(root,t).onclick();assert.ok(all(root).some(x=>x.attrs.role==='tabpanel'));}
 assert.ok(find(root,'Ajan performansı'));assert.ok(find(root,'HQ görevleri'));
});
