// Read-only safety & replay projection. All inputs are the existing sanitized portfolio response.
// It neither inspects paths/logs nor authorizes, launches, stops, retries or mutates any work.
const taskIdOk=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,79}$/.test(x);
const idOk=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{2,90}$/.test(x);
const arr=x=>Array.isArray(x)?x:[];
const SOURCES=new Set(['codex-cli','claude-code','openbot','cursor','opencode','other-approved','manual-test']);
const PHASE=Object.freeze({join:'idle',think:'thinking',start:'working',tool:'working',wait:'waiting',finish:'done',failure:'error',leave:'offline',idle:'idle',usage:null,message:null,'test-start':null,'test-pass':null,'test-fail':null});
const QUEUE=Object.freeze({queued:'queued','run-start':'running',handoff:'review',blocked:'blocked',unblocked:'queued','qa-pass':'done','qa-fail':'blocked'});
const OBS=Object.freeze({'provider-running':'working','provider-waiting':'waiting','provider-completed':'done','provider-error':'error'});
const CATEGORY=new Set(['read','edit','test','shell','search','agent','api','other']);
const ERROR=new Set(['repeat','timeout','resource','auth','provider','failed','unknown']);
const order=(a,b)=>a.at-b.at||(a.sequence??0)-(b.sequence??0)||a.id.localeCompare(b.id);
const taskList=(v,ids)=>[...new Set(arr(v).filter(t=>ids.has(t)))].sort();
const group=(rows,key)=>{const m=new Map();for(const x of rows){const k=key(x),a=m.get(k)??[];a.push(x);m.set(k,a)}return [...m.values()]};
const stamp=(value,now)=>typeof value==='string'&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=now+60000?Date.parse(value):null;
const active=t=>t==='working'||t==='thinking';
const has=(x,k)=>Object.hasOwn(x,k);
const countOk=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
const fresh=(at,now)=>at!==null&&at<=now+60000&&now-at<=120000;

