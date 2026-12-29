import {displayAgentName} from './agent-display-name.mjs';
import {AGENT_ID,readAgentMemo,saveAgentMemo} from './agent-identity.mjs';
const KEY=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/,TASK=/^[a-z0-9][a-z0-9_-]{0,99}$/;
const PHASE=Object.freeze({attempted:'Gönderim denemesi',accepted:'Teslim alındı',queued:'Sırada',starting:'Başlatılıyor',running:'Çalışıyor',unknown:'Teslim belirsiz',completed:'Tamamlandı',failed:'Başarısız',interrupted:'Durduruldu',cancelled:'İptal edildi'});
const TSTATUS=Object.freeze({queued:'Sırada',running:'Aktif',review:'İnceleme',blocked:'Engelli',awaiting_owner:'Sahip onayı',done:'Tamamlandı'});
const ASTATUS=Object.freeze({working:'Çalışıyor',waiting:'Bekliyor',idle:'Boşta',unknown:'Bilinmiyor'});
const text=(v,max=200)=>typeof v==='string'?v.replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,max):'';
const body=(v,max)=>typeof v==='string'?v.replace(/\u0000/g,'').slice(0,max):'';
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const knownPhase=p=>Object.hasOwn(PHASE,p);
const knownStatus=p=>Object.hasOwn(TSTATUS,p)?p:'unknown';
const labelStatus=p=>TSTATUS[p]??'Doğrulanmadı';
const fmtDate=iso=>iso?new Date(iso).toLocaleString('tr-TR'):'Doğrulanmadı';
/** Actual messages seen by the existing GUI request flow in this browser
 * session. No persistence, transmission, auto-injection or provider fetch. */
export function createWorkbenchSession(){
 const turns=new Map(),cap=100;
 const valid=(agentId,key)=>AGENT_ID.test(agentId??'')&&KEY.test(key??'');
 const put=(row)=>{const k=row.agentId+':'+row.key;if(turns.has(k))turns.delete(k);turns.set(k,row);while(turns.size>cap)turns.delete(turns.keys().next().value);};
 return {
  recordSent({agentId,key,text:message,phase}={}){if(!valid(agentId,key)||!knownPhase(phase)||typeof message!=='string'||!message.trim()||message.length>600)return false;
   const old=turns.get(agentId+':'+key);if(old?.text&&old.text!==message)return false;put({agentId,key,text:body(message,600),answer:old?.answer??'',phase:old?.phase==='completed'?'completed':phase,observedAt:old?.observedAt??new Date().toISOString()});return true;},
  recordResult({agentId,key,phase,answer}={}){if(!valid(agentId,key)||!knownPhase(phase))return false;
   const old=turns.get(agentId+':'+key);if(old?.phase==='completed'&&phase!=='completed')return false;
   const verifiedAnswer=phase==='completed'&&typeof answer==='string'&&answer.trim()?body(answer,8000):old?.answer??'';
   put({agentId,key,text:old?.text??'',answer:verifiedAnswer,phase,observedAt:old?.observedAt??new Date().toISOString()});return true;},
  list(agentId){if(!AGENT_ID.test(agentId??''))return [];return [...turns.values()].filter(x=>x.agentId===agentId).slice(-40).map(x=>({...x})).reverse();},
  size:()=>turns.size
 };
}
/** Exact assigned task only: no role/department guessing. Dependencies are
 * registered prerequisites, not fictional subtasks or a claimed execution log. */
