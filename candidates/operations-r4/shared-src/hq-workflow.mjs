export const HQ_PROJECT='agent-office';
const ORDER={running:0,awaiting_owner:1,blocked:2,review:3,queued:4,done:5};
const states=['running','awaiting_owner','blocked','review','queued','done'];
export function scopePortfolio(raw){
 if(!Array.isArray(raw?.tasks))return null;
 const tasks=raw.tasks.filter(t=>t&&t.project===HQ_PROJECT),ids=new Set(tasks.map(t=>t.id));
 const counts=Object.fromEntries(states.map(s=>[s,tasks.filter(t=>t.status===s).length]));
 const sourceProofs=Array.isArray(raw.proofs)?raw.proofs:[],registry=Array.isArray(raw.proofRegistry?.proofs)?raw.proofRegistry.proofs:[];
 // Scope presentation, but preserve global lock/provider safety signals: an agent
 // working outside HQ must not become falsely idle. Never expose other task titles
 // through the scoped next/project/log lists.
 const externalDependencyStatus=Object.create(null);
 for(const t of tasks)for(const dep of t.depends??[]){if(ids.has(dep))continue;const found=raw.tasks.find(x=>x?.id===dep);if(found&&states.includes(found.status))externalDependencyStatus[dep]=found.status;}
 const next=(Array.isArray(raw.next)?raw.next:[]).filter(t=>t?.project===HQ_PROJECT&&ids.has(t.id));
 const projects=(Array.isArray(raw.projects)?raw.projects:[]).filter(p=>p?.id===HQ_PROJECT);
 const logs=(Array.isArray(raw.logs)?raw.logs:[]).filter(row=>ids.has(row?.taskId));
 const provider=raw.providerEvents, providerEvents=provider&&typeof provider==='object'?{
   status:provider.status,available:provider.available,observedRuns:provider.observedRuns,
   runs:(Array.isArray(provider.runs)?provider.runs:[]).map(r=>ids.has(r?.taskId)?r:{source:r?.source,runId:r?.runId,taskId:r?.taskId,agentId:r?.agentId,phase:r?.phase,phaseAt:r?.phaseAt,observedAt:r?.observedAt,stale:r?.stale}),
   recentEvents:(Array.isArray(provider.recentEvents)?provider.recentEvents:[]).filter(r=>ids.has(r?.taskId))
 }:undefined;
 // Scope is a display projection, NOT an authorization boundary. Opaque cross-
 // project run identifiers and statuses are retained as workload conflict evidence.
 return {source:raw.source,revision:raw.revision,revisionToken:raw.revisionToken,updated:raw.updated,maxActive:raw.maxActive,labels:raw.labels,
   team:raw.team,system:raw.system,memory:raw.memory,telemetry:raw.telemetry?{status:raw.telemetry.status}:undefined,diagnostics:raw.diagnostics,providerEvents,
   tasks,counts,next,projects,logs,externalDependencyStatus,archivedTaskCount:raw.tasks.length-tasks.length,
   proofs:sourceProofs.filter(p=>ids.has(p.taskId)),proofRegistry:{proofs:registry.filter(p=>ids.has(p.taskId)),demos:[]}};
}
export function orderedTasks(tasks,filter='all'){
 return (tasks??[]).filter(t=>filter==='all'||t.status===filter).slice().sort((a,b)=>String(a.priority??'P9').localeCompare(String(b.priority??'P9'))||(ORDER[a.status]??99)-(ORDER[b.status]??99)||String(a.title).localeCompare(String(b.title),'tr'));
}
export function inspectTask(state,presence,id){
 const t=state?.tasks?.find(x=>x.id===id);if(!t)return null;
 const deps=(t.depends??[]).map(id=>{const x=state.tasks.find(v=>v.id===id);const status=x?.status??state.externalDependencyStatus?.[id]??null;return {id,title:x?.title??'External dependency',status,done:status==='done'}});
 const agents=presence?.status==='connected'&&Array.isArray(presence.agents)?presence.agents.filter(a=>a.profile?.relatedTask===t.id):null;
 const raw=[...(state.proofs??[]),...(state.proofRegistry?.proofs??[])],seen=new Set();
 const proofs=raw.filter(p=>p.taskId===t.id&&typeof p.url==='string'&&/^\/(?:proof|studio-proof)\/[A-Za-z0-9_./-]+$/.test(p.url)&&!p.url.split('/').includes('..')&&!seen.has(p.url)&&seen.add(p.url));
 let gate='Kayıtlı durum';if(t.status==='review')gate='Bağımsız QA kabulü bekleniyor';else if(t.status==='done')gate='Kuyrukta tamamlandı';else if(t.status==='awaiting_owner')gate='Kullanıcı kararı bekleniyor';else if(t.status==='blocked')gate='Engel çözülmeli';else if(t.status==='queued')gate=deps.every(d=>d.done)?'Önkoşullar tamam; başlatma ayrıca yetkilendirilir':'Önkoşul kabulü bekleniyor';else if(t.status==='running')gate='Kuyruk aktif; gerçek sağlayıcı durumu ayrı';
 return {task:t,deps,agents,proofs,gate};
}

const compact=(v,n)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
export function handoffDraft(view,recipient){
 if(!view?.task||!recipient?.id||view.task.project!==HQ_PROJECT||view.task.status==='done')return null;
 const boss=recipient.name==='boss',assigned=Array.isArray(view.agents)&&view.agents.some(a=>a.id===recipient.id);
 if(!boss&&!assigned)return null;
 const {task,deps}=view,unmet=deps.filter(d=>!d.done),dependency=unmet.length?unmet.map(d=>compact(d.id,36)).join(', ').slice(0,110):'tamam';
 const limits='Yalnız izinli Ajan HQ kapsamı; dış işlem veya QA onayı verme. Kanıt, engel ve sonraki adımı kısa raporla.';
 let action;
 if(task.status==='review')action='Bağımsız QA için mevcut kanıtı ve eksikleri topla; kendi kendine kabul verme, kodu otomatik değiştirme.';
 else if(task.status==='blocked'||task.status==='awaiting_owner'||unmet.length)action='Sadece engeli veya bekleyen kararı incele; görevi başlatma, kapıyı atlama.';
 else if(task.status==='queued')action='Ön koşulları tekrar kontrol et ve küçük bir uygulama planı öner; yeni görev veya dış çağrı başlatma.';
 else if(task.status==='running')action='Gerçek ilerlemeyi ve doğrulanabilir teslimi kontrol et; tamamlandı iddiası uydurma.';
 else return null;
 return 'Ajan HQ | '+compact(task.id,70)+' | '+compact(task.title,105)+' | '+compact(task.priority,8)+' / '+task.status+'. Önkoşul: '+dependency+'. '+(boss?'Boss koordinasyonu: ':'Ajan görevi: ')+action+' '+limits;
}
