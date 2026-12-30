// Company routing: draft only, scoped to the validated core queue's next list.
// Match explicit role and skill metadata, never infer skills from a task title.
import {displayAgentName} from './agent-display-name.mjs';
import {providerRunEvidence,activeProviderWorkload} from './office-company-metrics.mjs';
const id=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{1,79}$/.test(v);
const aid=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const arr=v=>Array.isArray(v)?v:[];
const timestamp=v=>typeof v==='string'?Date.parse(v):NaN;
const safe=v=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\b(?:sk-[\w-]{8,}|gh[pousr]_[\w-]{8,}|Bearer\s+\S+)/gi,'[gizli]').trim().slice(0,110):'';
const norm=v=>safe(v).normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/\s+/g,' ');
const roles=['elif','product','research','engineering','creative','qa','knowledge','operations','growth','finance'];
const priorities=['P0','P1','P2','P3'];
const uniq=v=>[...new Set(v)];
const skillName=x=>safe(typeof x==='string'?x:x?.name);
function exactSkills(list){const map=new Map();for(const s of arr(list).slice(0,80)){const label=skillName(s),key=norm(label);if(key&&key!=='[gizli]'&&!map.has(key))map.set(key,label);}return map;}
function taskRequirements(t){
 const get=k=>{if(!Object.hasOwn(t,k))return [];if(!Array.isArray(t[k])||t[k].length>20)return null;const raw=t[k].map(skillName);if(raw.some(v=>!v||norm(v).includes('[gizli]')))return null;const seen=new Set();return raw.filter(v=>!seen.has(norm(v))&&!!seen.add(norm(v)));};
 const requiredSkills=get('requiredSkills'),requiredInstalledSkills=get('requiredInstalledSkills');
 return requiredSkills===null||requiredInstalledSkills===null?null:{requiredSkills,requiredInstalledSkills};
}
function match(a,req,t){
 const installed=a.installed,assigned=a.assigned;
 const matchedAssignedSkills=req.requiredSkills.filter(s=>assigned.has(norm(s)));
 const matchedInstalledSkills=uniq([...req.requiredSkills,...req.requiredInstalledSkills]).filter(s=>installed.has(norm(s)));
 const skillOK=req.requiredSkills.every(s=>assigned.has(norm(s))||installed.has(norm(s)))&&req.requiredInstalledSkills.every(s=>installed.has(norm(s)));
 const roleMatch=a.queueRoles[0]===t.role?'primary':a.queueRoles.includes(t.role)?'secondary':null;
 return {skillOK,roleMatch,matchedAssignedSkills,matchedInstalledSkills};
}
// Deterministic rotating tie-break, no synthetic performance scoring.
const rotation=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
export function buildCompanyRouting(portfolio,presence,{now=Date.now(),organizationAssignment=()=>null}={}){
 const tasks=new Map(),duplicateTasks=new Set();
 for(const t of arr(portfolio?.tasks).slice(0,1000))if(t&&id(t.id)){if(tasks.has(t.id))duplicateTasks.add(t.id);else tasks.set(t.id,t);}
 for(const dup of duplicateTasks)tasks.delete(dup);
 const next=arr(portfolio?.next).slice(0,4),ready=[];
 const at=timestamp(presence?.observedAt),live=presence?.source==='openbot-local-db'&&presence.status==='connected'&&Number.isFinite(at)&&now-at<=30000&&at<=now+1000;
 const used=new Set(),blocked=[],proposals=[],agents=[];
 const cap=Number.isInteger(portfolio?.maxActive)&&portfolio.maxActive>=1&&portfolio.maxActive<=4?portfolio.maxActive:0;
 const active=[...tasks.values()].filter(t=>t.status==='running').length;
 const seen=new Set();
 for(const q of next){
  const t=tasks.get(q?.id);
  if(!t||seen.has(t.id)||t.project!=='agent-office'||q.project!==t.project||q.role!==t.role||q.priority!==t.priority||t.status!=='queued'||!roles.includes(t.role)||!priorities.includes(t.priority)||!Array.isArray(t.depends)||t.depends.some(d=>(tasks.get(d)?.status??portfolio.externalDependencyStatus?.[d])!=='done'))continue;
  seen.add(t.id);ready.push(t);
 }
 ready.sort((a,b)=>priorities.indexOf(a.priority)-priorities.indexOf(b.priority)||a.id.localeCompare(b.id));
 const byId=new Set(),duplicates=new Set(),evidence=providerRunEvidence(portfolio,{now});
 const rawAgents=arr(presence?.agents).slice(0,200);for(const a of rawAgents)if(aid(a?.id)){if(byId.has(a.id))duplicates.add(a.id);byId.add(a.id);}byId.clear();
 for(const a of rawAgents){
  const p=a?.profile;if(!aid(a?.id)||byId.has(a.id)||duplicates.has(a.id)||p?.id!==a.id||a.source&&a.source!=='openbot-local-db')continue;
  byId.add(a.id);const org=organizationAssignment(a);
  const assigned=exactSkills(p?.skills),installed=exactSkills(arr(p?.localSkills).filter(s=>s?.available===true&&s.installed===true));
  const labels=uniq([...assigned.values(),...installed.values()]).slice(0,12);
  const related=id(p.relatedTask)?p.relatedTask:null,relatedRecord=related?tasks.get(related):null;
  const external=related!==null&&(!relatedRecord||relatedRecord.project!=='agent-office');
  const unavailableLink=relatedRecord&&relatedRecord.status!=='done'&&relatedRecord.status!=='queued';
  const workload=activeProviderWorkload(evidence,a.id),busyEvidence=workload.conflict||workload.activeAttributedRuns>0;
  const eligible=live&&a.phase==='idle'&&p.providerAssignment==='applied'&&p.dispatch===false&&!external&&!unavailableLink&&!busyEvidence&&org&&labels.length>0;
  agents.push({id:a.id,name:safe(displayAgentName(a))||'OpenBot ajanı',department:safe(org?.department),role:safe(p.role),queueRoles:arr(org?.queueRoles).filter(r=>roles.includes(r)),labels,assigned,installed,related,eligible:Boolean(eligible),workload,busyEvidence});
 }
 for(const t of ready){
  if(duplicateTasks.size){blocked.push({taskId:t.id,reason:'Kuyrukta çelişkili yinelenen görev kaydı var'});continue;}
  if(proposals.length>=Math.max(0,cap-active)){blocked.push({taskId:t.id,reason:'Kuyruk kapasitesi dolu'});continue;}
  const req=taskRequirements(t);if(!req){blocked.push({taskId:t.id,reason:'Açık beceri gereksinimi biçimi doğrulanmadı'});continue;}
  const recorded=agents.filter(a=>a.related===t.id);const rawClaims=rawAgents.filter(a=>aid(a?.id)&&a.profile?.relatedTask===t.id);if(rawClaims.some(a=>duplicates.has(a.id)||!recorded.some(v=>v.id===a.id))){blocked.push({taskId:t.id,reason:'Kayıtlı ajan bağlantısı çelişkili veya doğrulanamadı'});continue;}
  const source=recorded.length?recorded:agents.filter(a=>!a.related||tasks.get(a.related)?.status==='done');
  const matching=source.map(a=>({a,...match(a,req,t)}));
  const eligible=matching.filter(x=>x.a.eligible&&x.roleMatch&&x.skillOK&&!used.has(x.a.id));
  eligible.sort((x,y)=>Number(y.roleMatch==='primary')-Number(x.roleMatch==='primary')||y.matchedInstalledSkills.length-x.matchedInstalledSkills.length||y.matchedAssignedSkills.length-x.matchedAssignedSkills.length||rotation(t.id+'|'+x.a.id)-rotation(t.id+'|'+y.a.id)||x.a.id.localeCompare(y.a.id));
  const picked=eligible[0];
  if(!picked){const conflicting=matching.some(x=>x.roleMatch&&x.a.busyEvidence),missingSkill=matching.some(x=>x.a.eligible&&x.roleMatch&&!x.skillOK);
   blocked.push({taskId:t.id,reason:!live?'Canlı bağlantı doğrulanmadı':conflicting?'Ajanın açık atıflı etkin sağlayıcı kaydı veya veri çelişkisi var':missingSkill?'Açık görev becerisi gereksinimi karşılanmadı':recorded.length?'Kayıtlı ajan uygun değil':'Uygun ve doğrulanmış boşta ajan yok'});continue;}
  const candidate=picked.a;used.add(candidate.id);
  const requirementsDeclared=req.requiredSkills.length+req.requiredInstalledSkills.length>0;
  const why=recorded.length?'Kayıtlı görev bağlantısı':requirementsDeclared?'Tam rol ve açık beceri gereksinimi eşleşmesi':(picked.roleMatch==='primary'?'Birincil rol uyumu; özel beceri şartı kayıtlı değil':'İkincil rol uyumu; özel beceri şartı kayıtlı değil');
  proposals.push({taskId:t.id,title:safe(t.title),priority:t.priority,role:t.role,agentId:candidate.id,agentName:candidate.name,department:candidate.department,capabilityLabels:candidate.labels,reason:why,
   matchEvidence:{recordedLink:recorded.length>0,roleMatch:picked.roleMatch,requiredSkills:req.requiredSkills,requiredInstalledSkills:req.requiredInstalledSkills,matchedAssignedSkills:picked.matchedAssignedSkills,matchedInstalledSkills:picked.matchedInstalledSkills,requirementsDeclared,activeAttributedRuns:candidate.workload.activeAttributedRuns,workloadKnown:candidate.workload.known},
   draft:{project:'agent-office',taskId:t.id,agentId:candidate.id,role:t.role,mode:'draft',dispatch:false}});
 }
 return {source:'validated-hq-queue',readyCount:ready.length,proposalCount:proposals.length,connected:Boolean(live),proposals,blocked,message:!Array.isArray(portfolio?.next)?'Kuyruk uygunluğu doğrulanamadı.':!ready.length?'Sırada uygulanabilir görev yok.':proposals.length?'Görev dağılımı taslağı hazır; gönderilmedi.':'Uygulanabilir görev var; uygun ajan doğrulanamadı.'};
}
