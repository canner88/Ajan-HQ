// Original read-only management model; uses only the projected task queue,
// explicitly recorded observations and evidence catalog. No external access.
const priorities=['P0','P1','P2','P3'];
const ID=/^[a-z][a-z0-9-]{1,79}$/;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const uniq=a=>[...new Set(a)];
export const MANAGEMENT_LEDGERS=Object.freeze({'observations':'V7 Yerel gözlem','provider':'V8 Sağlayıcı olayları'});
const OBS_SOURCES=['codex-cli','claude-code','openbot','manual-test','other-approved'];
const PROVIDER_SOURCES=Object.freeze([...OBS_SOURCES,'cursor']);
export function budgetSources(ledger){return ledger==='observations'?[...OBS_SOURCES]:ledger==='provider'?[...PROVIDER_SOURCES]:[]}
const compare=(a,b)=>(priorities.indexOf(a.priority)<0?9:priorities.indexOf(a.priority))-(priorities.indexOf(b.priority)<0?9:priorities.indexOf(b.priority))||a.id.localeCompare(b.id);
const normTask=t=>({...t,depends:uniq((Array.isArray(t.depends)?t.depends:[]).filter(x=>typeof x==='string'))});
function queueTasks(data){return (data?.tasks??[]).filter(t=>t&&typeof t.id==='string'&&ID.test(t.id)).map(normTask)}
export function buildDependencyGraph(data,{projectId=null,openOnly=false}={}){
 const tasks=queueTasks(data),byId=new Map(tasks.map(t=>[t.id,t])),errors=[];
 if(byId.size!==tasks.length)errors.push('duplicate-task-id');
 const indegree=new Map(),children=new Map(tasks.map(t=>[t.id,[]])),level=new Map(),unresolvedDepth=new Map(),openParent=new Map();
 for(const t of tasks){const known=t.depends.filter(id=>byId.has(id));indegree.set(t.id,known.length);level.set(t.id,0);for(const p of known)children.get(p).push(t.id);if(known.length!==t.depends.length)errors.push('missing-dependency:'+t.id)}
 const queue=tasks.filter(t=>indegree.get(t.id)===0).sort(compare).map(t=>t.id),topological=[];
 while(queue.length){
  const id=queue.shift(),t=byId.get(id);topological.push(id);const openDeps=t.depends.filter(d=>byId.get(d)?.status!=='done'&&unresolvedDepth.has(d)).sort((a,b)=>(unresolvedDepth.get(b)-unresolvedDepth.get(a))||a.localeCompare(b));
  unresolvedDepth.set(id,t.status==='done'?0:1+(openDeps.length?unresolvedDepth.get(openDeps[0]):0));
  if(t.status!=='done'&&openDeps.length)openParent.set(id,openDeps[0]);
  for(const ch of children.get(id)){level.set(ch,Math.max(level.get(ch),level.get(id)+1));indegree.set(ch,indegree.get(ch)-1);if(indegree.get(ch)===0)queue.push(ch)}
  queue.sort((a,b)=>compare(byId.get(a),byId.get(b)))
 }
 const cycles=tasks.filter(t=>!topological.includes(t.id)).map(t=>t.id);if(cycles.length)errors.push('dependency-cycle-or-blocked-by-cycle');
 const selected=new Set(tasks.filter(t=>(!projectId||t.project===projectId)&&(!openOnly||t.status!=='done')).map(t=>t.id));
 // Keep cross-project and completed prerequisites as context, so no dangling visible edge.
 const stack=[...selected];while(stack.length){const id=stack.pop();for(const p of byId.get(id)?.depends??[]){if(byId.has(p)&&!selected.has(p)){selected.add(p);stack.push(p)}}}
 const visible=tasks.filter(t=>selected.has(t.id));
 const layers=[];for(const id of topological){if(!selected.has(id))continue;const l=level.get(id);(layers[l]??=[]).push(byId.get(id))}
 const edges=visible.flatMap(t=>t.depends.filter(p=>selected.has(p)).map(from=>({from,to:t.id})));
 const openDesc=id=>{const found=new Set(),pending=[...children.get(id)];while(pending.length){const d=pending.pop();if(d===id||found.has(d)||byId.get(d)?.status==='done')continue;found.add(d);pending.push(...children.get(d))}return [...found]}
 const next=new Set((data?.next??[]).map(t=>t.id));
 const blockers=tasks.filter(t=>t.status!=='done').map(t=>{
  const wait=t.depends.filter(id=>byId.get(id)?.status!=='done'),downstream=openDesc(t.id),critical=downstream.filter(id=>byId.get(id)?.priority==='P0').length;
  const kind=['blocked','review','awaiting_owner','running'].includes(t.status)?t.status:wait.length?'dependency':next.has(t.id)?'eligible':'queued';
  return {taskId:t.id,project:t.project,priority:t.priority,kind,waitingFor:wait,root:wait.length===0,downstream:downstream.length,critical,downstreamIds:downstream};
 }).filter(b=>!projectId||byId.get(b.taskId)?.project===projectId||b.downstreamIds.some(id=>byId.get(id)?.project===projectId))
 .filter(b=>['blocked','review','awaiting_owner','running'].includes(b.kind)||b.downstream>0)
 .sort((a,b)=>b.critical-a.critical||b.downstream-a.downstream||Number(b.root)-Number(a.root)||compare(byId.get(a.taskId),byId.get(b.taskId)));
 let longest=[];
 if(!errors.length){const end=topological.filter(id=>selected.has(id)&&byId.get(id)?.status!=='done').sort((a,b)=>unresolvedDepth.get(b)-unresolvedDepth.get(a)||compare(byId.get(a),byId.get(b)))[0];
  if(end)for(let id=end;id!==undefined;id=openParent.get(id))longest.unshift(id)}
 return {errors,cycles,layers:layers.map((nodes,i)=>({depth:i,nodes:nodes.slice().sort(compare)})).filter(Boolean),edges,blockers,longest,visibleCount:visible.length,totalCount:tasks.length};
}
const roleKey=r=>r==='director'?'elif':r;
const PHASES=new Set(['idle','thinking','working','waiting','done','error','offline','running','completed']);
function actualRunObservations(data,now){
 const tasks=new Set(queueTasks(data).map(t=>t.id)),latest=new Map();
 for(const [ledger,rows] of [['observations',data?.telemetry?.runs??[]],['provider',data?.providerEvents?.runs??[]]])for(const r of rows){
  if(!r||!tasks.has(r.taskId)||r.source==='manual-test'||!budgetSources(ledger).includes(r.source)||typeof r.runId!=='string'||r.runId.length>90)continue;
  const phase=r.phase??r.status,when=ledger==='provider'?(Object.hasOwn(r,'phaseAt')?r.phaseAt:r.observedAt):r.observedAt;if(!PHASES.has(phase)||!validDate(when)||Date.parse(when)>now+60000)continue;
  const k=r.source+'|'+r.runId,existing=latest.get(k),stale=r.stale===true||now-Date.parse(when)>120000;
  const next={ledger,source:r.source,runId:r.runId,taskId:r.taskId,phase,when,stale};
  if(!existing||Date.parse(existing.when)<Date.parse(when))latest.set(k,next);
  else if(existing.when===when&&(existing.phase!==phase||existing.taskId!==r.taskId))latest.set(k,{...existing,stale:true,ambiguous:true})
 }
 return [...latest.values()]
}
export function buildRoleMatrix(data,now=Date.now()){
 const tasks=queueTasks(data),next=new Set((data?.next??[]).map(t=>t.id)),obs=actualRunObservations(data,now);
 const agentRows=(data?.team??[]).map(agent=>{
  const role=roleKey(agent.id),mine=tasks.filter(t=>t.role===role),mineIds=new Set(mine.map(t=>t.id));
  const projects=(data?.projects??[]).map(p=>{const list=mine.filter(t=>t.project===p.id);return {id:p.id,assigned:list.length,done:list.filter(t=>t.status==='done').length,evidence:list.reduce((n,t)=>n+(integer(t.evidenceCount)?t.evidenceCount:0),0)}}).filter(p=>p.assigned>0).sort((a,b)=>b.done-a.done||b.assigned-a.assigned||a.id.localeCompare(b.id));
  const active=mine.filter(t=>t.status==='running'),eligible=mine.filter(t=>next.has(t.id)),fresh=obs.filter(r=>mineIds.has(r.taskId)&&!r.stale&&!r.ambiguous);
  const phaseCounts=Object.fromEntries([...PHASES].map(k=>[k,fresh.filter(r=>r.phase===k).length]));
  const queueState=active.length?'busy':eligible.length?'eligible':mine.some(t=>t.status!=='done')?'waiting':'no-current-assignment';
  return {id:agent.id,role,name:agent.name,description:agent.role,assigned:mine.length,done:mine.filter(t=>t.status==='done').length,active:active.map(t=>t.id),eligible:eligible.map(t=>t.id),pending:mine.filter(t=>t.status!=='done').length,projects,phaseCounts,freshRuns:fresh.length,staleRuns:obs.filter(r=>mineIds.has(r.taskId)&&r.stale).length,queueState,availability:'unknown'};
 });
 return {roles:agentRows,active:tasks.filter(t=>t.status==='running').length,capacity:integer(data?.maxActive)?data.maxActive:null,eligible:tasks.filter(t=>next.has(t.id)).length};
}
export function makeBudgetDraft({ledger,source,limitTokens}){
 if(!Object.hasOwn(MANAGEMENT_LEDGERS,ledger)||!budgetSources(ledger).includes(source))throw Error('Geçerli ölçüm defteri ve kaynak seçin.');
 if(typeof limitTokens==='string'){if(!/^[1-9][0-9]{0,11}$/.test(limitTokens))throw Error('Pozitif tam sayı token sınırı girin.');limitTokens=Number(limitTokens)}
 if(!Number.isSafeInteger(limitTokens)||limitTokens<1||limitTokens>999999999999)throw Error('Token sınırı 1–999.999.999.999 olmalı.');
 return {schema:1,type:'token-budget-draft',ledger,source,limitTokens,scope:'all-retained-cumulative-runs',applied:false};
}
function measuredRows(data,draft){return ((draft.ledger==='observations'?data?.telemetry?.runs:data?.providerEvents?.runs)??[]).filter(r=>r.source===draft.source)}
export function evaluateBudget(data,input){
 const draft=makeBudgetDraft(input);const ledger=draft.ledger==='observations'?'usageBySource':'providerUsageBySource';
 const usage=data?.diagnostics?.[ledger]?.find(r=>r.source===draft.source)??null;
 const hasInput=integer(usage?.inputTokens),hasOutput=integer(usage?.outputTokens),known=hasInput||hasOutput?(hasInput?usage.inputTokens:0)+(hasOutput?usage.outputTokens:0):null;
 const rows=measuredRows(data,draft),unique=new Set(rows.map(r=>r.source+'|'+r.runId));
 // We can certify coverage only if all ledger rows are present, counted once and
 // both cumulative counters are measured, matching the diagnostics aggregates.
 const full=!!(usage&&usage.runCount>0&&rows.length===usage.runCount&&unique.size===rows.length&&rows.every(r=>integer(r.inputTokens)&&integer(r.outputTokens))&&hasInput&&hasOutput&&rows.reduce((n,r)=>n+r.inputTokens,0)===usage.inputTokens&&rows.reduce((n,r)=>n+r.outputTokens,0)===usage.outputTokens);
 const status=known===null?'unknown':known>draft.limitTokens?'exceeded':known===draft.limitTokens?'at-limit':full?'within-records':'partial';
 return {...draft,inputTokens:hasInput?usage.inputTokens:null,outputTokens:hasOutput?usage.outputTokens:null,knownTokens:known,fullCoverage:full,runCount:integer(usage?.runCount)?usage.runCount:null,measuredRuns:integer(usage?.measuredRuns)?usage.measuredRuns:null,percent:known===null?null:Math.round(known/draft.limitTokens*1000)/10,status,unmeasuredPossible:!full,testOnly:draft.source==='manual-test'};
}
const PROOF_PATH=/^\/(?:studio-proof\/evidence\/[a-zA-Z0-9/._-]+|proof\/[a-z0-9-]+)$/;
export function taskProofs(data,id){
 const seen=new Set(),proofs=[];
 for(const p of [...(data?.proofRegistry?.proofs??[]),...(data?.proofs??[])]){
  if(!p||p.taskId!==id||typeof p.url!=='string'||!PROOF_PATH.test(p.url)||p.url.includes('..')||seen.has(p.url)||!['image','text'].includes(p.type))continue;
  seen.add(p.url);proofs.push({id:p.id,title:p.title,version:p.version??null,type:p.type,url:p.url,description:p.description??null});
 }
 return proofs;
}
export function buildEvidenceTimeline(data,{projectId=null,now=Date.now()}={}){
 const tasks=queueTasks(data),byId=new Map(tasks.map(t=>[t.id,t])),included=id=>byId.has(id)&&(!projectId||byId.get(id).project===projectId);
 let source=data?.diagnostics?.timeline;
 if(!Array.isArray(source))source=tasks.flatMap(t=>(t.history??[]).map(h=>({taskId:t.id,when:h.when,kind:h.event})));
 const events=source.filter(e=>included(e.taskId)&&validDate(e.when)).map(e=>({taskId:e.taskId,when:e.when,kind:e.kind,source:e.source??'queue',historical:now-Date.parse(e.when)>1800000,proofs:taskProofs(data,e.taskId),evidenceCount:byId.get(e.taskId)?.evidenceCount??0})).sort((a,b)=>Date.parse(b.when)-Date.parse(a.when)).slice(0,80);
 const warnings=(data?.diagnostics?.warnings??[]).filter(w=>included(w.taskId)&&integer(w.count)).map(w=>({taskId:w.taskId,kind:w.kind,count:w.count,source:w.source??'queue',lastAt:validDate(w.lastAt)?w.lastAt:null,historical:!validDate(w.lastAt)||now-Date.parse(w.lastAt)>1800000,proofs:taskProofs(data,w.taskId)}));
 return {events,warnings};
}
