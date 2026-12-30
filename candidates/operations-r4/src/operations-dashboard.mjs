import {readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {validate,nextTasks} from './core.mjs';
import {localRoster,checkAdmission,rosterStatus,defaultRosterOptions} from './roster-admission.mjs';
import {queueHealth} from './operations-health.mjs'; import {verifyReceipts} from './operations-evidence.mjs';
import {displayAgentName} from '../shared-src/agent-display-name.mjs';
import {organizationAssignment,OFFICE_DEPARTMENTS} from '../shared-src/office-organization.mjs';
const STATUS=['queued','running','review','blocked','awaiting_owner','done'];
const LABELS={queued:'Sırada',running:'Çalışıyor',review:'Kalite kontrolü',blocked:'Engelli',awaiting_owner:'Onay bekliyor',done:'Tamamlandı'};
const safe=(v,n=140)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/(?:https?:\/\/|file:\/\/)[^\s]+/gi,'[bağlantı]').replace(/(?:\b[A-Z]:[\\/]|\\\\)[^\s]+/gi,'[yerel yol]').replace(/\b(?:sk-[\w-]{8,}|gh[pousr]_[\w-]{8,}|Bearer\s+\S+)/gi,'[gizli]').replace(/[A-Fa-f0-9]{32,}/g,'[kimlik]').slice(0,n):'';
const skills=x=>Array.isArray(x)?x.map(v=>safe(typeof v==='string'?v:v?.name,100)).filter(Boolean).slice(0,30):[];
const eventTitles={added:'Görev eklendi',claim:'Görev alındı',handoff:'Teslim kaydedildi',blocked:'Engellendi',unblock:'Engel kaldırıldı','review-pass':'QA kabulü','review-fail':'QA reddi'};
const roleDepartment={elif:'operations',operations:'operations',product:'engineering',engineering:'engineering',creative:'creative',research:'knowledge-quality',knowledge:'knowledge-quality',qa:'knowledge-quality',support:'integrations'};
const phaseLabel={idle:'Boşta',working:'Çalışıyor',waiting:'Bekliyor',unknown:'Bilinmiyor'};
function boundedJSON(file){const st=lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>5_000_000)throw Error('Invalid queue');return JSON.parse(readFileSync(file,'utf8'));}
export function dashboardView(state,roster,health,{now=Date.now(),queue=null}={}){
 validate(state);
 const all=state.tasks,taskMap=new Map(all.map(t=>[t.id,t])),hq=all.filter(t=>t.project==='agent-office'),ids=new Set(hq.map(t=>t.id));
 const readiness=rosterStatus(state,roster,{now}),connected=readiness.live===true&&readiness.profileStatus==='valid'&&roster.duplicateCount===0&&roster.truncated!==true,blockNew=health.lock.status!=='absent'||health.invalidCompletedProofs.length>0||health.uncertain.length>0||health.attemptDirectory==='unavailable';
 const ready=new Set(blockNew?[]:nextTasks(state).filter(t=>ids.has(t.id)).map(t=>t.id));
 const byId=new Map();const agents=(roster.agents??[]).filter(a=>a.profile?.id===a.id&&a.profile.name===a.name).map(a=>{
  const o=organizationAssignment(a),linked=taskMap.get(a.profile.relatedTask);
  const name=safe(displayAgentName(a),60)||'Ajan',verified=connected&&!!o&&a.profile.providerAssignment==='applied'&&a.profile.dispatch===false;
  const row={id:a.id,name,department:o?.department??'unassigned',role:safe(o?.orgRole??a.profile.role,100),roles:o?.queueRoles??[],phase:connected?a.phase:'unknown',phaseLabel:phaseLabel[connected?a.phase:'unknown']??'Bilinmiyor',profileMatched:verified,skills:skills(a.profile.skills),installedSkills:skills(Array.isArray(a.profile.localSkills)?a.profile.localSkills.filter(v=>v?.available===true&&v.installed===true):[]),linkedTask:linked&&ids.has(linked.id)?linked.id:null,externalAssociation:!!a.profile.relatedTask&&(!linked||!ids.has(linked.id)),liveExecutionAuthenticated:false};
  byId.set(a.id,row);return row;
 }).sort((a,b)=>a.department.localeCompare(b.department)||a.name.localeCompare(b.name,'tr'));
 const events=state.audit.filter(e=>ids.has(e.taskId)&&eventTitles[e.event]).slice(-40).reverse().map(e=>({taskId:e.taskId,event:eventTitles[e.event],when:e.when}));
 const rows=hq.map(t=>{
  const c=t.operationsContract,inputVerified=t.inputArtifacts?.length&&queue?verifyReceipts(queue,t.id,t.inputArtifacts):false,recordedWorker=c?.workerId?byId.get(c.workerId)?.name??'Kayıtlı kimlik':null,reviewer=c?.reviewerId?byId.get(c.reviewerId)?.name??'Kayıtlı denetçi':null;
  const deps=t.depends.map(id=>{const other=taskMap.get(id);return {id:ids.has(id)?id:null,title:ids.has(id)?safe(other?.title):'Diğer proje bağımlılığı',status:other?.status??'unknown'}});
  const proposal=ready.has(t.id)&&c&&(!t.inputArtifacts||inputVerified)?agents.map(a=>({agent:a,gate:checkAdmission(state,roster,{taskId:t.id,agentId:a.id,now})})).filter(x=>x.gate.eligible).map(x=>({agentId:x.agent.id,name:x.agent.name,role:x.agent.role,coverage:x.gate.providerCoverage})):[],reviewProposal=t.status==='review'&&c&&!blockNew?agents.map(a=>({agent:a,gate:checkAdmission(state,roster,{taskId:t.id,agentId:a.id,mode:'reviewer',now})})).filter(x=>x.gate.eligible).map(x=>({agentId:x.agent.id,name:x.agent.name,role:x.agent.role})):[];
  return {id:t.id,title:safe(t.title),priority:t.priority,kind:t.kind,status:t.status,label:LABELS[t.status],role:t.role,department:roleDepartment[t.role]??'unassigned',risk:t.risk,reviewRequired:t.reviewRequired,ready:ready.has(t.id)&&(!t.inputArtifacts||inputVerified),inputArtifacts:(t.inputArtifacts??[]).map(x=>({file:x.file,bytes:x.bytes,verified:!!inputVerified})),dependencies:deps,blocker:safe(t.blocker,220)||null,evidenceCount:t.evidence.length,mode:c?'named-receipt':'legacy-role-only',admission:c?.workerAdmission??(c?'coordinator-recorded':null),worker:recordedWorker,reviewer,workerRosterMatched:!!c?.workerRoster,qaReceipt:!!c?.reviewArtifact,proofIntegrity:health.invalidCompletedProofs.includes(t.id)?'failed':c&&t.status==='done'?'rechecked':'not-proven',requiredSkills:skills(t.requiredSkills),requiredInstalledSkills:skills(t.requiredInstalledSkills),requiredReviewerSkills:skills(t.requiredReviewerSkills),requiredReviewerInstalledSkills:skills(t.requiredReviewerInstalledSkills),proposals:proposal,reviewProposals:reviewProposal,lastEvent:state.audit.filter(e=>e.taskId===t.id).at(-1)?.when??null};
 }).sort((a,b)=>a.priority.localeCompare(b.priority)||a.title.localeCompare(b.title,'tr'));
 const counts=Object.fromEntries(STATUS.map(s=>[s,rows.filter(t=>t.status===s).length]));
 const departments=OFFICE_DEPARTMENTS.map(d=>({id:d.id,title:d.title,agentCount:agents.filter(a=>a.department===d.id).length,idle:connected?agents.filter(a=>a.department===d.id&&a.phase==='idle').length:null,taskCount:rows.filter(t=>t.department===d.id).length,open:rows.filter(t=>t.department===d.id&&t.status!=='done').length}));
 const interventions=[];
 if(!connected)interventions.push({kind:'connection',severity:'high',title:'OpenBot bağlantısı veya profil kaydı doğrulanamadı.',taskId:null});
 if(roster.duplicateCount>0||roster.truncated===true)interventions.push({kind:'roster',severity:'high',title:'Ajan profili yinelenmiş veya liste sınırı aşılmış; kabul önerileri kapalı.',taskId:null});if(roster.ledgerStatus!=='valid')interventions.push({kind:'ledger',severity:'high',title:'Sağlayıcı olay defteri doğrulanamadı.',taskId:null});
 if(health.lock.status!=='absent')interventions.push({kind:'lock',severity:'high',title:'Kuyruk kilidi: '+health.lock.status+'. Otomatik kaldırılmaz.',taskId:null});
 for(const id of health.invalidCompletedProofs.filter(x=>ids.has(x)))interventions.push({kind:'proof',severity:'high',title:'Kabul edilmiş kanıt eksik veya değişmiş.',taskId:id});
 for(const x of health.uncertain.filter(x=>ids.has(x.taskId)))interventions.push({kind:'delivery',severity:'high',title:'Sağlayıcı kaydı kontrol gerektiriyor: '+x.status,taskId:x.taskId});
 for(const t of rows.filter(t=>t.inputArtifacts.some(x=>!x.verified)))interventions.push({kind:'input',severity:'high',title:'Görev teslim girdisi eksik veya değişmiş.',taskId:t.id});
 for(const t of rows.filter(t=>t.status==='blocked'||t.status==='awaiting_owner'))interventions.push({kind:t.status,severity:'medium',title:t.blocker??'Kullanıcı kararı gerekiyor.',taskId:t.id});
 for(const a of health.active.filter(x=>x.attention!=='none'&&ids.has(x.taskId)))interventions.push({kind:'progress',severity:'medium',title:'Uzun süre yeni görev olayı yok; ilerleme kontrolü gerekli.',taskId:a.taskId});
 const quality={pending:rows.filter(t=>t.status==='review'),legacyDone:rows.filter(t=>t.status==='done'&&t.mode==='legacy-role-only').length,verifiedDone:rows.filter(t=>t.status==='done'&&t.mode==='named-receipt'&&t.proofIntegrity==='rechecked').length,identityAuthenticated:false};
 return {schema:1,source:'ajan-hq-local-observation',at:new Date(now).toISOString(),queueRevision:state.audit.length,connected,profileStatus:roster.profileStatus,ledgerStatus:roster.ledgerStatus,observationOnly:true,dispatch:false,identityAuthenticated:false,operationsBlocked:blockNew,counts,ready:rows.filter(t=>t.ready).length,rosterEligible:rows.filter(t=>t.proposals.length>0).length,admissionReady:connected&&roster.ledgerStatus==='valid'&&!blockNew,total:rows.length,maxActive:state.maxActive,agents,departments,quality,interventions,events,tasks:rows,rosterSummary:{total:readiness.agents,matched:readiness.matched,applied:readiness.applied,installedAssignments:readiness.installed,idle:connected?(readiness.phases.idle??0):null}};
}
export function readDashboard({hqRoot,now=Date.now()}){
 const queue=join(resolve(hqRoot),'portfolio-state.json'),state=boundedJSON(queue);validate(state);
 const roster=localRoster(state,{...defaultRosterOptions(hqRoot),now}),health=queueHealth(queue,state,{now});return dashboardView(state,roster,health,{now,queue});
}
