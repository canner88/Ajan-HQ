// Original, dependency-free event adapter; design inspired by Agent Floor (MIT), OpenBot Agent Office (MIT).
// No provider files, environment secrets, prompts, answers, raw logs, commands or network access are consulted.
const SOURCES=['codex-cli','claude-code','openbot','cursor','manual-test','other-approved'];
const phases=['idle','thinking','working','waiting','done','error','offline'];
const canonical={join:'idle',think:'thinking',start:'working',tool:'working',wait:'waiting',finish:'done',failure:'error',leave:'offline',idle:'idle',usage:null,message:null,'test-start':null,'test-pass':null,'test-fail':null};
const NATIVE={
 'codex-cli':{'agent-turn-complete':'finish','approval-requested':'wait','SessionStart':'join','UserPromptSubmit':'think','PreToolUse':'tool','PostToolUse':'think','PostToolUseFailure':'failure','PermissionRequest':'wait','SubagentStart':'start','SubagentStop':'finish','Stop':'finish','SessionEnd':'leave'},
 'claude-code':{'SessionStart':'join','UserPromptSubmit':'think','PreToolUse':'tool','PostToolUse':'think','PostToolUseFailure':'failure','PermissionRequest':'wait','SubagentStart':'start','SubagentStop':'finish','Stop':'finish','SessionEnd':'leave'},
 openbot:{idle:'idle',thinking:'think',running:'start',waiting:'wait',completed:'finish',failed:'failure',offline:'leave'},
 cursor:{sessionStart:'join',beforeSubmitPrompt:'think',beforeShellExecution:'tool',afterShellExecution:'think',beforeMCPExecution:'tool',afterMCPExecution:'think',stop:'finish',sessionEnd:'leave'}
};
const toolTypes=['read','edit','test','shell','search','agent','api','other'];
const errorCodes=['repeat','timeout','resource','auth','provider','failed','unknown'];
const severities=['minor','moderate','major','critical'];
const ID=/^[a-zA-Z0-9_-]{2,80}$/;
const validId=x=>typeof x==='string'&&ID.test(x);
const own=(o,k)=>Object.hasOwn(o,k);
const fail=(bad,reason)=>{if(bad)throw Error(reason)};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const pick=(x,list,reason)=>{fail(!list.includes(x),reason);return x};
const measure=(x,max)=>{if(x===undefined||x===null)return null;fail(!Number.isSafeInteger(x)||x<0||x>max,'Invalid cumulative measurement');return x};
const key=e=>e.source+'|'+e.runId;
const eventKey=e=>key(e)+'|'+e.eventId;
const order=(a,b)=>a.observedAt.localeCompare(b.observedAt)||key(a).localeCompare(key(b))||a.sequence-b.sequence||a.eventId.localeCompare(b.eventId);
const usageKeys=['inputTokens','outputTokens','cachedInputTokens','reportedCostMicros'];
export const PROVIDER_EVENT_LIMIT=2000, PROVIDER_BATCH_LIMIT=200, PROVIDER_INPUT_LIMIT=256_000;
export function normalizeProviderEvent(raw,state,now=Date.now()){
 fail(!object(raw)||!Array.isArray(state?.tasks)||!validId(raw.eventId)||!validId(raw.runId)||!validId(raw.taskId)||!state.tasks.some(t=>t.id===raw.taskId),'Invalid event identity or task');
 const source=pick(raw.source,SOURCES,'Invalid provider source');
 const hasCanonical=typeof raw.kind==='string'&&own(canonical,raw.kind);
 const sourceMap=NATIVE[source]??{};
 const fromNative=typeof raw.providerEvent==='string'&&own(sourceMap,raw.providerEvent)?sourceMap[raw.providerEvent]:null;
 fail(!hasCanonical&&!fromNative,'Unknown event type');
 fail(hasCanonical&&raw.providerEvent!==undefined&&fromNative!==raw.kind,'Conflicting event type');
 const kind=hasCanonical?raw.kind:fromNative;
 fail(typeof raw.observedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(raw.observedAt),'Invalid timestamp');
 const at=Date.parse(raw.observedAt);fail(!Number.isFinite(at)||at>now+60_000,'Invalid timestamp');
 const normalized=new Date(at).toISOString();
 fail(normalized.slice(0,19)!==raw.observedAt.slice(0,19),'Invalid timestamp');
 const sequence=raw.sequence??0;fail(!Number.isSafeInteger(sequence)||sequence<0||sequence>1e9,'Invalid event sequence');
 let usage=null;
 if(raw.usage!==undefined&&raw.usage!==null){
  const u=raw.usage; fail(!object(u)||u.basis!=='provider-cumulative','Usage requires explicit provider-cumulative counters');
  const inputTokens=measure(u.inputTokens,1e10),outputTokens=measure(u.outputTokens,1e10),cachedInputTokens=measure(u.cachedInputTokens,1e10),reportedCostMicros=measure(u.reportedCostMicros,1e12);
  fail(inputTokens!==null&&cachedInputTokens!==null&&cachedInputTokens>inputTokens,'Cached tokens exceed measured input');
  let currency=null;
  if(reportedCostMicros!==null){fail(u.costBasis!=='provider-reported'||typeof u.currency!=='string'||!(/^[A-Z]{3}$/).test(u.currency),'Cost requires provider-reported currency');currency=u.currency;}
  fail([inputTokens,outputTokens,cachedInputTokens,reportedCostMicros].every(x=>x===null),'Empty usage is not measured');
  usage={basis:'provider-cumulative',inputTokens,outputTokens,cachedInputTokens,reportedCostMicros,currency,costBasis:currency===null?null:'provider-reported'};
 }
 fail(kind==='usage'&&usage===null,'Usage event lacks measured counters');
 let category=null,errorCode=null,severity=null,targetRunId=null,targetSource=null;
 if(kind==='tool'){category=pick(raw.category??'other',toolTypes,'Unknown tool category')}
 if(['test-start','test-pass','test-fail'].includes(kind))category='test';
 if(kind==='failure'||kind==='test-fail'){errorCode=pick(raw.errorCode??'unknown',errorCodes,'Unknown error category');severity=pick(raw.severity??'moderate',severities,'Unknown severity')}
 if(kind==='message'){fail(!validId(raw.targetRunId),'Invalid target run');targetRunId=raw.targetRunId;targetSource=pick(raw.targetSource??source,SOURCES,'Invalid target source');fail(source===targetSource&&targetRunId===raw.runId,'Self message is not collaboration')}
 const metadata={};
 // Optional, explicitly reported identifiers; never infer parent, model or scope
 // from prompts, raw provider logs, command lines or a planned task.
 if(raw.observedProject!=null){fail(!validId(raw.observedProject)||/^(sk-|ghp_|github_pat_|AKIA)/i.test(raw.observedProject),'Invalid observed project');metadata.observedProject=raw.observedProject}
 if(raw.agentId!=null){fail(typeof raw.agentId!=='string'||!(/^[a-f0-9]{24}$/).test(raw.agentId),'Invalid agent identity');metadata.agentId=raw.agentId}
 if(raw.model!=null){fail(typeof raw.model!=='string'||!(/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/).test(raw.model)||/^(sk-|ghp_|github_pat_|AKIA)/i.test(raw.model),'Invalid model label');metadata.model=raw.model}
 if(raw.parentRunId!=null){fail(!validId(raw.parentRunId),'Invalid parent run');const parentSource=pick(raw.parentSource??source,SOURCES,'Invalid parent source');fail(parentSource===source&&raw.parentRunId===raw.runId,'Run cannot parent itself');metadata.parentRunId=raw.parentRunId;metadata.parentSource=parentSource}
 else fail(raw.parentSource!=null,'Parent source requires parent run');
 return {eventId:raw.eventId,source,runId:raw.runId,taskId:raw.taskId,observedAt:normalized,sequence,kind,phase:canonical[kind],category,errorCode,severity,targetRunId,targetSource,usage,...metadata};
}
function checkHistory(events){
 const runs=new Map();
 for(const e of events){
  const k=key(e),prior=runs.get(k);
  if(prior)fail(prior.taskId!==e.taskId,'Run cannot move between tasks');
  const row=prior??{taskId:e.taskId,inputTokens:null,outputTokens:null,cachedInputTokens:null,reportedCostMicros:null,currency:null};
  if(e.usage){
   for(const field of usageKeys){
    const v=e.usage[field];if(v===null)continue;
    fail(row[field]!==null&&v<row[field],'Cumulative usage decreased; use a new run ID for a new run');
    row[field]=v;
   }
   if(e.usage.currency){fail(row.currency&&row.currency!==e.usage.currency,'Run currency cannot change');row.currency=e.usage.currency;}
   fail(row.inputTokens!==null&&row.cachedInputTokens!==null&&row.cachedInputTokens>row.inputTokens,'Cached tokens exceed measured input');
  }
  if(e.agentId){fail(row.agentId&&row.agentId!==e.agentId,'Run agent identity changed');row.agentId=e.agentId}
  if(e.parentRunId){const parent=e.parentSource+'|'+e.parentRunId;fail(row.parent&&row.parent!==parent,'Run parent changed');row.parent=parent}
  runs.set(k,row);
 }
 for(const k of runs.keys()){
  const seen=new Set([k]);let parent=runs.get(k)?.parent;
  while(parent&&runs.has(parent)){fail(seen.has(parent),'Run parent cycle');seen.add(parent);parent=runs.get(parent)?.parent}
 }
 for(const e of events)if(e.kind==='message'){
  const dest=runs.get(e.targetSource+'|'+e.targetRunId);
  fail(!dest,'Message target is not a known permitted run');
 }
}
export function validateProviderEventFile(raw,state,now=Date.now()){
 fail(!object(raw)||raw.version!==1||!Array.isArray(raw.events)||raw.events.length>PROVIDER_EVENT_LIMIT,'Invalid provider event file');
 const events=raw.events.map(e=>normalizeProviderEvent(e,state,now)).sort(order), ids=new Set();
 for(const e of events){const k=eventKey(e);fail(ids.has(k),'Duplicate event ID');ids.add(k)}
 checkHistory(events);return events;
}
export function importProviderEvents(file,batch,state,now=Date.now()){
 const existing=validateProviderEventFile(file,state,now), input=Array.isArray(batch)?batch:[batch];
 fail(input.length===0||input.length>PROVIDER_BATCH_LIMIT,'Import expects 1–200 events');
 const lookup=new Map(existing.map(e=>[eventKey(e),e]));let added=0,duplicates=0;
 for(const raw of input){
  const e=normalizeProviderEvent(raw,state,now),k=eventKey(e);
  if(lookup.has(k)){fail(JSON.stringify(lookup.get(k))!==JSON.stringify(e),'Conflicting duplicate event');duplicates++;continue;}
  lookup.set(k,e);added++;
 }
 fail(lookup.size>PROVIDER_EVENT_LIMIT,'Event storage limit reached; archive explicitly');
 const events=validateProviderEventFile({version:1,events:[...lookup.values()]},state,now);
 return {file:{version:1,events},added,duplicates};
}
function runsOf(events,now){
 const runs=new Map();
 for(const e of [...events].sort(order)){
  const k=key(e),r=runs.get(k)??{source:e.source,runId:e.runId,taskId:e.taskId,phase:null,phaseAt:null,observedAt:e.observedAt,kind:e.kind,count:0,category:null,errorCode:null,severity:null,inputTokens:null,outputTokens:null,cachedInputTokens:null,reportedCostMicros:null,currency:null};
  r.count++;r.observedAt=e.observedAt;r.kind=e.kind;
  if(e.kind!=='usage'&&e.kind!=='message'){r.lastAction=e.kind;r.lastActionAt=e.observedAt;r.lastTool=e.category??null}
  if(e.model)r.model=e.model;
  if(e.agentId)r.agentId=e.agentId;
  if(e.parentRunId){r.parentRunId=e.parentRunId;r.parentSource=e.parentSource}
  if(e.observedProject){r.observedProject=e.observedProject;r.scopeAt=e.observedAt}
  if(e.phase!==null){r.phase=e.phase;r.phaseAt=e.observedAt;r.category=e.category;r.errorCode=e.errorCode;r.severity=e.severity}
  if(e.usage){for(const field of usageKeys){if(e.usage[field]!==null)r[field]=e.usage[field]}if(e.usage.currency)r.currency=e.usage.currency}
  runs.set(k,r);
 }
 return [...runs.values()].map(r=>({...r,stale:r.phaseAt===null||now-Date.parse(r.phaseAt)>120000})).sort((a,b)=>b.observedAt.localeCompare(a.observedAt)||key(a).localeCompare(key(b)));
}
export function providerEventView(events,now=Date.now()){
 const runs=runsOf(events,now),statusCounts=Object.fromEntries(phases.map(p=>[p,0]));
 for(const r of runs)if(!r.stale&&r.phase!==null)statusCounts[r.phase]++;
 const sum=k=>{const a=runs.filter(x=>x[k]!==null);return a.length?a.reduce((n,x)=>n+x[k],0):null};
 const reportedCosts={};for(const r of runs)if(r.reportedCostMicros!==null)reportedCosts[r.currency]=(reportedCosts[r.currency]??0)+r.reportedCostMicros;
 return {status:events.length?'local-records':'not-connected',available:events.length>0,observedRuns:runs.length,freshRuns:runs.filter(r=>!r.stale).length,statusCounts,runs:runs.slice(0,100),recentEvents:[...events].sort(order).reverse().slice(0,100),usage:{inputTokens:sum('inputTokens'),outputTokens:sum('outputTokens'),cachedInputTokens:sum('cachedInputTokens'),reportedCosts,measurementNotice:'Yalnız açıkça sağlanan, koşu başına son kümülatif sayaçlar; eksik ölçümler bilinmiyor.'},notice:'Yerel izinli olay kayıtları; otomatik sağlayıcı bağlantısı veya görev yürütme yok. Eski kayıtlar canlı sayılmaz.'};
}
// Optional v7 compatibility projection. Only statuses v7 can express are exported; this does not update tasks.
// Call separately from v7 storage totals, or deduplicate source/run across both stores.
export function providerObservationRecords(events,now=Date.now()){
 const map={thinking:'running',working:'running',waiting:'waiting',done:'completed',error:'error'};
 return runsOf(events,now).filter(r=>map[r.phase]&&r.source!=='cursor').map(r=>({runId:r.runId,taskId:r.taskId,source:r.source,status:map[r.phase],observedAt:r.phaseAt,inputTokens:r.inputTokens,outputTokens:r.outputTokens,cachedInputTokens:r.cachedInputTokens,reportedCostMicros:r.reportedCostMicros,currency:r.currency,costBasis:r.currency===null?null:'provider-reported'}));
}
