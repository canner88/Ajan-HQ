// Evidence-based company metrics. Only local, validated provider projection
// and the real HQ queue/presence are consulted; no raw logs, provider calls,
// inferred ownership, estimated tokens/cost, or cross-ledger double counting.
import {displayAgentName} from './agent-display-name.mjs';
import {organizationAssignment as defaultOrganization} from './office-organization.mjs';
const HQ='agent-office',AID=/^[a-f0-9]{24}$/,TID=/^[a-z][a-z0-9-]{1,79}$/,RID=/^[A-Za-z0-9_-]{2,90}$/;
const SOURCES=new Set(['codex-cli','claude-code','openbot','cursor','manual-test','other-approved','opencode']);
const PHASES=new Set(['idle','thinking','working','waiting','done','error','offline']),ACTIVE=new Set(['thinking','working','waiting']);
const TASK_STATES=['running','queued','review','blocked','awaiting_owner','done'];
const arr=v=>Array.isArray(v)?v:[];
const time=v=>typeof v==='string'?Date.parse(v):NaN;
const count=(v,max=1e10)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const sum=(rows,k)=>{const known=rows.map(r=>r[k]).filter(v=>count(v,k==='reportedCostMicros'?1e12:1e10));return known.length?known.reduce((a,b)=>a+b,0):null;};
const currency=v=>typeof v==='string'&&/^[A-Z]{3}$/.test(v);
/** API already projects one row per (source,runId), but validate and
 * deduplicate defensively. Reject conflicting identity/task attribution. */
export function providerRunEvidence(portfolio,{now=Date.now()}={}){
 const p=portfolio?.providerEvents,available=p?.status==='local-records'&&p.available===true&&Array.isArray(p.runs);
 const all=available?p.runs.slice(0,100):[],runs=new Map(),conflicts=new Set(),conflictedAgentIds=new Set();let rejected=0;
 for(const raw of all){
  if(!raw||!SOURCES.has(raw.source)||!RID.test(raw.runId??'')||!TID.test(raw.taskId??'')||!Number.isFinite(time(raw.observedAt))||time(raw.observedAt)>now+60000||(raw.agentId!=null&&!AID.test(raw.agentId))||(raw.phase!=null&&!PHASES.has(raw.phase))){rejected++;continue;}
  const k=raw.source+'|'+raw.runId;if(conflicts.has(k)){if(AID.test(raw.agentId??''))conflictedAgentIds.add(raw.agentId);continue;}
  const prior=runs.get(k);
  if(prior&&(prior.taskId!==raw.taskId||(prior.agentId&&raw.agentId&&prior.agentId!==raw.agentId))){conflicts.add(k);runs.delete(k);if(prior.agentId)conflictedAgentIds.add(prior.agentId);if(raw.agentId)conflictedAgentIds.add(raw.agentId);rejected++;continue;}
  const phaseAt=time(raw.phaseAt),fresh=raw.stale===false&&Number.isFinite(phaseAt)&&phaseAt<=now+1000&&now-phaseAt<=120000;
  const row={source:raw.source,runId:raw.runId,taskId:raw.taskId,agentId:raw.agentId??prior?.agentId??null,phase:raw.phase??null,fresh,observedAt:raw.observedAt,
   inputTokens:count(raw.inputTokens)?raw.inputTokens:null,outputTokens:count(raw.outputTokens)?raw.outputTokens:null,cachedInputTokens:count(raw.cachedInputTokens)?raw.cachedInputTokens:null,
   reportedCostMicros:count(raw.reportedCostMicros,1e12)&&currency(raw.currency)?raw.reportedCostMicros:null,currency:currency(raw.currency)?raw.currency:null};
  if(row.inputTokens!==null&&row.cachedInputTokens!==null&&row.cachedInputTokens>row.inputTokens)row.cachedInputTokens=null;
  // Newest row is the cumulative counter snapshot; never add duplicates.
  if(!prior||time(row.observedAt)>=time(prior.observedAt))runs.set(k,row);
 }
 const reportedRunCount=available&&count(p.observedRuns)?p.observedRuns:null,returned=all.length;
 return {available,rows:[...runs.values()],rejected,conflictedAgentIds,reportedRunCount,returned,truncated:available&&(p.runs.length>100||reportedRunCount!==null&&reportedRunCount>returned)};
}
/** Live routing guard: include explicitly attributed fresh runs from ANY
 * project (not just HQ) to avoid contradicting real active work elsewhere.
 * Lack of an attributed run is unknown, not proof of zero workload. */
