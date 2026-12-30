import {createHash} from 'node:crypto';
const freeze=Object.freeze;
export const ROLES=freeze({
  elif:freeze({label:'Elif / Koordinasyon',kinds:['plan','report']}),
  product:freeze({label:'Ürün ve proje yönetimi',kinds:['plan','delivery']}),
  research:freeze({label:'Araştırma ve bilgi doğrulama',kinds:['research']}),
  engineering:freeze({label:'Yazılım ve üretim',kinds:['code','integration']}),
  creative:freeze({label:'Sanat, 3B ve içerik',kinds:['design','creative']}),
  qa:freeze({label:'Kalite, test ve güvenlik',kinds:['qa','review']}),
  knowledge:freeze({label:'Notion, Obsidian ve belge',kinds:['documentation']}),
  operations:freeze({label:'Sistem, bağlantı ve iş akışı',kinds:['operations']}),
  growth:freeze({label:'Pazarlama, satış ve destek taslağı',kinds:['growth-draft','support-draft']}),
  finance:freeze({label:'Maliyet ve risk analizi',kinds:['budget-review','legal-draft']})
});
export const PRIORITY=['P0','P1','P2','P3'];
const tasksRisk=['internal','decision'];
const statuses=['queued','blocked','running','review','done','awaiting_owner'];
const isId=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,79}$/.test(x);
const actorId=x=>typeof x==='string'&&/^[a-f0-9]{24}$/.test(x);
const validSkills=x=>Array.isArray(x)&&x.length<=20&&x.every(v=>typeof v==='string'&&v.trim()===v&&v.length>=1&&v.length<=100&&!/[\x00-\x1f\x7f]/.test(v))&&new Set(x.map(v=>v.normalize('NFKC').toLocaleLowerCase('tr-TR'))).size===x.length;
const validReceipt=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===3&&typeof x.file==='string'&&/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}$/.test(x.file)&&!x.file.endsWith('.')&&/^[a-f0-9]{64}$/.test(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&x.bytes<=16777216;
const rosterReceipt=(r,t,actor,mode,role)=>{if(!r||typeof r!=='object'||Array.isArray(r))return false;const {digest,...body}=r;return r.source==='openbot-local-db'&&r.actorId===actor&&actorId(actor)&&r.mode===mode&&r.role===role&&r.taskId===t.id&&r.identityAuthenticated===false&&r.dispatch===false&&/^\d+:[a-f0-9]{64}$/.test(r.revision??'')&&Number.isFinite(Date.parse(r.observedAt))&&digest===hex(body);};
const validateContract=t=>{
 for(const k of ['requiredSkills','requiredInstalledSkills','requiredReviewerSkills','requiredReviewerInstalledSkills'])if(Object.hasOwn(t,k))failIf(!validSkills(t[k]),'Invalid explicit skill requirement');
 if(Object.hasOwn(t,'inputArtifacts'))failIf(!t.operationsContract||!Array.isArray(t.inputArtifacts)||!t.inputArtifacts.length||t.inputArtifacts.length>10||t.inputArtifacts.some(x=>!validReceipt(x))||new Set(t.inputArtifacts.map(x=>x.file.toLowerCase())).size!==t.inputArtifacts.length,'Invalid task input artifact');
 if(!Object.hasOwn(t,'operationsContract'))return;
 const c=t.operationsContract;
 failIf(!c||c.version!==1||t.project!=='agent-office'||t.risk!=='internal'||!t.reviewRequired||!validSkills(t.requiredSkills)||!validSkills(t.requiredInstalledSkills)||!Array.isArray(c.artifacts)||c.artifacts.length>20||c.artifacts.some(x=>!validReceipt(x))||new Set(c.artifacts.map(x=>x.file.toLowerCase())).size!==c.artifacts.length,'Invalid operations contract');
 failIf(c.workerId!==null&&!actorId(c.workerId)||c.reviewerId!==null&&!actorId(c.reviewerId)||c.reviewerId!==null&&c.workerId===c.reviewerId,'Invalid actor separation');
 failIf(c.reviewArtifact!==null&&!validReceipt(c.reviewArtifact)||c.reviewArtifact!==null&&c.artifacts.some(x=>x.file.toLowerCase()===c.reviewArtifact.file.toLowerCase()||x.sha256===c.reviewArtifact.sha256),'Invalid independent review artifact');
 failIf((c.reviewerId===null)!==(c.reviewArtifact===null),'Incomplete review receipt');
 failIf(['running','review','done'].includes(t.status)&&!c.workerId||['review','done'].includes(t.status)&&!c.artifacts.length||t.status==='done'&&!c.reviewerId,'Missing named work or QA evidence');
 if(c.workerAdmission!==undefined){
  failIf(c.workerAdmission!=='openbot-roster'||c.workerRoster!==null&&!rosterReceipt(c.workerRoster,t,c.workerId,'worker',t.role)||c.reviewRoster!==null&&!rosterReceipt(c.reviewRoster,t,c.reviewerId,'reviewer',t.role==='qa'?'elif':'qa'),'Invalid roster admission record');
  failIf((c.workerId===null)!==(c.workerRoster===null)||(c.reviewerId===null)!==(c.reviewRoster===null),'Missing roster admission');
 }
 failIf(['queued','running','review'].includes(t.status)&&c.reviewerId!==null||t.status==='queued'&&(c.workerId!==null||c.artifacts.length!==0)||t.status==='running'&&c.artifacts.length!==0,'Stale operations receipt');
};
const clean=(x,max=240)=>typeof x==='string'&&x.length>0&&x.length<=max&&!/[\r\n\u0000]/.test(x);
const clone=x=>JSON.parse(JSON.stringify(x));
const hex=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const stateDigest=s=>hex(canonical({version:s.version,projects:s.projects,maxActive:s.maxActive,tasks:s.tasks}));
function failIf(test,msg){if(test)throw new Error(msg)}
function nowIso(){return new Date().toISOString()}
function byId(state,id){const t=state.tasks.find(t=>t.id===id);failIf(!t,'Unknown task '+id);return t}
function append(s,event,actor,taskId,detail,when=nowIso()){
  failIf(!clean(event,50)||!clean(actor,80)||!clean(detail,240),'Invalid audit event');
  const body={seq:s.audit.length+1,when,event,actor,taskId,detail,prev:s.audit.at(-1)?.hash??'genesis',stateDigest:stateDigest(s)};
  s.audit.push({...body,hash:hex(body)});
}
export function verifyAudit(s){
  if(!Array.isArray(s?.audit)||!s.audit.length)return false;
  let last='genesis',sealed=false;
  for(let i=0;i<s.audit.length;i++){
    if(!s.audit[i]||typeof s.audit[i]!=='object')return false;
    const {hash,...body}=s.audit[i];
    if(body.seq!==i+1||body.prev!==last||hex(body)!==hash)return false;
    if(Object.hasOwn(body,'stateDigest')){
      if(typeof body.stateDigest!=='string'||! /^[a-f0-9]{64}$/.test(body.stateDigest))return false;
      sealed=true;
    }else if(sealed)return false;
    last=hash;
  }
  if(s.version===2)return sealed&&s.audit.at(-1).stateDigest===stateDigest(s);
  return s.version===1&&!sealed;
}
function validateTask(t,projects){
  failIf(!isId(t.id)||!projects.includes(t.project)||!clean(t.title,180)||!Object.hasOwn(ROLES,t.role)||!ROLES[t.role].kinds.includes(t.kind),'Invalid scoped task');
  failIf(!PRIORITY.includes(t.priority)||!tasksRisk.includes(t.risk)||!statuses.includes(t.status),'Invalid task status/risk');
  failIf(!Array.isArray(t.depends)||t.depends.some(x=>!isId(x))||new Set(t.depends).size!==t.depends.length,'Invalid dependencies');
  failIf(!Array.isArray(t.resources)||t.resources.some(x=>!isId(x))||new Set(t.resources).size!==t.resources.length,'Invalid resource scope');
  failIf(typeof t.reviewRequired!=='boolean','Missing review requirement');
  failIf(t.risk==='decision'&&t.status!=='awaiting_owner','Owner decision cannot be executed by this queue');
  failIf(!Array.isArray(t.evidence)||t.evidence.some(e=>!clean(e,240)),'Invalid evidence');
  failIf(['review','done'].includes(t.status)&&!t.evidence.length,'Review/done without evidence');
  failIf(t.status==='review'&&!t.reviewRequired,'Unexpected review state');
  failIf(t.status!=='blocked'&&t.blocker!==null,'Stale blocker');
  failIf(t.status==='blocked'&&!clean(t.blocker),'Missing blocker');
  validateContract(t);
}
export function init(projects,{maxActive=2}={}){
  failIf(!Array.isArray(projects)||!projects.length||projects.some(x=>!isId(x))||new Set(projects).size!==projects.length,'Invalid project scope');
  failIf(!Number.isInteger(maxActive)||maxActive<1||maxActive>4,'Invalid max active');
  const s={version:2,projects:[...projects],maxActive,tasks:[],audit:[]};
  append(s,'init','elif',null,'Local queue initialized; no external executor');
  return s;
}
export function validate(s){
  failIf(![1,2].includes(s?.version)||!Array.isArray(s?.tasks)||!Array.isArray(s?.audit)||!Array.isArray(s?.projects)||!s.projects.length||!verifyAudit(s),'Invalid state or audit');
  failIf(!Number.isInteger(s.maxActive)||s.maxActive<1||s.maxActive>4||s.projects.some(x=>!isId(x))||new Set(s.projects).size!==s.projects.length,'Invalid state policy');
  const ids=new Set(s.tasks.map(t=>t.id));failIf(ids.size!==s.tasks.length,'Duplicate task');
  for(const t of s.tasks){validateTask(t,s.projects);failIf(t.depends.some(d=>!ids.has(d)||d===t.id),'Unknown dependency')}
  const visit=(id,stack=new Set())=>{
    failIf(stack.has(id),'Dependency cycle');
    const next=new Set(stack);next.add(id);
    for(const d of byId(s,id).depends)visit(d,next)
  };
  for(const t of s.tasks)visit(t.id);
  const active=s.tasks.filter(t=>t.status==='running');
  failIf(active.length>s.maxActive,'Active work cap exceeded');
  const locked=new Set();
  for(const t of s.tasks.filter(t=>['running','review','done'].includes(t.status))){
    failIf(t.depends.some(d=>byId(s,d).status!=='done'),'Unfinished dependency');
    if(t.status!=='done')for(const resource of t.resources){
      failIf(locked.has(resource),'Overlapping resource lock');locked.add(resource);
    }
  }
  return true;
}
export function sealState(state){
  validate(state);
  if(state.version===2)return clone(state);
  const s=clone(state);s.version=2;
  append(s,'seal','elif',null,'Legacy state verified; snapshot sealed');
  validate(s);return s;
}
function writable(state){
  validate(state);
  failIf(state.version!==2,'Legacy state is read-only; seal explicitly before writes');
}
export function addTask(state,raw){
  writable(state);
  const s=clone(state);failIf(s.tasks.some(x=>x.id===raw.id),'Duplicate task');
  const t={id:raw.id,project:raw.project,title:raw.title,role:raw.role,kind:raw.kind,priority:raw.priority,risk:raw.risk??'internal',depends:[...(raw.depends??[])],resources:[...(raw.resources??[])],reviewRequired:raw.reviewRequired??(raw.priority==='P0'||raw.kind==='code'||raw.kind==='integration'),status:raw.risk==='decision'?'awaiting_owner':raw.blocked?'blocked':'queued',evidence:[],blocker:raw.blocked??null};
  for(const k of ['requiredSkills','requiredInstalledSkills','requiredReviewerSkills','requiredReviewerInstalledSkills'])if(Object.hasOwn(raw,k)){failIf(!validSkills(raw[k]),'Invalid explicit skill requirement');t[k]=[...raw[k]];}
  if(Object.hasOwn(raw,'operationsContract')){
    failIf(raw.operationsContract!==true||t.project!=='agent-office'||t.risk!=='internal'||!t.reviewRequired,'Operations contract requires internal HQ task and QA');
    t.requiredSkills??=[];t.requiredInstalledSkills??=[];
    t.operationsContract={version:1,workerId:null,artifacts:[],reviewerId:null,reviewArtifact:null};
    if(Object.hasOwn(raw,'workerAdmission')){
     failIf(raw.workerAdmission!=='openbot-roster','Unknown admission policy');
     Object.assign(t.operationsContract,{workerAdmission:'openbot-roster',workerRoster:null,reviewRoster:null});
    }
  }
  if(Object.hasOwn(raw,'inputArtifacts')){failIf(!t.operationsContract,'Strict task required for input artifacts');t.inputArtifacts=clone(raw.inputArtifacts);}
  failIf((t.priority==='P0'||['code','integration','qa','review'].includes(t.kind))&&t.risk==='internal'&&!t.reviewRequired,'Mandatory independent QA');
  s.tasks.push(t);append(s,'added','elif',t.id,'Task entered: '+t.status);validate(s);return s;
}
export function nextTasks(state){
  validate(state);
  const active=state.tasks.filter(t=>t.status==='running');
  const used=new Set(state.tasks.filter(t=>['running','review'].includes(t.status)).flatMap(t=>t.resources));
  const candidates=state.tasks.filter(t=>t.status==='queued'&&t.risk==='internal'&&t.depends.every(d=>byId(state,d).status==='done')).sort((a,b)=>PRIORITY.indexOf(a.priority)-PRIORITY.indexOf(b.priority)||(a.id<b.id?-1:a.id>b.id?1:0));
  const selected=[];
  for(const t of candidates){
    if(selected.length>=Math.max(0,state.maxActive-active.length))break;
    if(t.resources.some(x=>used.has(x)))continue;
    selected.push(clone(t));t.resources.forEach(x=>used.add(x));
  }
  return selected;
}
export function claim(state,id,role,{workerId,rosterAdmission}={}){
  writable(state);const s=clone(state),t=byId(s,id);
  failIf(role!==t.role,'Role scope mismatch');
  failIf(!nextTasks(s).some(x=>x.id===id),'Not eligible, resource locked, or work cap reached');
  if(t.operationsContract){
    failIf(!actorId(workerId),'Named worker required');
    failIf(s.tasks.some(x=>x.id!==id&&x.status==='running'&&x.operationsContract?.workerId===workerId),'Worker already active');
    if(t.operationsContract.workerAdmission==='openbot-roster'){
      failIf(!rosterReceipt(rosterAdmission,t,workerId,'worker',role)||rosterAdmission.revision!==state.audit.length+':'+state.audit.at(-1).hash||Math.abs(Date.now()-Date.parse(rosterAdmission.observedAt))>30000,'Fresh roster admission required');
      t.operationsContract.workerRoster=clone(rosterAdmission);
    }
    t.operationsContract.workerId=workerId;
  }
  t.status='running';append(s,'claim',role,id,t.operationsContract?'Named worker recorded: '+workerId:'Claimed within scope');validate(s);return s;
}
export function unblock(state,id,reason){
  writable(state);const s=clone(state),t=byId(s,id);
  failIf(t.status!=='blocked'||!clean(reason),'Blocked task and verified readiness evidence required');
  t.status='queued';t.blocker=null;
  if(t.operationsContract){const policy=t.operationsContract.workerAdmission;t.evidence=[];t.operationsContract={version:1,workerId:null,artifacts:[],reviewerId:null,reviewArtifact:null};if(policy==='openbot-roster')Object.assign(t.operationsContract,{workerAdmission:policy,workerRoster:null,reviewRoster:null});}
  append(s,'unblock','elif',id,'Readiness: '+reason.slice(0,210));validate(s);return s;
}
export function block(state,id,role,reason){
  writable(state);const s=clone(state),t=byId(s,id);
  failIf(role!==t.role||!['running','queued'].includes(t.status)||!clean(reason),'Cannot block task');
  t.status='blocked';t.blocker=reason;append(s,'blocked',role,id,reason);validate(s);return s;
}
export function handoff(state,id,role,evidence,{workerId,artifacts}={}){
  writable(state);const s=clone(state),t=byId(s,id);
  failIf(t.role!==role||t.status!=='running'||!Array.isArray(evidence)||!evidence.length||evidence.some(x=>!clean(x)),'Owner and tangible evidence required');
  if(t.operationsContract){
    failIf(workerId!==t.operationsContract.workerId||!Array.isArray(artifacts)||!artifacts.length||artifacts.length>20||artifacts.some(x=>!validReceipt(x)),'Named worker and artifact receipts required');
    t.operationsContract.artifacts=clone(artifacts);
  }
  t.evidence=[...evidence];t.status=t.reviewRequired?'review':'done';
  append(s,'handoff',role,id,t.status==='review'?'Review pending':'Evidence accepted for routine task');
  validate(s);return s;
}
export function review(state,id,role,verdict,reason,{reviewerId,reviewArtifact,rosterAdmission}={}){
  writable(state);const s=clone(state),t=byId(s,id);
  failIf((t.role==='qa'?role!=='elif':role!=='qa')||t.role===role||t.status!=='review'||!['pass','fail'].includes(verdict)||!clean(reason),'Independent QA review required');
  if(t.operationsContract){
    failIf(!actorId(reviewerId)||reviewerId===t.operationsContract.workerId||!validReceipt(reviewArtifact),'Distinct named reviewer and review receipt required');
    failIf(s.tasks.some(x=>x.id!==id&&x.status==='running'&&x.operationsContract?.workerId===reviewerId),'Reviewer is actively assigned');
    if(t.operationsContract.workerAdmission==='openbot-roster'){
      failIf(!rosterReceipt(rosterAdmission,t,reviewerId,'reviewer',role)||rosterAdmission.revision!==state.audit.length+':'+state.audit.at(-1).hash||Math.abs(Date.now()-Date.parse(rosterAdmission.observedAt))>30000,'Fresh reviewer roster admission required');
      t.operationsContract.reviewRoster=clone(rosterAdmission);
    }
    t.operationsContract.reviewerId=reviewerId;t.operationsContract.reviewArtifact=clone(reviewArtifact);
  }
  t.status=verdict==='pass'?'done':'blocked';if(verdict==='fail')t.blocker=reason;else t.evidence.push('QA: '+reason.slice(0,220));
  append(s,'review-'+verdict,role,id,reason);validate(s);return s;
}
export function brief(state){
  validate(state);
  return {projects:[...state.projects],counts:Object.fromEntries(statuses.map(k=>[k,state.tasks.filter(t=>t.status===k).length])),
    next:nextTasks(state).map(({id,project,title,role,priority})=>({id,project,title,role,priority})),
    blocked:state.tasks.filter(t=>t.status==='blocked').map(({id,project,title,blocker})=>({id,project,title,blocker})),
    decisions:state.tasks.filter(t=>t.status==='awaiting_owner'&&t.depends.every(d=>byId(state,d).status==='done')).map(({id,project,title})=>({id,project,title})),
    review:state.tasks.filter(t=>t.status==='review').map(({id,project,title})=>({id,project,title}))};
}