export function deriveWorkbenchTask(agent,portfolio,events=[]){
 const related=agent?.profile?.relatedTask;if(!TASK.test(related??'')||!Array.isArray(portfolio?.tasks))return {status:'not-verified',task:null,prerequisites:[],events:[]};
 const matches=portfolio.tasks.filter(t=>t.id===related);if(matches.length!==1)return {status:'not-verified',task:null,prerequisites:[],events:[]};
 const map=new Map(portfolio.tasks.filter(t=>TASK.test(t.id??'')).map(t=>[t.id,t])),t=matches[0];
 const task={id:t.id,title:text(t.title)||t.id,status:knownStatus(t.status),reviewRequired:typeof t.reviewRequired==='boolean'?t.reviewRequired:null,evidenceCount:Number.isInteger(t.evidenceCount)&&t.evidenceCount>=0?t.evidenceCount:Array.isArray(t.evidence)?t.evidence.length:null};
 const ids=[...new Set((Array.isArray(t.depends)?t.depends:[]).filter(id=>TASK.test(id??'')&&id!==t.id))].slice(0,40);
 const prerequisites=ids.map(id=>{const d=map.get(id);return {id,title:d?text(d.title)||id:'Kayıtlı bağımlılık',status:d?knownStatus(d.status):'unknown'};});
 const observed=(Array.isArray(events)?events:[]).filter(e=>e?.kind==='task'&&e.id===t.id&&Object.hasOwn(TSTATUS,e.from)&&Object.hasOwn(TSTATUS,e.to)&&date(e.observedAt)).slice(0,20).map(e=>({at:date(e.observedAt),from:e.from,to:e.to}));
 return {status:'ready',task,prerequisites,events:observed};
}
export function normalizeWorkbenchReceipts(result,agentId){
 if(!result||result.source!=='hq-local-receipts'||!Array.isArray(result.receipts)||result.status!=='ready')return {status:'not-available',receipts:[],partial:false};
 const seen=new Set(),receipts=[];
 for(const r of result.receipts){if(r.agentId!==agentId||!KEY.test(r.key??'')||seen.has(r.key)||!knownPhase(r.phase)||!date(r.createdAt))continue;seen.add(r.key);receipts.push({key:r.key,phase:r.phase,createdAt:date(r.createdAt)});}
 return {status:'ready',receipts:receipts.slice(0,100),partial:result.partial===true};
}
// Opt-in per-device retention. Never reads other agents' records in the UI,
// never uploads or forwards local text. Old receipt-only rows stay receipt-only.
const HISTORY_FLAG='ajan-hq:workbench-history-enabled:v1',HISTORY_KEY='ajan-hq:workbench-history:v1';
export function createWorkbenchRetention(storage){
 const cleanRow=r=>AGENT_ID.test(r?.agentId??'')&&KEY.test(r?.key??'')&&r.phase==='completed'&&typeof r.text==='string'&&r.text.length<=600&&typeof r.answer==='string'&&r.answer.length>0&&date(r.observedAt)?{agentId:r.agentId,key:r.key,phase:'completed',text:body(r.text,600),answer:body(r.answer,2000),observedAt:date(r.observedAt)}:null;
 function raw(){try{const value=storage.getItem(HISTORY_KEY);if(typeof value!=='string'||value.length>180000)return [];const a=JSON.parse(value);if(!Array.isArray(a))return [];const map=new Map();for(const r of a.slice(0,50)){const v=cleanRow(r);if(v)map.set(v.agentId+':'+v.key,v);}return [...map.values()];}catch{return []}}
 function enabled(){try{return storage.getItem(HISTORY_FLAG)==='true'}catch{return false}}
 function setEnabled(value){try{storage.setItem(HISTORY_FLAG,value===true?'true':'false');return enabled()===Boolean(value);}catch{return false}}
 function saveVerified(row){if(!enabled())return false;const v=cleanRow({...row,answer:body(row?.answer,2000)});if(!v||!v.text.trim())return false;
  try{const all=raw().filter(r=>r.agentId!==v.agentId||r.key!==v.key);all.unshift(v);storage.setItem(HISTORY_KEY,JSON.stringify(all.slice(0,50)));return true;}catch{return false}}
 function clear(){try{if(typeof storage.removeItem==='function')storage.removeItem(HISTORY_KEY);else storage.setItem(HISTORY_KEY,'[]');return true;}catch{return false}}
 return {enabled,setEnabled,saveVerified,clear,list:agentId=>AGENT_ID.test(agentId??'')?raw().filter(r=>r.agentId===agentId):[]};
}
const make=(tag,content,cls)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e;};
function section(title,description){const s=make('section',undefined,'hqWorkbenchSection');s.append(make('h3',title),make('p',description,'hqWorkbenchMuted'));return s;}
function line(label,value){const g=make('div',undefined,'hqWorkbenchLine');g.append(make('span',label),make('strong',value));return g;}
function card(title,description){const g=make('article',undefined,'hqWorkbenchCard');g.append(make('strong',title),make('small',description));return g;}
function fallbackStorage(){try{return window.localStorage}catch{return {getItem(){throw Error('Local storage unavailable')},setItem(){throw Error('Local storage unavailable')}}}}
async function defaultLoad(id,signal){const r=await fetch('/api/agent-workbench?agent='+encodeURIComponent(id),{method:'GET',cache:'no-store',signal});if(!r.ok)throw Error('Receipt projection unavailable');return r.json();}
/** Explicitly shown from the agent tab; never polls or contacts the provider.
 * The main UI calls recordSent/result from its already authorized chat flow. */
