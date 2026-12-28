// Meeting records are human-authored local notes, not authenticated approvals or agent events.
const statusOrder={awaiting_owner:0,blocked:1,review:2,running:3,queued:4,done:5};
const priorities={P0:0,P1:1,P2:2,P3:3};
const limits=Object.freeze({maxRecords:100,maxJSON:128000});
const idPattern=/^[a-z0-9][a-z0-9_-]{0,79}$/i;
export const STORAGE_KEY='elif-studio-v9-human-meetings';
const roleId=r=>r==='elif'?'director':r;
function assertId(v,label){if(typeof v!=='string'||!idPattern.test(v))throw Error(label+' geçersiz.');return v}
function textField(v,label,max,min=1){
 if(typeof v!=='string'||v.length>max||v.trim().length<min||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))throw Error(label+' geçersiz.');
 // Prevent accidental persistence of common credentials; all remaining free text is user-authored.
 if(/(?:\bsk-[\w-]{10,}|\bgh[pousr]_[\w-]{12,}|\bgithub_pat_[\w-]{12,}|\bxox[baprs]-[\w-]{10,}|\bBearer\s+\S{12,}|\bAKIA[A-Z0-9]{16}\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i.test(v))throw Error('Gizli anahtar içerebilecek metin kaydedilmedi.');
 return v.trim();
}
function dateField(v){if(typeof v!=='string'||v.length>32||!Number.isFinite(Date.parse(v)))throw Error('Tarih geçersiz.');return new Date(v).toISOString()}
function unique(v,max,label){
 if(!Array.isArray(v)||v.length>max)throw Error(label+' geçersiz.');
 const list=v.map(x=>assertId(x,label));
 if(new Set(list).size!==list.length)throw Error(label+' tekrar içeriyor.');return list;
}
function keys(o,allowed){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw Error('Bilinmeyen kayıt alanı.')}
export function meetingAgenda(data,projectId){
 if(!(data.projects??[]).some(p=>p.id===projectId))throw Error('Proje kaydı bulunamadı.');
 const tasks=(data.tasks??[]).filter(t=>t.project===projectId);
 const lookup=new Map((data.tasks??[]).map(t=>[t.id,t]));
 const current=tasks.filter(t=>t.status!=='done').sort((a,b)=>(statusOrder[a.status]??9)-(statusOrder[b.status]??9)||(priorities[a.priority]??9)-(priorities[b.priority]??9)||a.id.localeCompare(b.id));
 const dependencyIds=new Set(current.flatMap(t=>t.depends??[]));
 const dependencies=[...dependencyIds].map(id=>lookup.get(id)).filter(Boolean);
 const responsible=new Map();
 for(const t of current)responsible.set(roleId(t.role),{...(responsible.get(roleId(t.role))??{own:0,dependency:0}),own:(responsible.get(roleId(t.role))?.own??0)+1});
 for(const t of dependencies.filter(t=>t.status!=='done'))responsible.set(roleId(t.role),{...(responsible.get(roleId(t.role))??{own:0,dependency:0}),dependency:(responsible.get(roleId(t.role))?.dependency??0)+1});
 const roles=(data.team??[]).filter(r=>responsible.has(r.id)).map(r=>({id:r.id,name:r.name,role:r.role,...responsible.get(r.id)})).sort((a,b)=>b.own-a.own||b.dependency-a.dependency||a.id.localeCompare(b.id));
 const next=new Set((data.next??[]).map(t=>t.id));
 const open=current.map(t=>({...t,waiting:(t.depends??[]).filter(id=>lookup.get(id)?.status!=='done'),eligible:next.has(t.id)}));
 return {projectId,open,completed:tasks.length-current.length,total:tasks.length,roles,dependencies,decisions:open.filter(t=>t.status==='awaiting_owner'),blockers:open.filter(t=>t.status==='blocked'),reviews:open.filter(t=>t.status==='review')};
}
export function delegationHint(data,projectId,taskId,proposedRole){
 const a=meetingAgenda(data,projectId),t=a.open.find(t=>t.id===taskId);
 if(!t)throw Error('Açık proje görevi seç.');
 if(!(data.team??[]).some(r=>r.id===proposedRole))throw Error('Kayıtlı ekip rolü seç.');
 return {taskId,expectedOwner:roleId(t.role),proposedRole,isOwner:roleId(t.role)===proposedRole,relevant:a.roles.some(r=>r.id===proposedRole),waiting:t.waiting,eligible:t.eligible,status:t.status};
}
export function makeMeetingRecord(data,input,{now=new Date().toISOString(),id}={}){
 const p=meetingAgenda(data,input.projectId),participantIds=unique(input.participantIds??[],20,'Davetli rol');
 if(participantIds.some(r=>!(data.team??[]).some(x=>x.id===r)))throw Error('Yalnız kayıtlı rol davet edilebilir.');
 const body={schema:1,id:assertId(id,'Kayıt kimliği'),kind:input.kind,projectId:input.projectId,createdAt:dateField(now),sourceRevision:Number.isSafeInteger(data.revision)&&data.revision>=0?data.revision:null,authorship:'human-entered-unverified',applied:false,participantIds,subject:textField(input.subject,'Konu',140,4),body:textField(input.body,'Not',2000,4),taskId:input.taskId||null,proposedRole:input.proposedRole||null};
 if(body.taskId!==null&&!p.open.some(t=>t.id===body.taskId)&&!(input.kind==='decision-note'&&(data.tasks??[]).some(t=>t.id===body.taskId&&t.project===input.projectId)))throw Error('İlgili proje görevi seç.');
 if(input.kind==='delegation-proposal')delegationHint(data,input.projectId,body.taskId,body.proposedRole);
 else if(body.proposedRole!==null)throw Error('Karar notuna atama rolü eklenemez.');
 return validateRecord(body);
}
export function validateRecord(o){
 keys(o,['schema','id','kind','projectId','createdAt','sourceRevision','authorship','applied','participantIds','subject','body','taskId','proposedRole']);
 if(o.schema!==1||!['decision-note','delegation-proposal'].includes(o.kind)||o.authorship!=='human-entered-unverified'||o.applied!==false)throw Error('Yalnız uygulanmamış insan notları ve atama önerileri kabul edilir.');
 if(o.sourceRevision!==null&&(!Number.isSafeInteger(o.sourceRevision)||o.sourceRevision<0))throw Error('Geçersiz kaynak revizyon.');
 if(o.kind==='delegation-proposal'&&(o.taskId===null||o.proposedRole===null))throw Error('Atama önerisinde görev ve rol gerekli.');
 if(o.kind==='decision-note'&&o.proposedRole!==null)throw Error('Karar notunda atanmış rol olamaz.');
 return {schema:1,id:assertId(o.id,'Kayıt kimliği'),kind:o.kind,projectId:assertId(o.projectId,'Proje'),createdAt:dateField(o.createdAt),sourceRevision:o.sourceRevision,authorship:o.authorship,applied:false,participantIds:unique(o.participantIds,20,'Davetli rol'),subject:textField(o.subject,'Konu',140,4),body:textField(o.body,'Not',2000,4),taskId:o.taskId===null?null:assertId(o.taskId,'Görev'),proposedRole:o.proposedRole===null?null:assertId(o.proposedRole,'Rol')};
}
export function readMeetingArchive(json){
 if(typeof json!=='string'||new TextEncoder().encode(json).length>limits.maxJSON)throw Error('Arşiv 128 KB sınırını aşıyor.');
 let value;try{value=JSON.parse(json)}catch{throw Error('Geçerli JSON arşivi gerekli.')}
 keys(value,['schema','records']);if(value.schema!==1||!Array.isArray(value.records)||value.records.length>limits.maxRecords)throw Error('Geçersiz arşiv şeması.');
 const records=value.records.map(validateRecord);if(new Set(records.map(r=>r.id)).size!==records.length)throw Error('Tekrarlanan kayıt kimliği.');return records;
}
export function writeMeetingArchive(records){
 if(!Array.isArray(records)||records.length>limits.maxRecords)throw Error('Arşiv 100 kayıt sınırını aşıyor.');
 const json=JSON.stringify({schema:1,records:records.map(validateRecord)},null,2);
 readMeetingArchive(json);return json;
}
export function mergeMeetingArchives(existing,incoming){
 const index=new Map();
 // Validate incoming and existing independently, reject internal duplicate IDs too.
 for(const seq of [existing,incoming]){
  const rows=readMeetingArchive(writeMeetingArchive(seq));
  for(const row of rows){
   const old=index.get(row.id);
   if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error('Aynı kimlik farklı içeriğe sahip; içe aktarma yapılmadı.');
   index.set(row.id,row);
  }
 }
 const merged=[...index.values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
 writeMeetingArchive(merged);return merged;
}
