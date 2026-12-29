import {displayAgentName} from './agent-display-name.mjs';
// My Office (MIT) interaction concepts, original HQ implementation.
// No network calls, provider dispatch, synthetic conversations, desktop notifications, or model estimation.
const TASK=/^[a-z][a-z0-9-]{1,79}$/,OB=/^[a-f0-9]{24}$/,DOT=/^dot-(?:elif|ui-[a-zA-Z0-9_-]{2,90})$/;
const STATUS=Object.freeze({running:'Aktif',queued:'Sırada',review:'QA bekliyor',blocked:'Engelli',awaiting_owner:'Onay bekliyor',done:'Tamamlandı'});
const PHASE=Object.freeze({working:'Çalışıyor',waiting:'Bekliyor',idle:'Boşta',completed:'Tamamlandı',error:'Hata',unknown:'Bilinmiyor'});
const ORDER={running:0,awaiting_owner:1,review:2,blocked:3,queued:4,done:5};
const A=['working','waiting','idle','completed','error','unknown'];
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=100000;
const arr=x=>Array.isArray(x)?x:[];
const bytes=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e16;
const own=(x,k)=>Object.hasOwn(x,k);
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?Date.parse(x):null;
const near=(t,now,ttl)=>t!==null&&t<=now+60000&&now-t<=ttl;
const title=(v,n=100)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\b(?:sk-[a-zA-Z0-9_-]{8,}|gh[pousr]_[a-zA-Z0-9]{8,}|Bearer\s+\S+)/gi,'[gizli]').trim().slice(0,n):'';
export function displayBytes(v){if(!bytes(v))return 'Bilinmiyor';return v>=1073741824?(v/1073741824).toLocaleString('tr-TR',{maximumFractionDigits:1})+' GB':Math.round(v/1048576).toLocaleString('tr-TR')+' MB'}
export function normalizeOfficeMemory(raw,now=Date.now()){
 const at=time(raw?.observedAt);
 const unavailable={available:false,status:'unavailable',observedAt:null,totalBytes:null,freeBytes:null,usedBytes:null,processRssBytes:null,usedPercent:null};
 if(!raw||raw.source!=='node-os'||raw.scope!=='local-host-and-hq-process'||raw.status!=='measured'||!near(at,now,30000))return unavailable;
 const t=raw.totalBytes,f=raw.freeBytes,u=raw.usedBytes,r=raw.processRssBytes;
 const host=bytes(t)&&t>0&&bytes(f)&&f<=t&&bytes(u)&&u===t-f;
 const rss=bytes(r)&&r>0?r:null;
 return {available:host||rss!==null,status:'measured',observedAt:raw.observedAt,totalBytes:host?t:null,freeBytes:host?f:null,usedBytes:host?u:null,usedPercent:host?Math.round(u/t*100):null,processRssBytes:rss};
}
function tasksOf(portfolio){
 const map=new Map();
 for(const t of arr(portfolio?.tasks).slice(0,500)){
  if(!t||t.project!=='agent-office'||!TASK.test(t.id??'')||!own(STATUS,t.status)||map.has(t.id))continue;
  map.set(t.id,{id:t.id,title:title(t.title,130)||t.id,role:title(t.role,50)||'Bilinmiyor',status:t.status,statusLabel:STATUS[t.status],priority:/^P[0-9]$/.test(t.priority??'')?t.priority:null,evidenceCount:count(t.evidenceCount)?t.evidenceCount:null,lastEvent:time(t.lastEvent)===null?null:t.lastEvent,depends:arr(t.depends).filter(id=>TASK.test(id??'')).slice(0,50)});
 }
 const all=[...map.values()];
 for(const t of all)t.dependenciesMet=t.depends.every(id=>map.get(id)?.status==='done');
 return all.sort((a,b)=>ORDER[a.status]-ORDER[b.status]||(a.priority??'P9').localeCompare(b.priority??'P9')||a.title.localeCompare(b.title,'tr'));
}
function agentsOf(presence,dotPresence,tasks,now){
 const ids=new Set(tasks.map(t=>t.id)),out=[],seen=new Set();
 const obLive=presence?.status==='connected'&&near(time(presence.observedAt),now,30000);
 const obAllowed=presence?.source==='openbot-local-db'||(presence?.status!=='connected'&&presence?.source===undefined);
 for(const a of obAllowed?arr(presence?.agents).slice(0,200):[]){
  if(!OB.test(a?.id??'')||seen.has(a.id)||a.source&&a.source!=='openbot-local-db')continue;seen.add(a.id);
  out.push({id:a.id,name:title(displayAgentName(a),64)||'OpenBot ajanı',role:title(a.profile?.role,64)||'OpenBot',relatedTask:ids.has(a.profile?.relatedTask)?a.profile.relatedTask:null,phase:obLive&&A.includes(a.phase)?a.phase:'unknown',source:'openbot',live:obLive,canInspect:obLive,canMessage:obLive});
 }
 const dotLive=dotPresence?.source==='dot-explicit-lifecycle'&&dotPresence.status==='connected'&&dotPresence.dispatch===false&&near(time(dotPresence.observedAt),now,180000);
 if(dotPresence?.source==='dot-explicit-lifecycle'&&dotPresence.dispatch===false){
  for(const a of [dotPresence.coordinator,...arr(dotPresence.agents)].slice(0,50)){
   if(!a||!DOT.test(a.id??'')||seen.has(a.id))continue;seen.add(a.id);
   out.push({id:a.id,name:title(a.name,64)||'Dot ajanı',role:title(a.role,64)||'Dot',relatedTask:null,phase:dotLive&&A.includes(a.phase)?a.phase:'unknown',source:'dot',live:dotLive,canInspect:dotLive,canMessage:false});
  }
 }
 return {agents:out,openbotConnected:obLive&&obAllowed,dotConnected:dotLive};
}
function notificationsOf(tasks,agents,activity,now){
 const taskBy=new Map(tasks.map(x=>[x.id,x])),agentBy=new Map(agents.map(x=>[x.id,x])),out=new Map();
 for(const t of tasks)if(['awaiting_owner','review','blocked'].includes(t.status)){
  const id='task-state:'+t.id+':'+t.status+':'+(t.lastEvent??'unknown');
  out.set(id,{id,kind:'task-state',severity:t.status==='awaiting_owner'?'attention':t.status==='blocked'?'warning':'review',title:t.title,notice:STATUS[t.status],taskId:t.id,agentId:null,at:t.lastEvent});
 }
 for(const e of arr(activity).slice(0,100)){
  const at=time(e?.observedAt);if(at===null||at>now+60000||now-at>86400000||typeof e.from!=='string'||typeof e.to!=='string'||e.from===e.to)continue;
  let topic,notice,taskId=null,agentId=null;
  if(e.kind==='task'&&taskBy.has(e.id)&&own(STATUS,e.from)&&own(STATUS,e.to)){
   taskId=e.id;topic=taskBy.get(taskId).title;notice=STATUS[e.from]+' → '+STATUS[e.to];
   // The current actionable state already has its own notification; do not duplicate it.
   const t=taskBy.get(taskId);if(t.status===e.to&&['awaiting_owner','review','blocked'].includes(t.status))continue;
  }else if(e.kind==='agent'&&agentBy.has(e.id)&&own(PHASE,e.from)&&own(PHASE,e.to)){
   agentId=e.id;topic=agentBy.get(agentId).name;notice=PHASE[e.from]+' → '+PHASE[e.to];
  }else if(e.kind==='connection'&&['agent','task'].includes(e.id)&&['connected','unavailable'].includes(e.from)&&['connected','unavailable'].includes(e.to)){
   topic=e.id==='agent'?'OpenBot bağlantısı':'HQ kuyruk bağlantısı';notice=e.to==='connected'?'Yeniden doğrulandı':'Bağlantı doğrulanamadı';
  }else continue;
  const id='event:'+e.kind+':'+e.id+':'+at+':'+e.from+':'+e.to;
  out.set(id,{id,kind:'observed-transition',severity:e.to==='unavailable'?'warning':'info',title:topic,notice,taskId,agentId,at:e.observedAt});
 }
 return [...out.values()].sort((a,b)=>(time(b.at)??0)-(time(a.at)??0)||a.id.localeCompare(b.id)).slice(0,100);
}
export function buildCommandCenter(portfolio,presence,activity=[],memory=portfolio?.memory,dotPresence=null,{now=Date.now()}={}){
 const tasks=tasksOf(portfolio),{agents,openbotConnected,dotConnected}=agentsOf(presence,dotPresence,tasks,now);
 const notifications=notificationsOf(tasks,agents,activity,now),mem=normalizeOfficeMemory(memory,now);
 return {available:Array.isArray(portfolio?.tasks),tasks,agents,notifications,memory:mem,openbotConnected,dotConnected,
 counts:{tasks:tasks.length,active:tasks.filter(t=>t.status==='running').length,agents:agents.length,liveAgents:agents.filter(a=>a.live).length,notifications:notifications.length}};
}
// The only messaging handoff this module can create is an unsent draft for a verified OpenBot alias.
// The caller must open the existing capability-gated conversation; never invoke a send endpoint here.
export function messageDraft(agent,text=''){
 if(!agent?.canMessage||agent.source!=='openbot'||!OB.test(agent.id??''))return null;
 const draft=typeof text==='string'?text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'').trim().slice(0,600):'';
 return {agentId:agent.id,draft,dispatch:false};
}
const TABS=[['chat','Mesajlar'],['notifications','Bildirim'],['tasks','Görevler'],['agents','Ajanlar'],['memory','RAM']];
const labelAt=x=>time(x)===null?'Zaman bilinmiyor':new Date(x).toLocaleString('tr-TR',{dateStyle:'short',timeStyle:'short'});
export function mountCommandCenter(doc,root,{onTask=()=>{},onAgent=()=>{},onMessage=()=>{},onOps=()=>{},onUnread=()=>{},onTab=()=>{}}={}){
 if(!root)throw Error('Command center host missing');
 const make=(tag,text='',className='')=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e};
 const button=(text,action,disabled=false,cls='')=>{const b=make('button',text,cls);b.type='button';b.disabled=disabled;b.onclick=action;return b};
 root.classList.add('hqCommandCenter');
 const tabs=make('div','','hqCommandTabs'),summary=make('small','','hqCommandSummary'),body=make('div','','hqCommandBody');
 const tabButtons=new Map();
 for(const [id,text] of TABS){const b=button(text,()=>setTab(id));b.setAttribute('aria-pressed','false');tabButtons.set(id,b);tabs.append(b)}
 root.replaceChildren(tabs,summary,body);
 let view='chat',model=buildCommandCenter(null,null),seen=new Set(),query='',taskFilter='open',selectedChat=null,draft='',key='';
 function unread(){return model.notifications.reduce((n,x)=>n+(!seen.has(x.id)?1:0),0)}
 function report(){
  const n=unread();tabButtons.get('notifications').textContent=n?'Bildirim '+n:'Bildirim';
  summary.textContent=model.counts.liveAgents+' doğrulanmış profil · '+model.counts.active+' aktif HQ görev'+(model.available?'':' · Kuyruk bilinmiyor');
  onUnread(n);
 }
 function setTab(id){if(!TABS.some(x=>x[0]===id))return false;view=id;onTab(id);key='';for(const [k,b] of tabButtons)b.setAttribute('aria-pressed',String(k===view));render();return true}
 function mark(id){seen.add(id);while(seen.size>500)seen.delete(seen.values().next().value);report()}
 function agentById(id){return model.agents.find(a=>a.id===id)}
 function canOpen(id){return agentById(id)?.canInspect===true}
 const agentButton=(a,text='İncele')=>button(text,()=>{if(canOpen(a.id))onAgent(a.id)},!a.canInspect);
 function taskButton(t){return button('Görevi aç',()=>{if(model.tasks.some(x=>x.id===t.id))onTask(t.id)})}
 function card(titleText,detail){const box=make('article','','hqCommandCard');box.append(make('strong',titleText),make('small',detail));return box}
 function note(text){body.append(make('p',text,'hqCommandNote'))}
 function drawChat(){
  note('Gerçek OpenBot görüşmesi. Burada yalnız bir taslak hazırlanır; mevcut görüşme ekranındaki izin kontrolü ve Gönder düğmesi geçerlidir.');
  const candidates=model.agents.filter(a=>a.canMessage);
  if(!candidates.length){note('Bağlı mesaj alıcısı doğrulanmadı. Mesaj gönderilmez.');return}
  if(!candidates.some(a=>a.id===selectedChat))selectedChat=candidates[0].id;
  const picker=make('select');picker.setAttribute('aria-label','Mesaj alıcısı');
  for(const a of candidates){const o=make('option',a.name+' · '+PHASE[a.phase]);o.value=a.id;picker.append(o)}
  picker.value=selectedChat;picker.onchange=()=>{selectedChat=picker.value};
  const input=make('textarea');input.placeholder='İstersen gönderilmemiş taslak yaz…';input.maxLength=600;input.value=draft;input.rows=3;input.setAttribute('aria-label','Mesaj taslağı');
  input.oninput=()=>{draft=input.value.slice(0,600)};
  const send=button('Görüşme aç',()=>{const pending=messageDraft(agentById(selectedChat),draft);if(pending)onMessage(pending.agentId,pending.draft)},false,'primary');
  const group=card('Ofis odası','Sistem olayları | ajan tarafından yazılmış sohbet değil.');const stream=make('div','','hqChatStream');for(const n of model.notifications.slice(0,8).reverse()){const bubble=make('div','','hqChatBubble');bubble.append(make('strong',n.title),make('small',n.notice+' | '+labelAt(n.at)));stream.append(bubble)}if(!model.notifications.length)stream.append(make('small','Henüz gerçek olay kaydı yok.'));group.append(stream);body.append(group,picker,input,send);
  const row=card('Ajanlar','Görüşme durumu yalnız sağlayıcı tarafından doğrulanır.');
  for(const a of candidates.slice(0,12)){const line=make('div','','hqCommandLine');line.append(make('span',a.name),make('small',PHASE[a.phase]),button('Sohbet',()=>{const p=messageDraft(agentById(a.id),'');if(p)onMessage(p.agentId,p.draft)}));row.append(line)}
  body.append(row);
  if(candidates.length>12)body.append(make('small','Diğer alıcılar yukarıdaki seçim listesinde.'));
 }
 function drawNotifications(){
  const top=make('div','','hqCommandLine');top.append(make('strong',unread()+' okunmamış'),button('Tümünü okudum',()=>{for(const n of model.notifications)seen.add(n.id);while(seen.size>500)seen.delete(seen.values().next().value);render(true)},!model.notifications.length));body.append(top);
  if(!model.notifications.length)note('Mevcut kuyruk ve gözlem kaydında bildirim yok; bilinmeyen sağlayıcı durumları güvenli sayılmaz.');
  for(const n of model.notifications){
   const box=card(n.title,n.notice+' · '+labelAt(n.at));box.dataset.severity=n.severity;box.dataset.unread=String(!seen.has(n.id));
   const row=make('div','','hqCommandLine');row.append(button(seen.has(n.id)?'Okundu':'Okundu işaretle',()=>{mark(n.id);render(true)},seen.has(n.id)));
   if(n.taskId)row.append(button('Görev',()=>{mark(n.id);onTask(n.taskId)}));else if(n.agentId)row.append(button('Ajan',()=>{if(canOpen(n.agentId)){mark(n.id);onAgent(n.agentId)}},!canOpen(n.agentId)));
   box.append(row);body.append(box)
  }
  body.append(button('Güvenlik uyarıları / olay geçmişi',()=>onOps('safety')));
 }
 function drawTasks(){
  const picker=make('select');picker.setAttribute('aria-label','Görev durumu');
  for(const [id,name] of [['open','Açık görevler'],['all','Tümü'],...Object.entries(STATUS)]){const o=make('option',name);o.value=id;picker.append(o)}
  picker.value=taskFilter;picker.onchange=()=>{taskFilter=picker.value;render(true)};body.append(picker);
  const rows=model.tasks.filter(t=>taskFilter==='all'||(taskFilter==='open'?t.status!=='done':t.status===taskFilter));
  if(!rows.length)note('Bu filtrede doğrulanmış HQ görev kaydı yok.');
  for(const t of rows){const box=card(t.title,[t.priority,t.statusLabel,t.role].filter(Boolean).join(' · '));box.dataset.status=t.status;
   box.append(make('small',t.dependenciesMet?'Önkoşullar tamam':'Önkoşul kabulü bekleniyor'),make('small',t.evidenceCount===null?'Kanıt sayısı bilinmiyor':t.evidenceCount+' kanıt'),taskButton(t));body.append(box);}
  note('Görev kartları mevcut görev yönetimini açar. Burada görev başlatılmaz veya onaylanmaz.');
 }
 function drawAgents(){
  const input=make('input');input.type='search';input.placeholder='Ajan veya rol ara';input.value=query;input.setAttribute('aria-label','Ajan ara');body.append(input);
  const list=make('div','','hqCommandAgentList');body.append(list);
  function rows(){list.replaceChildren();const q=query.trim().toLocaleLowerCase('tr-TR'),entries=model.agents.filter(a=>!q||(a.name+' '+a.role+' '+a.source).toLocaleLowerCase('tr-TR').includes(q));
   if(!entries.length)list.append(make('p','Bu filtrede doğrulanmış ajan kaydı yok.','hqCommandNote'));
   for(const a of entries){const box=card(a.name,a.role+' · '+(a.source==='dot'?'Dot':'OpenBot')+' · '+PHASE[a.phase]);box.dataset.phase=a.phase;if(!a.live)box.append(make('small','Eski veya doğrulanmamış kayıt'));
    const actions=make('div','','hqCommandLine');actions.append(agentButton(a));
    if(a.canMessage)actions.append(button('Sohbet',()=>{const p=messageDraft(agentById(a.id),'');if(p)onMessage(p.agentId,p.draft)}));
    if(a.relatedTask)actions.append(button('Görev',()=>onTask(a.relatedTask)));
    box.append(actions);list.append(box)
   }
  }
  input.oninput=()=>{query=input.value.slice(0,100);rows()};rows();
  note('Ekleme, silme, durdurma veya yeniden başlatma burada otomatik uygulanmaz.');
 }
 function drawMemory(){
  const m=model.memory;
  if(!m.available){note('Gerçek RAM ölçümü yok veya eski. Ajan başına bellek uydurulmaz.');return}
  const box=card('Bilgisayar RAM’i',labelAt(m.observedAt)+' · Yerel işletim sistemi ölçümü');
  box.append(make('div',displayBytes(m.usedBytes)+' / '+displayBytes(m.totalBytes),'hqMemoryValue'));
  if(m.usedPercent!==null){const bar=make('progress');bar.max=100;bar.value=m.usedPercent;bar.setAttribute('aria-label','RAM kullanımı yüzde '+m.usedPercent);box.append(bar,make('small','%'+m.usedPercent+' kullanım · '+displayBytes(m.freeBytes)+' boş'))}
  const proc=card('HQ sunucu belleği',displayBytes(m.processRssBytes)+' · Node.js RSS');
  body.append(box,proc);note('Sistem toplamı ve HQ sunucu sürecinin belleği ayrı ölçümlerdir. OpenBot/Dot başına tüketim bilinmiyor.');
 }
 function render(force=false){
  report();
  const signature=JSON.stringify([view,view==='chat'?[model.agents,model.notifications]:view==='notifications'?[model.notifications,unread()]:view==='tasks'?model.tasks:view==='agents'?model.agents:model.memory]);
  if(!force&&signature===key)return;key=signature;
  // Polling should not erase the textarea while typing or move focus on every agent update.
  const active=doc.activeElement;if(!force&&active&&body.contains(active)&&['INPUT','TEXTAREA','SELECT'].includes(active.tagName)){key='';return}
  body.replaceChildren();
  if(view==='chat')drawChat();else if(view==='notifications')drawNotifications();else if(view==='tasks')drawTasks();else if(view==='agents')drawAgents();else drawMemory();
 }
 const update=(portfolio,presence,activity=[],memory=portfolio?.memory,dotPresence=null)=>{model=buildCommandCenter(portfolio,presence,activity,memory,dotPresence);render();return model.counts};
 setTab('chat');
 return {update,setTab,getUnread:unread,model:()=>model};
}