export function activeProviderWorkload(evidence,agentId){
 if(!AID.test(agentId??'')||!evidence?.available)return {known:false,activeAttributedRuns:null,freshAttributedRuns:null,conflict:false};
 const fresh=evidence.rows.filter(r=>r.source!=='manual-test'&&r.agentId===agentId&&r.fresh),conflict=evidence.conflictedAgentIds?.has(agentId)===true;
 return {known:fresh.length>0,activeAttributedRuns:fresh.length?fresh.filter(r=>ACTIVE.has(r.phase)).length:null,freshAttributedRuns:fresh.length||null,conflict};
}
function runMetrics(rows){
 const n=rows.length,latest=rows.filter(r=>r.fresh),completed=rows.filter(r=>r.phase==='done').length,failed=rows.filter(r=>r.phase==='error').length,terminal=completed+failed;
 const costs={};let costMeasured=0;for(const r of rows){if(r.reportedCostMicros===null)continue;costMeasured++;costs[r.currency]=(costs[r.currency]??0)+r.reportedCostMicros;}
 const measured={inputTokens:rows.filter(r=>r.inputTokens!==null).length,outputTokens:rows.filter(r=>r.outputTokens!==null).length,cachedInputTokens:rows.filter(r=>r.cachedInputTokens!==null).length,reportedCosts:costMeasured};
 const complete=Object.fromEntries(Object.entries(measured).map(([k,v])=>[k,n>0&&v===n]));
 return {observedRuns:n||null,freshRuns:n?latest.length:null,activeRuns:latest.length?latest.filter(r=>ACTIVE.has(r.phase)).length:null,completedRuns:n?completed:null,failedRuns:n?failed:null,
  terminalRuns:n?terminal:null,observedCompletionRate:terminal?completed/terminal:null,inputTokens:sum(rows,'inputTokens'),outputTokens:sum(rows,'outputTokens'),cachedInputTokens:sum(rows,'cachedInputTokens'),
  reportedCosts:costMeasured?costs:null,measurementCoverage:{observedRuns:n||null,measuredRuns:Object.fromEntries(Object.entries(measured).map(([k,v])=>[k,n?v:null])),complete}};
}
function actualRoster(presence,now){
 const at=time(presence?.observedAt),live=presence?.source==='openbot-local-db'&&presence.status==='connected'&&Array.isArray(presence.agents)&&Number.isFinite(at)&&now-at<=30000&&at<=now+1000,seen=new Set(),duplicates=new Set(),agents=[];for(const a of arr(presence?.agents).slice(0,200))if(AID.test(a?.id??'')){if(seen.has(a.id))duplicates.add(a.id);seen.add(a.id);}seen.clear();
 for(const a of arr(presence?.agents).slice(0,200)){if(!AID.test(a?.id??'')||seen.has(a.id)||duplicates.has(a.id)||a.profile?.id!==a.id||a.source&&a.source!=='openbot-local-db')continue;seen.add(a.id);agents.push(a);}
 return {live,agents,duplicateRosterIds:duplicates.size};
}
function phaseCounts(members,live){return {profiles:members.length,working:live?members.filter(m=>m.phase==='working').length:null,waiting:live?members.filter(m=>m.phase==='waiting').length:null,idle:live?members.filter(m=>m.phase==='idle').length:null,unknown:live?members.filter(m=>m.phase==='unknown').length:members.length};}
function taskCounts(tasks){return Object.fromEntries(TASK_STATES.map(s=>[s,tasks.filter(t=>t.status===s).length]));}
export function buildCompanyMetrics(portfolio,presence,{now=Date.now(),organizationAssignment=defaultOrganization}={}){
 const queueAvailable=Array.isArray(portfolio?.tasks),tasks=new Map();for(const t of arr(portfolio?.tasks).slice(0,1000))if(t?.project===HQ&&TID.test(t.id??'')&&!tasks.has(t.id))tasks.set(t.id,t);
 const {live,agents,duplicateRosterIds}=actualRoster(presence,now),knownIds=new Set(agents.map(a=>a.id)),evidence=providerRunEvidence(portfolio,{now}),hqRuns=evidence.rows.filter(r=>r.source!=='manual-test'&&tasks.has(r.taskId)),attributed=hqRuns.filter(r=>r.agentId&&knownIds.has(r.agentId)),unassigned=hqRuns.filter(r=>!r.agentId||!knownIds.has(r.agentId));
 const byAgent=new Map(),byDept=new Map();for(const r of attributed){const rows=byAgent.get(r.agentId)??[];rows.push(r);byAgent.set(r.agentId,rows);}
 const agentMetrics=agents.map(a=>{const org=organizationAssignment(a),p=a.profile,link=tasks.get(p?.relatedTask),runs=byAgent.get(a.id)??[],workload=activeProviderWorkload(evidence,a.id);
  const m={id:a.id,name:displayAgentName(a),department:org?.department??null,phase:live&&['working','waiting','idle'].includes(a.phase)?a.phase:'unknown',
   linkedTask:link?{id:link.id,status:TASK_STATES.includes(link.status)?link.status:'unknown'}:null,linkedOpenTask:queueAvailable?link?(link.status!=='done'):null:null,
   workload,...runMetrics(runs)};
  if(m.department){const rows=byDept.get(m.department)??[];rows.push(m);byDept.set(m.department,rows);}return m;});
 const departmentMetrics=[...byDept].map(([department,members])=>{const ids=new Set(members.map(m=>m.id)),runs=attributed.filter(r=>ids.has(r.agentId)),linkedIds=[...new Set(members.map(m=>m.linkedTask?.id).filter(Boolean))];
  return {department,...phaseCounts(members,live),linkedTasks:queueAvailable?linkedIds.length:null,linkedOpenTasks:queueAvailable?linkedIds.filter(id=>tasks.get(id)?.status!=='done').length:null,...runMetrics(runs)};});
 const queue={available:queueAvailable,total:queueAvailable?tasks.size:null,counts:queueAvailable?taskCounts([...tasks.values()]):Object.fromEntries(TASK_STATES.map(s=>[s,null])),maxActive:Number.isInteger(portfolio?.maxActive)&&portfolio.maxActive>=1&&portfolio.maxActive<=4?portfolio.maxActive:null};
 return {status:live?'connected':agents.length?'stale':'unavailable',scope:HQ,queue,roster:phaseCounts(agentMetrics,live),departmentMetrics,agentMetrics,
  coverage:{duplicateRosterIds,providerRecordsAvailable:evidence.available,reportedRuns:evidence.reportedRunCount,returnedRuns:evidence.available?evidence.returned:null,validRuns:evidence.available?evidence.rows.length:null,rejectedRuns:evidence.available?evidence.rejected:null,truncated:evidence.truncated,hqRuns:evidence.available&&queueAvailable?hqRuns.length:null,attributedHqRuns:evidence.available&&queueAvailable?attributed.length:null,unattributedHqRuns:evidence.available&&queueAvailable?unassigned.length:null,localTestRuns:evidence.available?evidence.rows.filter(r=>r.source==='manual-test').length:null,nonHqOrUnknownScopeRuns:evidence.available&&queueAvailable?evidence.rows.filter(r=>r.source!=='manual-test'&&!tasks.has(r.taskId)).length:null},
  unattributed:{...runMetrics(unassigned),missingAgentId:evidence.available&&queueAvailable?unassigned.filter(r=>!r.agentId).length:null,unknownAgentId:evidence.available&&queueAvailable?unassigned.filter(r=>!!r.agentId).length:null},
  notice:'Yalnız gerçek yerel OpenBot fazları, kayıtlı HQ görev bağlantıları ve açık agentId ile eşlenmiş sağlayıcı koşuları; eksik ölçümler bilinmiyor. Son kümülatif sayaçlar; kısmi kapsam toplamın tamamı değildir. Yerel test koşuları ayrı sayılır ve ajan performansı değildir. Para birimleri ayrı, tahmin veya eski telemetriyle toplama yok.',
  dispatch:false};
}

