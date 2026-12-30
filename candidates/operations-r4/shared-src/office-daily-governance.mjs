// Read-only governance: recommendations and retained queue evidence, never a review verdict.
import {OFFICE_DEPARTMENTS,organizationAssignment} from './office-organization.mjs';
import {displayAgentName} from './agent-display-name.mjs';
import {providerRunEvidence,activeProviderWorkload} from './office-company-metrics.mjs';
const taskId=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{1,79}$/.test(v);
const agentId=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const arr=v=>Array.isArray(v)?v:[];
const safe=(v,n=100)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\b(?:sk-[\w-]{8,}|gh[pousr]_[\w-]{8,}|Bearer\s+\S+)/gi,'[gizli]').trim().slice(0,n):'';
const statusList=['queued','running','review','blocked','awaiting_owner','done'];
const deptForRole=Object.freeze({elif:'operations',operations:'operations',product:'engineering',engineering:'engineering',creative:'creative',research:'knowledge-quality',knowledge:'knowledge-quality',qa:'knowledge-quality',support:'integrations',growth:'unassigned',finance:'unassigned'});
const events=Object.freeze({'Görev eklendi':'added','Görev alındı':'claimed','Kanıt teslim edildi':'handoff','Engellendi':'blocked','Engel kaldırıldı':'unblocked','QA onayladı':'reviewPassed','QA reddetti':'reviewFailed'});
const validCount=v=>Number.isSafeInteger(v)&&v>=0;
function dateKey(v,zone){if(!Number.isFinite(v))return null;const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(v);return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value).join('-')}
export function buildDailyGovernance(portfolio,presence,{now=Date.now(),timeZone='Europe/Istanbul'}={}){
 const day=dateKey(now,timeZone),available=Array.isArray(portfolio?.tasks),providerEvidence=providerRunEvidence(portfolio,{now}),all=new Map();
 for(const t of arr(portfolio?.tasks).slice(0,1000))if(taskId(t?.id)&&!all.has(t.id))all.set(t.id,t);
 const tasks=[...all.values()].filter(t=>t.project==='agent-office'&&statusList.includes(t.status));
 const connected=presence?.source==='openbot-local-db'&&presence.status==='connected'&&typeof presence.observedAt==='string'&&now-Date.parse(presence.observedAt)<=30000&&Date.parse(presence.observedAt)<=now+1000;
 const observedAgents=[],seen=new Set();
 for(const a of arr(presence?.agents).slice(0,200)){
  const p=a?.profile,org=organizationAssignment(a);
  if(!agentId(a?.id)||seen.has(a.id)||p?.id!==a.id||a.source&&a.source!=='openbot-local-db'||!org)continue;
  seen.add(a.id);
  const link=taskId(p.relatedTask)?p.relatedTask:null,linked=link?all.get(link):null;
  const crossScope=link!==null&&(!linked||linked.project!=='agent-office');
  const pending=linked&&linked.status!=='done';
  const capabilities=[...arr(p.skills).map(x=>safe(x?.name)),...arr(p.localSkills).filter(x=>x?.available===true&&x.installed===true).map(x=>safe(x.name))].filter(Boolean).slice(0,12);
  const work=activeProviderWorkload(providerEvidence,a.id);
  observedAgents.push({id:a.id,name:safe(displayAgentName(a))||'OpenBot ajanı',org,link,capabilities,available:Boolean(connected&&a.phase==='idle'&&p.providerAssignment==='applied'&&p.dispatch===false&&!crossScope&&!pending&&capabilities.length&&!work.conflict&&!(work.activeAttributedRuns>0))});
 }
 const chooseDept=t=>{
  // Specific profile links identify departmental association, not execution.
  const linked=observedAgents.filter(a=>a.link===t.id&&a.org.queueRoles.includes(t.role));
  const set=new Set(linked.map(a=>a.org.department));
  return set.size===1?[...set][0]:(deptForRole[t.role]??'unassigned');
 };
 const departments=[...OFFICE_DEPARTMENTS,{id:'unassigned',title:'Sınıflandırılmamış'}].map(d=>({id:d.id,title:d.title,current:Object.fromEntries(statusList.map(s=>[s,0])),today:{added:0,claimed:0,handoff:0,blocked:0,unblocked:0,reviewPassed:0,reviewFailed:0},recordedTasks:0,events:0,agenda:[]}));
 const dept=new Map(departments.map(d=>[d.id,d])),recorded=new Set(),seenEvents=new Set();
 let retainedEvents=0,historyCappedTasks=0,unknownHistoryTasks=0;
 for(const t of tasks){
  const d=dept.get(chooseDept(t))??dept.get('unassigned');d.current[t.status]++;
  if(!Array.isArray(t.history))unknownHistoryTasks++;
  if(arr(t.history).length>=12)historyCappedTasks++;
  for(const e of arr(t.history).slice(-12)){
   const at=typeof e?.when==='string'?Date.parse(e.when):NaN,kind=Object.hasOwn(events,e?.event)?events[e.event]:null;
   if(!kind||!Number.isFinite(at)||at>now+1000||dateKey(at,timeZone)!==day)continue;
   const key=t.id+'|'+kind+'|'+at;if(seenEvents.has(key))continue;seenEvents.add(key);
   retainedEvents++;d.events++;d.today[kind]++;recorded.add(t.id+'|'+d.id);
  }
  if(['blocked','awaiting_owner','review','running'].includes(t.status))d.agenda.push({taskId:t.id,title:safe(t.title),status:t.status,evidenceCount:validCount(t.evidenceCount)?t.evidenceCount:null});
 }
 for(const k of recorded){const d=dept.get(k.split('|')[1]);if(d)d.recordedTasks++}
 const used=new Set(),reviewQueue=[];
 for(const t of tasks.filter(t=>t.status==='review').sort((a,b)=>a.id.localeCompare(b.id))){
  const linkedWorkerIds=new Set(observedAgents.filter(a=>a.link===t.id).map(a=>a.id));
  const actualWorkerId=agentId(t.workerAgentId)?t.workerAgentId:agentId(t.assigneeAgentId)?t.assigneeAgentId:null;
  if(actualWorkerId)linkedWorkerIds.add(actualWorkerId);
  const reviewerRole=t.role==='qa'?'elif':'qa';
  const evidence=validCount(t.evidenceCount)?t.evidenceCount:0;
  const candidate=reviewerRole==='qa'&&evidence>0&&connected?observedAgents.filter(a=>a.available&&!linkedWorkerIds.has(a.id)&&!used.has(a.id)&&a.org.queueRoles.includes('qa')).sort((a,b)=>Number(b.org.lead)-Number(a.org.lead)||a.org.rank-b.org.rank||a.id.localeCompare(b.id))[0]:null;
  if(candidate)used.add(candidate.id);
  reviewQueue.push({taskId:t.id,title:safe(t.title),workerRole:t.role,reviewerRole,evidenceCount:evidence,workerIdentityRecorded:actualWorkerId!==null,workerIdentityVerified:actualWorkerId!==null&&t.operationsVerification?.identityAuthenticated===true,reviewer:candidate?{agentId:candidate.id,name:candidate.name,department:candidate.org.department,capabilityLabels:candidate.capabilities}:null,status:!evidence?'evidence-required':reviewerRole==='elif'?'coordination-review-required':candidate?'proposed':'reviewer-unavailable',reason:!evidence?'Kayıtlı kanıt yok.':reviewerRole==='elif'?'QA görevi Elif koordinasyonu tarafından bağımsız değerlendirilmelidir.':candidate?(actualWorkerId?'Farklı kayıtlı çalışan kimliği; bağımsız QA adayı.':'Rol ayrımı mevcut; uygulayan kişinin kimliği ayrıca doğrulanmalı.'):'Uygun, doğrulanmış boşta bağımsız QA adayı yok.',draft:candidate?{taskId:t.id,agentId:candidate.id,role:'qa',mode:'draft',dispatch:false,verdict:null}:null});
 }
 const ready=new Set(arr(portfolio?.next).filter(t=>t?.project==='agent-office').map(t=>t.id));
 const meetingAgenda=tasks.filter(t=>['blocked','awaiting_owner','review','running'].includes(t.status)||t.status==='queued'&&ready.has(t.id)).map(t=>({taskId:t.id,title:safe(t.title),department:chooseDept(t),status:t.status,evidenceCount:validCount(t.evidenceCount)?t.evidenceCount:null})).sort((a,b)=>a.status.localeCompare(b.status)||a.taskId.localeCompare(b.taskId));
 return {source:'hq-retained-queue-evidence',available,day,timeZone,connected:Boolean(connected),coverage:{taskCount:tasks.length,retainedEvents,historyCappedTasks,unknownHistoryTasks,complete:false},departments,reviewQueue,meetingAgenda,meetingStatus:'draft-only'};
}