function normalizeProvider(raw,ids,now){
 if(!raw||!ids.has(raw.taskId)||!SOURCES.has(raw.source)||!idOk(raw.runId)||!idOk(raw.eventId)||!has(PHASE,raw.kind))return null;
 const at=stamp(raw.observedAt,now);if(at===null)return null;
 const source=raw.source,runId=raw.runId,taskId=raw.taskId,kind=raw.kind;
 return {id:'p:'+source+':'+runId+':'+raw.eventId,laneId:'run:'+source+':'+runId,taskId,source,runId,at,sequence:Number.isInteger(raw.sequence)&&raw.sequence>=0?raw.sequence:0,type:kind,phase:PHASE[kind],category:CATEGORY.has(raw.category)?raw.category:null,errorCode:ERROR.has(raw.errorCode)?raw.errorCode:null,fixture:source==='manual-test'};
}
function distinct(rows){
 const by=new Map(),bad=new Set();
 for(const e of rows){
  if(bad.has(e.id))continue;
  const prior=by.get(e.id);
  if(prior!==undefined&&JSON.stringify(prior)!==JSON.stringify(e)){bad.add(e.id);by.delete(e.id);continue}
  by.set(e.id,e);
 }
 return [...by.values()].sort(order);
}
function normalizeTimeline(raw,ids,now){
 if(!raw||!ids.has(raw.taskId))return null;
 const at=stamp(raw.when,now);if(at===null||typeof raw.kind!=='string')return null;
 if(has(QUEUE,raw.kind))return {id:'q:'+raw.taskId+':'+at+':'+raw.kind,laneId:'task:'+raw.taskId,taskId:raw.taskId,at,type:raw.kind,phase:QUEUE[raw.kind],fixture:false};
 if(has(OBS,raw.kind)&&SOURCES.has(raw.source))return {id:'o:'+raw.source+':'+raw.taskId+':'+at+':'+raw.kind,laneId:'observation:'+raw.source+':'+raw.taskId,taskId:raw.taskId,source:raw.source,at,type:raw.kind,phase:OBS[raw.kind],fixture:raw.source==='manual-test'};
 // Provider diagnostic summary has no run ID. Do not synthesize a run from it.
 return null;
}
function loopAlerts(events,now){
 const out=[];
 for(const es of group(events.filter(x=>!x.fixture),e=>e.source+'|'+e.runId+'|'+e.taskId)){
  let streak=[];
  for(const e of es){
   if((e.type==='failure'||e.type==='test-fail')&&e.errorCode&&e.errorCode!=='unknown'){
    const prev=streak.at(-1);
    const same=prev&&e.type===prev.type&&e.errorCode===prev.errorCode&&e.category===prev.category;
    streak=same?[...streak,e]:[e];
   }else if(!['tool','test-start','usage','message'].includes(e.type))streak=[];
  }
  const last=streak.at(-1);if(!last||now-last.at>1800000)continue;
  const inWindow=streak.filter(e=>now-e.at<=1800000);if(inWindow.length<3)continue;
  out.push({id:'loop:'+last.source+':'+last.runId,kind:'classified-error-loop',severity:'warning',title:'Üç veya daha fazla ardışık eş sınıflı hata',taskIds:[last.taskId],source:last.source,runIds:[last.runId],count:inWindow.length,errorCode:last.errorCode,category:last.category,at:last.at,fresh:fresh(last.at,now),fixture:false,advisory:true,notice:'Kaba hata sınıfı eşleşmesi; aynı komut veya dosya tekrarının kanıtı değildir.'});
 }
 return out;
}
function rawResourceAlerts(diagnostics,ids,providerActiveIds){
 const map=new Map();
 for(const [channel,set] of [['queue',diagnostics?.resources],['provider',diagnostics?.providerResources]]){
  for(const e of arr(set?.overlaps)){
   if(!taskIdOk(e?.resource))continue;
   const taskIds=taskList(e.taskIds,ids).filter(t=>channel!=='provider'||providerActiveIds.has(t));if(taskIds.length<2)continue;
   const key=e.resource+'|'+taskIds.join('|'),prior=map.get(key);
   if(prior){prior.channels.push(channel);continue}
   map.set(key,{id:'resource:'+key,kind:'declared-resource-overlap',severity:'warning',title:'Beyan edilmiş kaynak çakışması',taskIds,resource:e.resource,channels:[channel],advisory:true,fixture:false,notice:'Kuyrukta kayıtlı kaynak kimliği; gerçek dosya yolu ya da port sahibi bilinmiyor.'});
  }
 }
 const waits=new Map();
 for(const [channel,set] of [['queue',diagnostics?.resources],['provider',diagnostics?.providerResources]])for(const e of arr(set?.waiting)){
  if(!ids.has(e?.taskId)||!taskIdOk(e.resource))continue;const heldBy=taskList(e.heldBy,ids).filter(x=>x!==e.taskId&&(channel!=='provider'||providerActiveIds.has(x)));if(!heldBy.length)continue;
  const key=e.resource+'|'+e.taskId+'|'+heldBy.join('|'),prior=waits.get(key);if(prior){prior.channels.push(channel);continue}
  waits.set(key,{id:'waiting:'+key,kind:'declared-resource-wait',severity:'info',title:'Beyan edilmiş kaynak bekleniyor',taskIds:[e.taskId,...heldBy],resource:e.resource,channels:[channel],advisory:true,fixture:false,notice:'Kaynak kapısı beklemede; otomatik sahiplik değişikliği yok.'});
 }
 return [...map.values(),...waits.values()];
}
function validActiveRuns(runs,ids,now){
 const map=new Map(),conflicts=new Set();
 for(const r of arr(runs)){
  if(!r||!ids.has(r.taskId)||!idOk(r.runId)||!SOURCES.has(r.source)||r.source==='manual-test'||r.stale===true||!active(r.phase))continue;
  const at=stamp(r.phaseAt,now);if(!fresh(at,now))continue;
  const k=r.source+'|'+r.runId; if(conflicts.has(k))continue;const prior=map.get(k);if(prior&&prior.taskId!==r.taskId){map.delete(k);conflicts.add(k);continue}if(!prior||prior.at<at)map.set(k,{taskId:r.taskId,source:r.source,runId:r.runId,at});
 }
 return [...map.values()];
}
function simultaneousRuns(safe){
 return group(safe,r=>r.taskId).filter(x=>x.length>=2).map(x=>({id:'parallel:'+x[0].taskId,kind:'parallel-task-runs',severity:'warning',title:'Aynı görevde birden çok güncel koşu',taskIds:[x[0].taskId],runIds:x.map(r=>r.source+':'+r.runId).sort(),count:x.length,at:Math.max(...x.map(r=>r.at)),fresh:true,fixture:false,advisory:true,notice:'Eşzamanlı gözlemler; ortak dosyayı düzenlediğine dair kanıt değildir.'}));
}
function historicalWarnings(rows,ids,now){
 const safe=new Map();
 for(const x of arr(rows)){
  if(!x||!ids.has(x.taskId)||!countOk(x.count)||!['repeat-qa-failure','repeat-run-error'].includes(x.kind))continue;
  if(x.kind==='repeat-run-error'&&(!SOURCES.has(x.source)||x.source==='manual-test'||x.count<3))continue;
  if(x.kind==='repeat-qa-failure'&&x.count<2)continue;
  const at=stamp(x.lastAt,now);if(at===null)continue;
  const id='history:'+x.kind+':'+(x.kind==='repeat-run-error'?x.source:'queue')+':'+x.taskId;
  const a={id,kind:x.kind,severity:'warning',title:x.kind==='repeat-qa-failure'?'Tekrarlanan QA reddi':'Ardışık hatalı koşular',taskIds:[x.taskId],count:x.count,at,fresh:false,fixture:false,advisory:true,notice:'Doğrulanmış kayıt geçmişi; canlı süreç müdahalesi yok.'};
  if(x.kind==='repeat-run-error')a.source=x.source;
  if(!safe.has(id)||safe.get(id).at<at)safe.set(id,a);
 }
 return [...safe.values()];
}
function laneFor(events){
 const first=events[0],kind=first.runId?'provider':first.source?'observation':'task';
 const label=kind==='provider'?first.source+' · '+first.runId:kind==='observation'?first.source+' · '+first.taskId:first.taskId;
 return {id:first.laneId,label,kind,taskId:first.taskId,...(first.source?{source:first.source}:{}),...(first.runId?{runId:first.runId}:{}),fixture:first.fixture,events};
}

