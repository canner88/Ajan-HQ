import {validate,brief,ROLES} from './core.mjs';
const roles=Object.keys(ROLES);
const kinds=['manager','frontend','data','backend','design','qa','docs','devops','marketing','security'];
const colors=['#f0bd74','#62b7d8','#9ea8fa','#58c8a3','#df9dd7','#f2a06c','#a4c6a5','#81a6ef','#f1ce86','#d0a3a4'];
const names=['Elif','Ürün','Araştırma','Yazılım','Tasarım','Kalite','Bilgi','Operasyon','Büyüme','Maliyet'];
const safe=s=>String(s??'').replace(/(?:https?:\/\/|file:\/\/)[^\s]+/gi,'[bağlantı]').replace(/(?:sk-|ghp_|github_pat_|Bearer\s+)[\w.-]+/gi,'[gizli]').replace(/[A-Fa-f0-9]{32,}/g,'[kimlik]').slice(0,180);
const seat=r=>r==='elif'?'director':r;
const labels={queued:'Sırada',blocked:'Bekliyor',running:'Kuyrukta çalışıyor',review:'QA bekliyor',done:'Tamamlandı',awaiting_owner:'Karar bekliyor'};
const events={init:'Kuyruk oluşturuldu',added:'Görev eklendi',claim:'Görev alındı',handoff:'Kanıt teslim edildi',blocked:'Engellendi',unblock:'Engel kaldırıldı','review-pass':'QA onayladı','review-fail':'QA reddetti'};
export function projectState(state){
 validate(state);
 const b=brief(state), tasks=state.tasks.map(t=>({id:t.id,project:t.project,title:safe(t.title),role:t.role,priority:t.priority,status:t.status,depends:t.depends,evidenceCount:t.evidence.length,lastEvent:state.audit.filter(a=>a.taskId===t.id).at(-1)?.when??null,history:state.audit.filter(a=>a.taskId===t.id).slice(-12).map(a=>({when:a.when,event:events[a.event]??'Kayıt'})),blocker:t.status==='blocked'?safe(t.blocker):null}));
 const team=roles.map((r,i)=>({id:seat(r),name:names[i],role:ROLES[r].label,kind:kinds[i],color:colors[i]}));
 const presence=roles.map((r,i)=>{
  const mine=tasks.filter(t=>t.role===r), active=mine.filter(t=>t.status==='running'), review=mine.filter(t=>t.status==='review').length, blocked=mine.filter(t=>t.status==='blocked').length, queued=mine.filter(t=>t.status==='queued').length;
  return {id:seat(r),name:names[i],status:active.length?'work':'rest',task:active.map(t=>t.title).join(' · '),reply:active.length?'':review?review+' QA bekliyor':blocked?blocked+' engelli':queued?queued+' sırada':'Boşta'};
 });
 const logs=state.audit.slice(-30).map(a=>({hook:'Log',agent:seat(roles.includes(a.actor)?a.actor:'elif'),level:'info',severity:'info',text:(events[a.event]??'Kayıt')+(a.taskId?' · '+safe(tasks.find(t=>t.id===a.taskId)?.title):''),when:a.when}));
 const v2Proofs=tasks.some(t=>t.id==='office-queue-bridge'&&t.evidenceCount>0)?[{taskId:'office-queue-bridge',id:'v2-office',title:'Ofis v2 — gerçek Chromium görüntüsü',type:'image',url:'/proof/v2-office'},{taskId:'office-queue-bridge',id:'v2-dashboard',title:'Ofis v2 — gerçek görev panosu',type:'image',url:'/proof/v2-dashboard'},{taskId:'office-queue-bridge',id:'v2-tests',title:'Ofis v2 — Node test çıktısı',type:'text',url:'/proof/v2-tests'}]:[];
 const v3Proofs=tasks.some(t=>t.id==='office-v3-three-loops'&&t.evidenceCount>0)?[{taskId:'office-v3-three-loops',id:'v3-studio',title:'Stüdyo v3 — Chromium görüntüsü',type:'image',url:'/proof/v3-studio'},{taskId:'office-v3-three-loops',id:'v3-kanban',title:'Stüdyo v3 — Kanban görüntüsü',type:'image',url:'/proof/v3-kanban'},{taskId:'office-v3-three-loops',id:'v3-tests',title:'Stüdyo v3 — Test sonuçları',type:'text',url:'/proof/v3-tests'}]:[];
 return {proofs:[...v2Proofs,...v3Proofs],maxActive:state.maxActive,source:'Elif Ops görev kuyruğu — agent çalıştırıcı değil',revision:state.audit.length,updated:state.audit.at(-1)?.when,counts:b.counts,labels,tasks,projects:state.projects.map(id=>({id,total:tasks.filter(t=>t.project===id).length,done:tasks.filter(t=>t.project===id&&t.status==='done').length})),next:b.next.map(t=>({...t,title:safe(t.title)})),team,presence,logs};
}
export function snapshot(p){return {hook:'Snapshot',project:'Elif Ops · Görev kuyruğu',team:p.team,presence:p.presence,logs:p.logs,services:[],severity:{panicAt:'major',sound:'off',feedMin:'info'}}}
