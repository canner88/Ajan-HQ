import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCommandCenter,messageDraft,normalizeOfficeMemory,displayBytes,mountCommandCenter} from '../shared-src/office-command-center.mjs';
import {readOfficeMemory} from '../src/office-resource-metrics.mjs';
const now=Date.now(),at=n=>new Date(now+n).toISOString(),ob1='a'.repeat(24),ob2='b'.repeat(24);
const queue={tasks:[
 {id:'hq-active',project:'agent-office',title:'Gerçek iş',role:'engineering',status:'running',priority:'P0',depends:[],evidenceCount:2,lastEvent:at(-1000)},
 {id:'hq-review',project:'agent-office',title:'QA işi',role:'qa',status:'review',priority:'P1',depends:['hq-active'],evidenceCount:1,lastEvent:at(-2000)},
 {id:'hq-owner',project:'agent-office',title:'Karar işi',status:'awaiting_owner',priority:'P2',lastEvent:at(-3000)},
 {id:'ebru-task',project:'ebru-atlasi',title:'Gizli diğer proje',status:'blocked'},
 {id:'hq-done',project:'agent-office',title:'Eski iş',status:'done'}
]};
const presence={source:'openbot-local-db',status:'connected',observedAt:at(-100),agents:[
 {id:ob1,name:'Caner bot',phase:'working',profile:{role:'Geliştirici',relatedTask:'hq-active',prompt:'PRIVATE PROMPT'}},
 {id:ob2,name:'Diğer bot',phase:'idle',profile:{role:'Test',relatedTask:'ebru-task'}},
 {id:'forged',name:'Uydurma',phase:'working'}
]};
const dot={source:'dot-explicit-lifecycle',status:'connected',observedAt:at(-500),dispatch:false,coordinator:{id:'dot-elif',name:'Elif',role:'Koordinasyon',phase:'working'},agents:[{id:'dot-ui-abc-def',name:'Alt ajan',role:'QA',phase:'completed'}]};
const events=[
 {kind:'task',id:'hq-review',from:'running',to:'review',observedAt:at(-2000),name:'PRIVATE RAW'},
 {kind:'task',id:'hq-active',from:'queued',to:'running',observedAt:at(-1000),name:'PRIVATE RAW'},
 {kind:'connection',id:'agent',from:'connected',to:'unavailable',observedAt:at(-5000)},
 {kind:'agent',id:ob1,from:'idle',to:'working',observedAt:at(-100)},
 {kind:'task',id:'ebru-task',from:'running',to:'blocked',observedAt:at(-1000)}
];
const mem=readOfficeMemory({now,total:()=>16*1073741824,free:()=>4*1073741824,rss:()=>100*1048576});
test('only actual HQ task and local aliases; never use Dot as OpenBot chat target',()=>{
 const m=buildCommandCenter(queue,presence,events,mem,dot,{now});
 assert.equal(m.tasks.length,4);assert.equal(m.counts.active,1);assert.equal(m.counts.agents,4);assert.equal(m.counts.liveAgents,4);
 assert.equal(m.tasks.find(t=>t.id==='hq-review').dependenciesMet,false);assert.equal(m.agents.find(a=>a.id===ob2).relatedTask,null);
 const draft=messageDraft(m.agents.find(a=>a.id===ob1),' Merhaba ');
 assert.deepEqual(draft,{agentId:ob1,draft:'Merhaba',dispatch:false});
 assert.equal(messageDraft(m.agents.find(a=>a.id==='dot-elif'),'Merhaba'),null);
 assert.ok(!JSON.stringify(m).includes('PRIVATE'));assert.ok(!JSON.stringify(m).includes('Gizli diğer proje'));
});
test('stale, unknown source, no connection or dispatch-enabled Dot never expose live/send capability',()=>{
 const stale={...presence,observedAt:at(-31000)};
 const m=buildCommandCenter(queue,stale,[],null,{...dot,observedAt:at(-181000)},{now});
 assert.equal(m.counts.liveAgents,0);assert.ok(m.agents.every(a=>a.phase==='unknown'&&!a.canMessage&&!a.canInspect));
 const empty=buildCommandCenter(queue,{...presence,source:'unverified'},[],null,{...dot,dispatch:true},{now});
 assert.equal(empty.agents.length,0);
 const outage=buildCommandCenter(null,{status:'unavailable',agents:presence.agents,observedAt:at(-100)},[],null,null,{now});
 assert.equal(outage.agents.length,2);assert.equal(outage.available,false);assert.equal(outage.counts.liveAgents,0);
});
test('notifications come only from actual actionable states and observed transitions; no duplicates or private text',()=>{
 const m=buildCommandCenter(queue,presence,[...events,...events],null,dot,{now});
 assert.equal(m.notifications.length,5);
 assert.equal(m.notifications.filter(n=>n.taskId==='hq-review').length,1);
 assert.ok(m.notifications.some(n=>n.kind==='observed-transition'&&n.agentId===ob1));assert.ok(m.notifications.some(n=>n.severity==='attention'));
 assert.ok(!JSON.stringify(m.notifications).includes('PRIVATE'));
 const none=buildCommandCenter(null,null,[],null,null,{now});assert.equal(none.notifications.length,0);
});
test('actual local memory values are separate and validation fails closed',()=>{
 const a=normalizeOfficeMemory(mem,now);assert.equal(a.usedPercent,75);assert.equal(a.usedBytes,12*1073741824);assert.equal(a.processRssBytes,100*1048576);
 assert.equal(displayBytes(a.totalBytes),'16 GB');assert.equal(displayBytes(null),'Bilinmiyor');assert.equal(displayBytes(a.processRssBytes),'100 MB');
 const b=normalizeOfficeMemory({...mem,usedBytes:1},now);assert.equal(b.totalBytes,null);assert.equal(b.processRssBytes,a.processRssBytes);assert.equal(b.usedPercent,null);
 assert.equal(normalizeOfficeMemory({...mem,observedAt:at(-30001)},now).available,false);
 const real=normalizeOfficeMemory(readOfficeMemory(),Date.now());assert.equal(real.available,true);assert.ok(real.totalBytes>0);assert.ok(real.processRssBytes>0);assert.equal(real.usedBytes,real.totalBytes-real.freeBytes);
});
class Element{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attributes={};this.value='';this.textContent='';this.disabled=false;this.classList={add:()=>{}};}
 append(...x){this.children.push(...x)}
 replaceChildren(...x){this.children=x}
 setAttribute(k,v){this.attributes[k]=v}
 contains(x){return x===this||this.children.some(c=>c?.contains?.(x))}
}
const walk=(n,f)=>[...(f(n)?[n]:[]),...n.children.flatMap(c=>walk(c,f))];
test('DOM click only opens existing unsent draft and routes native task/agent views; unread is local UI state',()=>{
 const doc={createElement:t=>new Element(t),activeElement:null},root=new Element('div'),actions=[],unread=[];
 const ui=mountCommandCenter(doc,root,{onMessage:(...a)=>actions.push(['chat',...a]),onTask:id=>actions.push(['task',id]),onAgent:id=>actions.push(['agent',id]),onOps:mode=>actions.push(['ops',mode]),onUnread:n=>unread.push(n)});
 ui.update(queue,presence,events,mem,dot);
 assert.equal(actions.length,0);assert.equal(ui.getUnread(),5);
 const text=walk(root,x=>x.tagName==='TEXTAREA')[0];text.value='Gerçek taslak';text.oninput();
 walk(root,x=>x.tagName==='BUTTON'&&x.textContent==='Görüşme aç')[0].onclick();
 assert.deepEqual(actions[0],['chat',ob1,'Gerçek taslak']);
 // Stale model refuses even an old rendered action closure.
 const oldButton=walk(root,x=>x.tagName==='BUTTON'&&x.textContent==='Görüşme aç')[0];doc.activeElement=text;
 ui.update(queue,{...presence,status:'unavailable'},events,mem,dot);oldButton.onclick();assert.equal(actions.length,1);doc.activeElement=null;
 ui.setTab('tasks');walk(root,x=>x.tagName==='BUTTON'&&x.textContent==='Görevi aç')[0].onclick();assert.deepEqual(actions[1],['task','hq-active']);
 ui.update(queue,presence,events,mem,dot);ui.setTab('agents');
 walk(root,x=>x.tagName==='BUTTON'&&x.textContent==='İncele')[0].onclick();assert.deepEqual(actions[2],['agent',ob1]);
 ui.setTab('notifications');walk(root,x=>x.tagName==='BUTTON'&&x.textContent==='Tümünü okudum')[0].onclick();assert.equal(ui.getUnread(),0);assert.equal(unread.at(-1),0);
 ui.update(queue,presence,events,mem,dot);assert.equal(ui.getUnread(),0);
 walk(root,x=>x.tagName==='BUTTON'&&x.textContent==='Güvenlik uyarıları / olay geçmişi')[0].onclick();assert.deepEqual(actions[3],['ops','safety']);
 ui.setTab('memory');assert.ok(walk(root,x=>x.tagName==='PROGRESS').length);assert.equal(actions.length,4);
});