export function buildSafetyReplay(portfolio,{now=Date.now(),windowMs=86400000,limit=160}={}){
 now=Number.isFinite(now)?now:Date.now();
 windowMs=Number.isFinite(windowMs)?Math.max(60000,Math.min(86400000,Math.floor(windowMs))):86400000;
 limit=Number.isFinite(limit)?Math.max(1,Math.min(200,Math.floor(limit))):160;
 const ids=new Set(arr(portfolio?.tasks).map(x=>x?.id).filter(taskIdOk)), diagnostics=portfolio?.diagnostics??{},p=portfolio?.providerEvents??{};
 const provider=distinct(arr(p.status==='local-records'?p.recentEvents:[]).slice(0,200).map(x=>normalizeProvider(x,ids,now)).filter(Boolean));
 const projection=distinct(arr(diagnostics.timeline).slice(0,200).map(x=>normalizeTimeline(x,ids,now)).filter(Boolean));
 // Do not count the same provider status twice when a legacy observation and canonical event coincide.
 const measured=new Set(provider.filter(e=>e.phase!==null).map(e=>[e.source,e.taskId,e.at,e.phase].join('|')));
 const timeline=distinct([...provider,...projection.filter(e=>!e.source||!measured.has([e.source,e.taskId,e.at,e.phase].join('|')))]);
 const from=now-windowMs,windowed=timeline.filter(e=>e.at>=from&&e.at<=now);
 const events=windowed.slice(-limit);
 const lanes=group(events,e=>e.laneId).map(laneFor).sort((a,b)=>a.kind.localeCompare(b.kind)||a.label.localeCompare(b.label));
 const activeRuns=validActiveRuns(p.status==='local-records'?p.runs:[],ids,now),providerActiveIds=new Set(activeRuns.map(r=>r.taskId));
 const alerts=[...loopAlerts(provider,now),...simultaneousRuns(activeRuns),...rawResourceAlerts(diagnostics,ids,providerActiveIds),...historicalWarnings(diagnostics.warnings,ids,now)]
  .sort((a,b)=>(a.severity==='info')-(b.severity==='info')||Number(b.fresh===true)-Number(a.fresh===true)||(b.at??0)-(a.at??0)||a.id.localeCompare(b.id));
 return {alerts,lanes,events,start:events.length?events[0].at:null,end:events.length?events.at(-1).at:null,
  coverage:{available:events.length>0,requestedFrom:from,requestedTo:now,knownFrom:events.length?events[0].at:null,knownTo:events.length?events.at(-1).at:null,capped:windowed.length>limit||arr(p.recentEvents).length>=100||arr(diagnostics.timeline).length>=100,bounded:true,fixtureEvents:events.filter(e=>e.fixture).length,notice:'Yalnız mevcut sınırlı kayıt örnekleri; kesintisiz gün/oturum geçmişi veya canlı oynatma kanıtı değildir.'},
  counts:{alerts:alerts.length,warning:alerts.filter(a=>a.severity==='warning').length,waiting:alerts.filter(a=>a.kind==='declared-resource-wait').length,lanes:lanes.length,events:events.length}};
}
export function replayAt(model,cursor){
 const at=Number.isFinite(cursor)?cursor:typeof cursor==='string'&&Number.isFinite(Date.parse(cursor))?Date.parse(cursor):model?.end??null;
 if(at===null)return {at:null,lanes:[],visibleEvents:[]};
 const lanes=arr(model?.lanes).map(lane=>{
  const events=arr(lane.events).filter(e=>e.at<=at);
  const state=events.filter(e=>e.phase!==null).at(-1);
  return {id:lane.id,kind:lane.kind,label:lane.label,taskId:lane.taskId,...(lane.source?{source:lane.source}:{}),...(lane.runId?{runId:lane.runId}:{}),phase:state?.phase??'unknown',lastEvent:events.at(-1)??null,fixture:lane.fixture};
 });
 return {at,lanes,visibleEvents:arr(model?.events).filter(e=>e.at<=at)};
}
