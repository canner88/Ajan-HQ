// Original local-only diagnostics. Inspired by the MIT My Office project's loop,
// overlap, OTel and timeline modules; no upstream process control or log reading.
// The input boundaries are validated queue/observation data and explicit approved events.
// Never read raw prompts, paths, secrets, command output, or provider session files.
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
const TASK_ID=/^[a-z][a-z0-9-]{1,79}$/;
const RESOURCE_ID=/^[a-z][a-z0-9-]{1,79}$/;
const RUN_ID=/^[a-zA-Z0-9_-]{2,90}$/;
const SOURCES=new Set(['codex-cli','claude-code','openbot','manual-test','other-approved','cursor','opencode']);
const EVENT_PHASE={idle:'waiting',thinking:'running',working:'running',waiting:'waiting',done:'completed',error:'error',offline:'waiting'};
const EVENT_SOURCES=new Set(['codex-cli','claude-code','openbot','manual-test','other-approved','cursor','opencode']);
const EVENT_KINDS=new Set(['join','think','start','tool','wait','finish','failure','leave','idle','usage','message','test-start','test-pass','test-fail']);
const EVENT_CATEGORIES=new Set(['read','edit','test','shell','search','agent','api','other']);
const ERROR_CODES=new Set(['repeat','timeout','resource','auth','provider','failed','unknown']);
const STATUS=new Set(['running','waiting','completed','error']);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10;
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const latest=(a,b)=>!a||a.observedAt<=b.observedAt;
const sum=(rows,k)=>{const values=rows.map(e=>e[k]).filter(count);return values.length?values.reduce((n,v)=>n+v,0):null};
const group=(rows,key)=>{const m=new Map();for(const row of rows){const k=key(row);const list=m.get(k)??[];list.push(row);m.set(k,list)}return m};
const currencyFormat=/^[A-Z]{3}$/;
function validCore(o,ids,now){return o&&ids.has(o.taskId)&&RUN_ID.test(o.runId)&&SOURCES.has(o.source)&&STATUS.has(o.status)&&date(o.observedAt)&&Date.parse(o.observedAt)<=now+60_000}
function latestRuns(rows){
 const latestRows=new Map();for(const r of rows){const k=r.source+'|'+r.runId, old=latestRows.get(k);if(!old||latest(old,r))latestRows.set(k,r)}
 return [...latestRows.values()]
}
function usage(rows,now){
 const runs=latestRuns(rows),measured=runs.filter(r=>count(r.inputTokens)||count(r.outputTokens)),costs={};
 for(const o of runs){if(Number.isSafeInteger(o.reportedCostMicros)&&o.reportedCostMicros>=0&&o.reportedCostMicros<=1e12&&currencyFormat.test(o.currency??'')&&o.costBasis==='provider-reported')costs[o.currency]=(costs[o.currency]??0)+o.reportedCostMicros}
 // Cache rate compares only runs with both measured fields; never divides a mixed denominator.
 const cacheRuns=runs.filter(r=>count(r.inputTokens)&&count(r.cachedInputTokens)&&r.cachedInputTokens<=r.inputTokens);
 const denom=sum(cacheRuns,'inputTokens'),num=sum(cacheRuns,'cachedInputTokens');
 const complete=runs.filter(r=>r.status==='completed');
 const knownComplete=complete.filter(r=>count(r.inputTokens)&&count(r.outputTokens));
 return {runCount:runs.length,measuredRuns:measured.length,sourceCount:new Set(runs.map(r=>r.source)).size,
   freshActiveRuns:runs.filter(r=>r.status==='running'&&now-Date.parse(r.observedAt)<=120000).length,completedRuns:complete.length,
   inputTokens:sum(runs,'inputTokens'),outputTokens:sum(runs,'outputTokens'),cacheComparableRuns:cacheRuns.length,
   cacheRate:denom>0?Math.round(num/denom*1000)/10:null,reportedCosts:costs,
   outputPerCompletedRun:knownComplete.length?Math.round(sum(knownComplete,'outputTokens')/knownComplete.length):null,completeComparableRuns:knownComplete.length}
}
// Only fixed archive evidence records. Never build a filename from a user/event field.
export const ARCHIVE_TESTS=Object.freeze([
 ['v2','Birim / HTTP','evidence/v2/unit-tests.txt'],
 ['v3','Birim / HTTP','evidence/loop3-unit.txt'],
 ['v4','Birim / HTTP','evidence/v4-unit.txt'],
 ['v6','Birim / HTTP','evidence/v6-unit.txt'],
 ['v7','Birim / HTTP','evidence/v7-unit.txt'],
 ['v7','İnsan rig geometri','evidence/v7-rig.txt'],
 ['v8','Birim / HTTP','evidence/v8-unit.txt'],
 ['v10','Birim / HTTP / rig','evidence/hq-final-quality-tests.txt']
].map(Object.freeze));
export function parseNodeTestSummary(text){
 if(typeof text!=='string'||text.length>65536)return null;
 const fields={};for(const l of text.split(/\r?\n/)){const m=/^(?:ℹ|#)\s+(tests|pass|fail|cancelled|skipped|todo)\s+(\d+)\s*$/.exec(l);if(m){if(Object.hasOwn(fields,m[1]))return null;fields[m[1]]=Number(m[2])}}
 if(!['tests','pass','fail','cancelled','skipped','todo'].every(k=>count(fields[k])))return null;
 if(fields.tests<1||fields.pass+fields.fail+fields.cancelled+fields.skipped+fields.todo!==fields.tests)return null;
 return {total:fields.tests,passed:fields.pass,failed:fields.fail,cancelled:fields.cancelled,skipped:fields.skipped,todo:fields.todo,
  verdict:fields.fail||fields.cancelled?'failed':fields.pass===fields.tests?'passed':'partial'};
}
export async function loadArchivedTestReports(rootDir,registry){
 const proofs=registry?.proofs??[],result=[];
 for(const [version,suite,file] of ARCHIVE_TESTS){
  const url='/studio-proof/'+file,p=proofs.find(e=>e.url===url&&e.type==='text'&&e.version===version);
  if(!p)continue;let parsed=null;
  try{const loc=join(rootDir,file),info=await stat(loc);if(info.isFile()&&info.size<=65536)parsed=parseNodeTestSummary(await readFile(loc,'utf8'))}catch{}
  result.push({version,suite,url,proofId:p.id,archived:true,...(parsed??{verdict:'unknown'})});
 }
 return result;
}
function queueConflicts(tasks){
 const held=new Map();
 for(const t of tasks.filter(t=>['running','review'].includes(t.status)))for(const scope of new Set(t.resources??[])){if(!RESOURCE_ID.test(scope))continue;const owners=held.get(scope)??[];owners.push(t.id);held.set(scope,owners)}
 return {held:[...held].map(([resource,taskIds])=>({resource,taskIds})),overlaps:[...held].filter(([,ids])=>ids.length>1).map(([resource,taskIds])=>({resource,taskIds})),waiting:tasks.filter(t=>t.status==='queued').flatMap(t=>[...new Set(t.resources??[])].filter(x=>held.has(x)).map(resource=>({resource,taskId:t.id,heldBy:held.get(resource)})))};
}
function qaAudit(state,ids){
 const codes={'claim':'run-start','handoff':'handoff','blocked':'blocked','unblock':'unblocked','review-pass':'qa-pass','review-fail':'qa-fail','added':'queued'};
 const timeline=state.audit.filter(a=>ids.has(a.taskId)&&Object.hasOwn(codes,a.event)&&date(a.when)).slice(-160).map(a=>({taskId:a.taskId,when:new Date(a.when).toISOString(),kind:codes[a.event]}));
 const failed=new Map();
 for(const a of state.audit){if(!ids.has(a.taskId))continue;if(a.event==='review-pass')failed.delete(a.taskId);if(a.event==='review-fail'){const old=failed.get(a.taskId)??{taskId:a.taskId,count:0,lastAt:null};old.count++;if(date(a.when))old.lastAt=new Date(a.when).toISOString();failed.set(a.taskId,old)}}
 const repeated=[...failed.values()].filter(x=>x.count>=2).map(x=>({...x,kind:'repeat-qa-failure'}));
 return {timeline,repeated}
}
function failureRuns(rows){
 const list=latestRuns(rows).filter(x=>x.status==='error'||x.status==='completed');
 const findings=[];
 for(const groupRows of group(list,r=>r.source+'|'+r.taskId).values()){
  const ordered=groupRows.sort((a,b)=>b.observedAt.localeCompare(a.observedAt));
  const failed=[];for(const r of ordered){if(r.status!=='error')break;failed.push(r)}
  if(failed.length>=3)findings.push({kind:'repeat-run-error',source:ordered[0].source,taskId:ordered[0].taskId,count:failed.length,lastAt:ordered[0].observedAt});
 }
 return findings;
}
// The provider event bridge has its own ledger. Do not add its usage to the
// legacy observation ledger: the same underlying provider run might be in both.
function providerDiagnostics(events,ids,tasks,now){
 const seen=new Set(),clean=[];
 for(const e of events){
  if(!e||!ids.has(e.taskId)||!RUN_ID.test(e.runId)||!EVENT_SOURCES.has(e.source)||!RUN_ID.test(e.eventId)||!date(e.observedAt)||Date.parse(e.observedAt)>now+60_000||!EVENT_KINDS.has(e.kind)||seen.has(e.source+'|'+e.runId+'|'+e.eventId))continue;
  seen.add(e.source+'|'+e.runId+'|'+e.eventId);clean.push(e)
 }
 const runs=[];
 for(const es of group(clean,e=>e.source+'|'+e.runId).values()){
  es.sort((a,b)=>a.observedAt.localeCompare(b.observedAt)||(a.sequence??0)-(b.sequence??0));
  const last=es.at(-1),ph=es.filter(e=>Object.hasOwn(EVENT_PHASE,e.phase)).at(-1),m={};
  for(const e of es){if(e.usage?.basis!=='provider-cumulative')continue;for(const k of ['inputTokens','outputTokens','cachedInputTokens','reportedCostMicros','currency','costBasis']){if(e.usage[k]!=null)m[k]=e.usage[k]}}
  // Latest non-null cumulative metric record, not sum of samples.
  runs.push({taskId:last.taskId,source:last.source,runId:last.runId,observedAt:ph?.observedAt??last.observedAt,status:EVENT_PHASE[ph?.phase]??'waiting',inputTokens:m.inputTokens,outputTokens:m.outputTokens,cachedInputTokens:m.cachedInputTokens,reportedCostMicros:m.reportedCostMicros,currency:m.currency,costBasis:m.costBasis});
 }
 const warnings=[];
 for(const es of group(clean,e=>e.source+'|'+e.runId).values()){
   const sorted=es.slice().sort((a,b)=>b.observedAt.localeCompare(a.observedAt)||(b.sequence??0)-(a.sequence??0));
   const errors=sorted.filter(e=>['failure','test-fail'].includes(e.kind)&&ERROR_CODES.has(e.errorCode)&&now-Date.parse(e.observedAt)<=1800000);
   if(!errors.length)continue;const final=sorted.find(e=>e.kind==='finish'||e.kind==='leave');
   const current=errors.filter(e=>!final||e.observedAt>final.observedAt);
   for(const matching of group(current,e=>e.errorCode+'|'+(EVENT_CATEGORIES.has(e.category)?e.category:'other')).values()){
     if(matching.length>=3)warnings.push({kind:'repeat-provider-error',source:matching[0].source,taskId:matching[0].taskId,count:matching.length,lastAt:matching[0].observedAt,code:matching[0].errorCode})
   }
 }
 const activeTaskIds=new Set(runs.filter(e=>e.status==='running'&&now-Date.parse(e.observedAt)<=120000).map(e=>e.taskId));
 const activeScopes=queueConflicts(tasks.filter(t=>activeTaskIds.has(t.id)).map(t=>({...t,status:'running'})));
 const providerTests=clean.filter(e=>e.category==='test'&&['test-pass','test-fail'].includes(e.kind)).slice().sort((a,b)=>b.observedAt.localeCompare(a.observedAt)).slice(0,30).map(e=>({source:e.source,taskId:e.taskId,suite:'Test olay bildirimi',when:e.observedAt,verdict:e.kind==='test-fail'?'failed':'passed',total:null,passed:null,failed:null}));
 const timeline=clean.slice().sort((a,b)=>b.observedAt.localeCompare(a.observedAt)).slice(0,80).map(e=>({taskId:e.taskId,source:e.source,when:e.observedAt,kind:e.kind==='test-pass'?'provider-test-pass':e.kind==='test-fail'?'provider-test-fail':'event-'+e.kind}));
 return {providerUsage:usage(runs,now),providerUsageBySource:[...group(runs,r=>r.source)].map(([source,rows])=>({source,...usage(rows,now)})),providerResources:activeScopes,warnings,providerTests,timeline}
}
export function buildDiagnostics({state,observations=[],archivedTests=[],events=[],now=Date.now()}={}){
 const tasks=(state?.tasks??[]).filter(t=>TASK_ID.test(t.id)),ids=new Set(tasks.map(t=>t.id)),clean=observations.filter(o=>validCore(o,ids,now));
 const safeRows=clean.map(o=>({taskId:o.taskId,runId:o.runId,source:o.source,status:o.status,observedAt:o.observedAt,inputTokens:o.inputTokens,outputTokens:o.outputTokens,cachedInputTokens:o.cachedInputTokens,reportedCostMicros:o.reportedCostMicros,currency:o.currency,costBasis:o.costBasis}));
 const {timeline,repeated}=qaAudit({audit:state?.audit??[]},ids);
 const usageBySource=[...group(safeRows,r=>r.source)].map(([source,rows])=>({source,...usage(rows,now)}));
 const resource=queueConflicts(tasks);
 const provider=providerDiagnostics(events,ids,tasks,now);
 const providerTimeline=safeRows.slice().sort((a,b)=>a.observedAt.localeCompare(b.observedAt)).slice(-80).map(o=>({taskId:o.taskId,when:o.observedAt,kind:'provider-'+o.status,source:o.source}));
 return {schema:1,scope:'Yalnız kayıtlı yerel gözlem ve doğrulanmış görev kuyruğu; izleme amaçlıdır.',
  observationUsage:usage(safeRows,now),usageBySource,resources:resource,
  providerUsage:provider.providerUsage,providerUsageBySource:provider.providerUsageBySource,providerResources:provider.providerResources,
  warnings:[...repeated,...failureRuns(safeRows),...provider.warnings],tests:{archived:archivedTests,provider:provider.providerTests},
  timeline:[...timeline,...providerTimeline,...provider.timeline].sort((a,b)=>b.when.localeCompare(a.when)).slice(0,100)};
}