export function createAgentWorkbench({container,storage=fallbackStorage(),onOpenTask=()=>{},onOpenCoordination=null,loadReceipts=defaultLoad}={}){
 if(!container)throw Error('Workbench container required');
 const session=createWorkbenchSession(),retention=createWorkbenchRetention(storage),retentionEligible=new Set(),drafts=new Map();let current=null,receiptData=null,controller=null,generation=0,visible=false,pending=false;
 container.classList?.add('hqAgentWorkbench');
 function render(){
  if(!visible||!current)return;const {agent,portfolio,events}=current;const active=document.activeElement,keepNote=active?.classList?.contains('hqWorkbenchNotes')&&container.contains(active),selection=keepNote?[active.selectionStart,active.selectionEnd]:null;container.replaceChildren();
  const header=make('header',undefined,'hqWorkbenchHeader');header.append(make('div',displayAgentName(agent),'hqWorkbenchName'),make('span',agent.profile?.role??'OpenBot ajanı','hqWorkbenchMuted'),make('span',ASTATUS[agent.phase]??'Durum doğrulanmadı','hqWorkbenchBadge'));container.append(header);
  const history=section('Konuşma geçmişi','Gerçek HQ teslim fişleri ve yalnızca bu tarayıcı oturumunda doğrulanan konuşmalar. Eski fişlerin mesaj/yanıt içeriği saklanmamıştır.');
  const refresh=make('button','Yerel kayıtları yenile','hqWorkbenchButton');refresh.disabled=pending;refresh.onclick=()=>void refreshReceipts();history.append(refresh);
  const retentionRow=make('div',undefined,'hqWorkbenchRetention'),toggle=make('input');toggle.type='checkbox';toggle.checked=retention.enabled();const toggleLabel=make('label',' Bu cihazda gelecekteki doğrulanmış konuşmaları kaydet');toggleLabel.prepend(toggle);const localState=make('small','Varsayılan: yalnızca oturum. En çok 50 doğrulanmış konuşma; 600/2000 karakter. Kapatmak eski yerel metni silmez.');toggle.onchange=()=>{const ok=retention.setEnabled(toggle.checked);if(!toggle.checked)retentionEligible.clear();if(!ok){toggle.checked=retention.enabled();localState.textContent='Yerel depolama kullanılamadı.';}};const clear=make('button','Kaydedilmiş yerel metni temizle','hqWorkbenchButton');clear.onclick=()=>{if(typeof window.confirm==='function'&&!window.confirm('Yalnızca bu cihazda kaydedilmiş konuşma metinleri silinsin mi? OpenBot kayıtları ve kişisel notlar değişmez.'))return;if(retention.clear()){retentionEligible.clear();render();}else localState.textContent='Yerel metin temizlenemedi.';};retentionRow.append(toggleLabel,clear,localState);history.append(retentionRow);const turns=session.list(agent.id),stored=retention.list(agent.id),translated=normalizeWorkbenchReceipts(receiptData,agent.id);
  const byKey=new Map(stored.map(t=>[t.key,{...t,retained:true}]));for(const t of turns)byKey.set(t.key,{...byKey.get(t.key),...t,retained:false});for(const r of translated.receipts){const old=byKey.get(r.key);byKey.set(r.key,{...r,...old,phase:old?.phase??r.phase,observedAt:old?.observedAt??r.createdAt});}
  const rows=[...byKey.values()].sort((a,b)=>String(b.createdAt??b.observedAt).localeCompare(String(a.createdAt??a.observedAt))).slice(0,60);
  if(!rows.length)history.append(make('small',pending?'Yerel fişler okunuyor…':translated.status==='ready'?'Bu ajan için yerel konuşma fişi yok.':'Yerel konuşma fişleri doğrulanamadı.'));
  for(const r of rows){const item=card(PHASE[r.phase]??'Bilinmiyor',fmtDate(r.createdAt??r.observedAt));if(r.text){item.append(make('span',r.retained?'Sen • yerel kayıt':'Sen • bu oturum','hqWorkbenchMuted'),make('p',r.text,'hqWorkbenchBody'));}
   if(r.answer)item.append(make('span',r.retained?'Doğrulanmış yanıt • yerel kayıt':'Doğrulanmış yanıt • bu oturum','hqWorkbenchMuted'),make('p',r.answer,'hqWorkbenchBody'));
   if(!r.text&&!r.answer)item.append(make('small','Yalnızca gerçek teslim fişi; mesaj/yanıt içeriği yerelde bulunmuyor.'));history.append(item);}
  if(translated.partial)history.append(make('small','Kayıtlar sınırlı; tüm geçmiş doğrulanmış sayılmaz.'));container.append(history);
  const task=section('Görev ve adımlar','Yalnızca bu ajanın açıkça kayıtlı HQ görevi ve bağımlılıkları gösterilir; sağlayıcı adımları tahmin edilmez.');
  const v=deriveWorkbenchTask(agent,portfolio,events);
  if(!v.task)task.append(make('small','Bu ajana eşleşen kayıtlı HQ görevi doğrulanmadı.'));
  else{task.append(line(v.task.title,labelStatus(v.task.status)),line('İnceleme gerekli',v.task.reviewRequired===null?'Doğrulanmadı':v.task.reviewRequired?'Evet':'Hayır'),line('Kayıtlı kanıt',v.task.evidenceCount===null?'Doğrulanmadı':String(v.task.evidenceCount)));
   const b=make('button','HQ görevini aç','hqWorkbenchButton');b.onclick=()=>onOpenTask(v.task.id);task.append(b);
   task.append(make('h4','Kayıtlı bağımlılıklar'));if(!v.prerequisites.length)task.append(make('small','Kayıtlı bağımlılık yok.'));for(const d of v.prerequisites)task.append(line(d.title,labelStatus(d.status)));
   task.append(make('h4','Bu oturumdaki doğrulanmış durum değişiklikleri'));if(!v.events.length)task.append(make('small','Bu oturumda gözlenen görev geçişi yok.'));for(const e of v.events)task.append(line(fmtDate(e.at),labelStatus(e.from)+' → '+labelStatus(e.to)));
  }container.append(task);
  const notes=section('Kişisel notlar','Yalnızca bu tarayıcıda, bu ajana ait yerel not. Açıkça kaydetmedikçe saklanmaz; OpenBot veya modele gönderilmez.');
  const input=make('textarea',undefined,'hqWorkbenchNotes');input.rows=5;input.maxLength=4000;input.setAttribute('aria-label','Ajan kişisel notu');input.value=drafts.has(agent.id)?drafts.get(agent.id):readAgentMemo(storage,agent.id);input.oninput=()=>drafts.set(agent.id,input.value);
  const save=make('button','Notu kaydet','hqWorkbenchButton'),status=make('small',undefined,'hqWorkbenchMuted');status.setAttribute('role','status');save.onclick=()=>{try{saveAgentMemo(storage,agent.id,input.value);drafts.delete(agent.id);status.textContent='Bu ajanın yerel notu kaydedildi.';}catch{status.textContent='Not kaydedilemedi. Tarayıcı depolama iznini kontrol et.';}};notes.append(input,save,status);container.append(notes);if(keepNote){input.focus();try{input.setSelectionRange(...selection)}catch{}}
  const sub=section('Alt ajanlar','Yalnızca doğrulanmış açık ebeveyn-çocuk ilişkileri burada listelenebilir.');sub.append(make('small','OpenBot için doğrulanmış alt ajan bağlantısı mevcut değil. Başka ajanlar rol, isim veya eşzamanlı çalışma temelinde alt ajan sayılmaz.'));if(typeof onOpenCoordination==='function'){const go=make('button','Elif koordinasyonunu aç','hqWorkbenchButton');go.onclick=()=>onOpenCoordination();sub.append(go,make('small','Global Dot durumları ayrı izlenir; bu ajanın alt ajan ilişkisi olarak gösterilmez.'));}container.append(sub);
 }
 async function refreshReceipts(){
  if(!visible||!current||!AGENT_ID.test(current.agent.id??''))return;
  controller?.abort();controller=new AbortController();const g=++generation,id=current.agent.id,signal=controller.signal;pending=true;render();
  try{const response=await loadReceipts(id,signal);if(visible&&g===generation&&current?.agent.id===id)receiptData=response;}catch{if(g===generation)receiptData=null;}
  finally{if(g===generation){pending=false;render();}}
 }
 return {
  show(agent,portfolio,events=[]){if(!AGENT_ID.test(agent?.id??'')){container.replaceChildren(make('small','Ajan kimliği doğrulanmadı.'));return false;}
   const changed=!visible||current?.agent.id!==agent.id;current={agent,portfolio,events};visible=true;if(changed){receiptData=null;void refreshReceipts();}else render();return true;},
  hide(){visible=false;generation++;controller?.abort();controller=null;pending=false;current=null;receiptData=null;container.replaceChildren();},
  recordSent(row){const ok=session.recordSent(row);if(ok&&retention.enabled()&&row.phase!=='attempted'&&row.phase!=='unknown'){retentionEligible.add(row.agentId+':'+row.key);while(retentionEligible.size>100)retentionEligible.delete(retentionEligible.values().next().value);}if(ok&&current?.agent.id===row.agentId)render();return ok;},
  recordResult(row){const ok=session.recordResult(row);if(ok&&row.phase==='completed'&&retentionEligible.has(row.agentId+':'+row.key)){const record=session.list(row.agentId).find(t=>t.key===row.key);if(record)retention.saveVerified(record);retentionEligible.delete(row.agentId+':'+row.key);}if(ok&&current?.agent.id===row.agentId)render();return ok;},
  session
 };
}


