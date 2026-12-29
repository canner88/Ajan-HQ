import {displayAgentName} from './agent-display-name.mjs';
const HQ='agent-office',DOT='dot-explicit-lifecycle',OPEN='openbot-local-db';
const clean=(v,n=100)=>typeof v==='string'?v.replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/[a-f0-9]{24,}/gi,'[kimlik]').replace(/\s+/g,' ').trim().slice(0,n):'';
const validTime=(v,now,ttl)=>{const t=typeof v==='number'?v:Date.parse(v??'');return Number.isFinite(t)&&t<=now+1000&&now-t<=ttl;};
const terminals=new Set(['completed','failed','interrupted']);
const dotTerminal=new Set(['completed','failed']);
const cap=(v,min,max)=>Math.max(min,Math.min(max,v));
const phaseLabel={working:'Çalışıyor',waiting:'Bekliyor',completed:'Tur tamamlandı',failed:'Tur başarısız',interrupted:'Tur kesildi',idle:'Boşta'};
const agentId=a=>typeof a?.id==='string'&&a.id.length<=80&&a.id.length>0?a.id:null;
const label=a=>clean(displayAgentName(a),48)||'Ajan';
const taskMap=p=>new Map((Array.isArray(p?.tasks)?p.tasks:[]).filter(t=>t?.project===HQ&&typeof t.id==='string').slice(0,200).map(t=>[t.id,t]));
// Normalized record adapter: only actual saved decisions or authored notes, never pending cards,
// visual group visits, raw prompts, or generated summaries. Caller must map verified local records.
export function meetingSummary(records){
 const rows=[],seen=new Set();
 for(const r of Array.isArray(records)?records:[]){
  if(r?.source!=='hq-meeting-record'||r.verified!==true||r.project!==HQ||!['decision','note'].includes(r.kind)||typeof r.id!=='string'||seen.has(r.id)||!Number.isFinite(Date.parse(r.at)))continue;
  const text=clean(r.text,300);if(!text)continue;seen.add(r.id);rows.push({kind:r.kind,label:r.kind==='decision'?'Kayıtlı karar':'Kayıtlı not',text,at:new Date(r.at).toISOString()});
  if(rows.length>=100)break;
 }
 rows.sort((a,b)=>b.at.localeCompare(a.at));return {status:rows.length?'recorded':'empty',label:rows.length?'Doğrulanmış toplantı kayıtları':'Doğrulanmış toplantı kaydı yok.',records:rows.slice(0,8)};
}
export function createOfficeLiveOverlays({clock=Date.now,maxBubbles=6,maxNotifications=12}={}){
 const bubbleCap=cap(Math.floor(maxBubbles)||6,1,8),noticeCap=cap(Math.floor(maxNotifications)||12,1,24);
 let bubbles=[],notices=[],known=0,lastRender=-Infinity,latestOpen=-Infinity,latestDot=-Infinity;
 let priorDot=null,priorTasks=null;const seen=new Map(),pool=[];
 const trim=now=>{notices=notices.filter(n=>now-n.at<=120000).slice(0,noticeCap);for(const [k,t] of seen)if(now-t>360000)seen.delete(k);};
 function add(key,n,now,eligible){if(seen.has(key))return;seen.set(key,now);while(seen.size>512)seen.delete(seen.keys().next().value);if(eligible)notices.unshift({...n,at:now});}
 function observe({presence,dot,portfolio}={}){
  const now=clock();trim(now);const tasks=taskMap(portfolio),next=[];
  const openOk=presence?.source===OPEN&&presence.status==='connected'&&validTime(presence.observedAt,now,30000)&&Array.isArray(presence.agents);
  const dotOk=dot?.source===DOT&&dot.status==='connected'&&dot.dispatch===false&&validTime(dot.observedAt,now,180000)&&Array.isArray(dot.agents);
  latestOpen=openOk?Date.parse(presence.observedAt):-Infinity;latestDot=dotOk?Date.parse(dot.observedAt):-Infinity;
  if(openOk){
   const ids=new Set();
   for(const a of presence.agents.slice(0,200)){
    const id=agentId(a);if(!id||ids.has(id))continue;ids.add(id);
    const e=a.terminalEvent,t=tasks.get(a.profile?.relatedTask),title=clean(t?.title,76);
    if(e&&/^[a-f0-9]{24}$/i.test(e.id??'')&&terminals.has(e.kind)&&validTime(e.at,now,45000)){
     add(OPEN+':'+id+':'+e.id,{source:OPEN,name:label(a),kind:e.kind,text:phaseLabel[e.kind]+' · OpenBot'},now,known>0);
     if(now-e.at<=12000&&a.phase!=='working')next.push({id,source:OPEN,name:label(a),phase:e.kind,text:phaseLabel[e.kind],priority:0,expires:e.at+12000});
    }
    if(['working','waiting'].includes(a.phase))next.push({id,source:OPEN,name:label(a),phase:a.phase,text:phaseLabel[a.phase],detail:title?'Atanan HQ görevi: '+title:'',priority:a.phase==='working'?1:2});
   }
  }
  if(dotOk){const nextDot=new Map();for(const a of [dot.coordinator,...dot.agents].slice(0,17)){
    const id=agentId(a);if(!id||nextDot.has(id)||a.source!==DOT)continue;nextDot.set(id,a.phase);
    if(a.phase==='working')next.push({id,source:DOT,name:label(a),phase:'working',text:'Çalışıyor',detail:clean(a.task,76),priority:1});
    if(dotTerminal.has(a.phase)&&priorDot?.get(id)==='working')add(DOT+':'+id+':'+a.phase,{source:DOT,name:label(a),kind:a.phase,text:a.phase==='completed'?'Dot görevi tamamlandı':'Dot görevi başarısız'},now,true);
   }priorDot=nextDot;
  }else priorDot=null;
  if(Array.isArray(portfolio?.tasks)){
   const nextTasks=new Map();for(const [id,t] of tasks){nextTasks.set(id,t.status);if(t.status==='done'&&priorTasks?.has(id)&&priorTasks.get(id)!=='done')add('hq:'+id,{source:HQ,name:clean(t.title,76)||'HQ görevi',kind:'done',text:'HQ kuyruğunda tamamlandı'},now,true);}
   priorTasks=nextTasks;
  }else priorTasks=null;
  if(openOk)known++;
  bubbles=next.sort((a,b)=>a.priority-b.priority||a.name.localeCompare(b.name,'tr'));trim(now);
  return {bubbles:bubbles.slice(),notifications:notices.slice()};
 }
 const activeBubbles=now=>bubbles.filter(b=>(!b.expires||now<b.expires)&&(b.source===OPEN?now-latestOpen<=30000:now-latestDot<=180000));
 function render({layer,stations,project,now=clock(),enabled=true}={}){
  if(!layer||typeof project!=='function')return 0;
  if(!enabled){for(const n of pool)n.hidden=true;return 0;}
  if(now-lastRender<125)return pool.filter(n=>!n.hidden).length;lastRender=now;
  const width=layer.clientWidth,height=layer.clientHeight;
  if(width<120||height<90){for(const n of pool)n.hidden=true;return 0;}
  const lookup=new Map();for(const s of stations??[])if(s?.agent?.id&&s.actor?.group?.visible!==false)lookup.set(s.agent.id,s);
  const placed=[];let count=0;
  for(const b of activeBubbles(now)){
   if(count>=bubbleCap)break;const station=lookup.get(b.id);if(!station)continue;
   const p=project(station);if(!p?.visible||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>width||p.y<0||p.y>height)continue;
   const w=Math.min(210,width-12),h=b.detail?62:42,x=cap(p.x-w/2,6,width-w-6),y=p.y-h-10;
   if(y<6||y+h>height-6||placed.some(q=>x<q.x+q.w+6&&x+w+6>q.x&&y<q.y+q.h+6&&y+h+6>q.y))continue;
   let n=pool[count];if(!n){n=layer.ownerDocument.createElement('div');n.className='hqLiveBubble';n.append(layer.ownerDocument.createElement('strong'),layer.ownerDocument.createElement('span'),layer.ownerDocument.createElement('small'));layer.appendChild(n);pool.push(n);}
   const key=[b.name,b.text,b.detail,b.source,b.phase].join('|');if(n.dataset.key!==key){n.dataset.key=key;n.dataset.phase=b.phase;n.children[0].textContent=b.name+' · '+(b.source===DOT?'Dot':'OpenBot');n.children[1].textContent=b.text;n.children[2].textContent=b.detail??'';n.children[2].hidden=!b.detail;}
   n.hidden=false;n.style.width=w+'px';n.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)';placed.push({x,y,w,h});count++;
  }
  for(let i=count;i<pool.length;i++)pool[i].hidden=true;return count;
 }
 return {observe,render,bubbles:()=>activeBubbles(clock()).slice(),notifications:()=>{trim(clock());return notices.slice();},clear(){bubbles=[];for(const n of pool)n.hidden=true;},meetingSummary};
}
export function createMeetingRecords({storage,clock=Date.now,key='hq-meeting-records-v1',limit=40}={}){
 const cap= Math.max(1,Math.min(50,Math.floor(limit)||40));
 const valid=r=>r?.source==='hq-meeting-record'&&r.verified===true&&r.project===HQ&&r.authoredBy==='user'&&typeof r.id==='string'&&/^meeting-[a-z0-9-]{1,80}$/i.test(r.id)&&['decision','note'].includes(r.kind)&&!!clean(r.text,300)&&Number.isFinite(Date.parse(r.at));
 let rows=[];try{const raw=JSON.parse(storage?.getItem(key)??'[]');if(Array.isArray(raw))rows=raw.filter(valid).slice(0,cap).map(r=>({...r,text:clean(r.text,300)}));}catch{}
 return {list:()=>rows.map(r=>({...r})),summary:()=>meetingSummary(rows),save({kind,text}={}){
  const value=clean(text,300),now=clock();if(!['decision','note'].includes(kind)||!value||!Number.isFinite(now))return {ok:false,reason:'Geçerli not veya karar gerekli.'};
  const r={source:'hq-meeting-record',verified:true,project:HQ,authoredBy:'user',id:'meeting-'+now.toString(36)+'-'+(rows.length+1)+'-'+Math.random().toString(36).slice(2,10),kind,text:value,at:new Date(now).toISOString()};
  const next=[r,...rows].slice(0,cap);try{if(!storage)throw Error('storage unavailable');storage.setItem(key,JSON.stringify(next));}catch{return {ok:false,reason:'Yerel depolama kullanılamıyor; kayıt yapılmadı.'};}rows=next;return {ok:true,record:{...r}};
 }};
}
export function renderMeetingSummary(container,records){
 const summary=meetingSummary(records),doc=container.ownerDocument;container.replaceChildren();
 const title=doc.createElement('strong');title.textContent=summary.label;container.append(title);
 for(const row of summary.records){const line=doc.createElement('p'),meta=doc.createElement('small'),text=doc.createElement('span');line.className='hqMeetingRecord';meta.textContent=row.label+' · '+new Date(row.at).toLocaleString('tr-TR');text.textContent=row.text;line.append(meta,text);container.append(line);}
 return summary;
}
