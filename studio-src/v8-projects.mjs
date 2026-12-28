// Pure project-control model. Project queue state is never modified here.
export const REPOSITORIES=Object.freeze({
 'agent-office':[{name:'OpenBot Agent Office',repo:'canner88/openbot-agent-office',purpose:'Mevcut ofis kaynağı'},{name:'Agent Office',repo:'caneraktandmr-dot/agent-office',purpose:'İş ağacı ve proje yönetimi referansı'}],
 'elif-avatar':[{name:'Humanoit',repo:'caneraktandmr-dot/humanoit',purpose:'Karakter çalışması'},{name:'Ada',repo:'canner88/avatar-ai-v2',purpose:'Masaüstü asistanı'},{name:'Yoldaş',repo:'canner88/yoldas',purpose:'Sesli asistan'}],
 'pack-list':[{name:'Pack List',repo:'canner88/pack-list',purpose:'Sevkiyat uygulaması'}],
 'avatar-pipeline':[{name:'Avatar AI',repo:'canner88/avatar-ai',purpose:'3B üretim hattı'}],
 'ebru-atlasi':[{name:'EbruArtGame',repo:'canner88/EbruArtGame',purpose:'Ebru Atlası kaynak deposu'}],
 'personal-ops':[]
});
const statuses=['queued','running','blocked','review','awaiting_owner','done'];
const priorities=['P0','P1','P2','P3'];
export function projectSummary(data,id){
 if(!Array.isArray(data?.projects)||!data.projects.some(p=>p.id===id)||!Array.isArray(data.tasks))throw Error('Proje kaydı bulunamadı.');
 const tasks=data.tasks.filter(t=>t.project===id);
 const counts=Object.fromEntries(statuses.map(s=>[s,tasks.filter(t=>t.status===s).length]));
 const priority=priorities.find(p=>tasks.some(t=>t.status!=='done'&&t.priority===p))??null;
 const eligible=new Set((data.next??[]).map(t=>t.id));
 return {id,tasks,counts,priority,total:tasks.length,done:counts.done,percent:tasks.length?Math.round(100*counts.done/tasks.length):0,eligible:tasks.filter(t=>eligible.has(t.id)).length};
}
export function dependencyState(data,taskId){
 const task=data.tasks.find(t=>t.id===taskId);
 if(!task)throw Error('Görev kaydı bulunamadı.');
 const deps=(task.depends??[]).map(id=>({id,task:data.tasks.find(t=>t.id===id)??null}));
 const waiting=deps.filter(d=>d.task?.status!=='done');
 return {ready:waiting.length===0,dependencies:deps,waiting,dependents:data.tasks.filter(t=>(t.depends??[]).includes(taskId))};
}
export function projectTimeline(data,id){
 const summary=projectSummary(data,id);
 return summary.tasks.flatMap(t=>(t.history??[]).filter(h=>Number.isFinite(Date.parse(h.when))).map(h=>({taskId:t.id,taskTitle:t.title,when:h.when,event:h.event}))).sort((a,b)=>Date.parse(b.when)-Date.parse(a.when)||a.taskId.localeCompare(b.taskId)).slice(0,48);
}
export function approvalStatus(data,taskId){
 const task=data.tasks.find(t=>t.id===taskId);if(!task)throw Error('Görev kaydı bulunamadı.');
 const deps=dependencyState(data,taskId);
 return {kind:task.status==='review'?'qa':task.status==='awaiting_owner'?'owner':null,ready:deps.ready&&((task.status==='review'&&task.evidenceCount>0)||task.status==='awaiting_owner'),waiting:deps.waiting.map(d=>d.id),evidenceCount:task.evidenceCount??0};
}
export function actionDraft(data,{projectId,taskId,repo,kind,reason}){
 const task=data.tasks.find(t=>t.id===taskId&&t.project===projectId);
 if(!task)throw Error('Proje ve görev eşleşmiyor.');
 if(typeof reason!=='string'||reason.trim().length<4||reason.length>350)throw Error('4–350 karakter arası kısa gerekçe yaz.');
 const supported=['issue','worktree','pull-request','approval'];
 if(!supported.includes(kind))throw Error('Desteklenmeyen taslak.');
 if(kind==='approval'){
  const approval=approvalStatus(data,taskId);
  if(!approval.kind||!approval.ready)throw Error('Kayıtlı QA/karar veya gerekli bağımlılıklar hazır değil.');
  return {schema:1,type:'approval-review-proposal',projectId,taskId,approvalKind:approval.kind,reason:reason.trim(),outcome:'not-decided',applied:false};
 }
 if(!(REPOSITORIES[projectId]??[]).some(r=>r.repo===repo))throw Error('Bu proje için doğrulanmış depo seç.');
 if(!/^[a-z][a-z0-9-]{1,63}$/.test(task.id))throw Error('Geçersiz görev kimliği.');
 if(task.status==='done')throw Error('Tamamlanmış görev için yeni çalışma taslağı üretme.');
 if(kind!=='issue'&&!dependencyState(data,taskId).ready)throw Error('Önce görev bağımlılıkları tamamlanmalı.');
 if(kind!=='issue'&&task.status==='awaiting_owner')throw Error('Önce sahip kararı gerekli.');
 return {schema:1,type:kind==='issue'?'github-issue-proposal':kind==='worktree'?'isolated-worktree-proposal':'github-pull-request-proposal',projectId,taskId,repo,title:task.title, ...(kind!=='issue'?{branchProposal:'office/'+task.id,baseBranch:null}:{}),reason:reason.trim(),requiresUserApproval:true,applied:false};
}
