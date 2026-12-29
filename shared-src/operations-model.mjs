const HQ='agent-office',freshMs=120000;
const phaseLabel={idle:'Boşta',thinking:'Düşünüyor',working:'Çalışıyor',waiting:'Bekliyor',done:'Tur bitti',error:'Hata',offline:'Çevrimdışı'};
const severity={scope:0,approval:1,blocked:2,error:3,waiting:4,stale:5,review:6};
const key=r=>r.source+'|'+r.runId;
const recent=(stamp,now)=>Number.isFinite(Date.parse(stamp))&&Date.parse(stamp)<=now+60000&&now-Date.parse(stamp)<=freshMs;
const safeCount=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const display=v=>typeof v==='string'&&v.length>0?v:null;
export function buildOperations(data,presence,now=Date.now()){
 const tasks=(data?.tasks??[]).filter(t=>t.project===HQ),byTask=new Map(tasks.map(t=>[t.id,t]));
 const profiles=presence?.status==='connected'?(presence.agents??[]):[];
 const agents=new Map(profiles.map(a=>[a.id,a]));
 const runs=(data?.providerEvents?.runs??[]).filter(r=>byTask.has(r.taskId)).map(r=>{
  const t=byTask.get(r.taskId),known=!!r.phase&&!r.stale&&recent(r.phaseAt,now);
  const scopeKnown=recent(r.scopeAt,now)&&!!r.observedProject;
  const scope=scopeKnown?(r.observedProject===t.project?'match':'mismatch'):'unknown';
  const a=agents.get(r.agentId);
  return {id:key(r),source:r.source,runId:r.runId,taskId:r.taskId,title:t.title,assignedProject:t.project,
   phase:known?r.phase:'unknown',lastPhase:r.phase??null,stale:!known,scope,observedProject:scopeKnown?r.observedProject:null,scopeAt:scopeKnown?r.scopeAt:null,
   agentId:r.agentId??null,agentName:a?.name??null,model:display(r.model),parentId:r.parentRunId?(r.parentSource??r.source)+'|'+r.parentRunId:null,
   lastAction:display(r.lastAction),lastActionAt:display(r.lastActionAt),tool:display(r.lastTool),observedAt:r.observedAt??null,
   inputTokens:safeCount(r.inputTokens),outputTokens:safeCount(r.outputTokens),cachedInputTokens:safeCount(r.cachedInputTokens)};
 });
 const byRun=new Map(runs.map(r=>[r.id,r]));
 const nodes=runs.map(r=>({...r,children:[]}));
 const treeNodes=new Map(nodes.map(r=>[r.id,r]));
 const roots=[];
 for(const r of nodes){
  let parent=r.parentId,seen=new Set([r.id]),valid=true;
  while(parent&&byRun.has(parent)){if(seen.has(parent)){valid=false;break}seen.add(parent);parent=byRun.get(parent).parentId}
  if(valid&&r.parentId&&treeNodes.has(r.parentId))treeNodes.get(r.parentId).children.push(r);
  else{r.parentUnavailable=!!r.parentId;roots.push(r)}
 }
 const alerts=[];const unique=new Set();
 function alert(kind,id,title,reason,taskId=null,agentId=null){
  const k=kind+'|'+id;if(unique.has(k))return;unique.add(k);
  alerts.push({id:k,kind,title,reason,taskId,agentId})
 }
 for(const t of tasks){
  const unmet=(t.depends??[]).some(id=>byTask.get(id)?.status!=='done');
  if(t.status==='awaiting_owner'&&!unmet)alert('approval',t.id,t.title,'İlerlemeden önce kullanıcı kararı gerekiyor.',t.id);
  else if(t.status==='blocked')alert('blocked',t.id,t.title,t.blocker||'Engel açıklaması kaydedilmemiş.',t.id);
  else if(t.status==='review')alert('review',t.id,t.title,'Bağımsız kanıt incelemesi gerekiyor.',t.id);
 }
 for(const r of runs){
  if(r.scope==='mismatch'&&!r.stale&&['working','thinking','waiting'].includes(r.phase))alert('scope',r.id,r.title,'Atanan proje '+r.assignedProject+'; son bildirilen kapsam '+r.observedProject+'.',r.taskId,r.agentId);
  if(r.phase==='error')alert('error',r.id,r.title,'Sağlayıcı hata bildirdi.',r.taskId,r.agentId);
  if(r.phase==='waiting')alert('waiting',r.id,r.title,'Sağlayıcı bekliyor; nedenini kontrol et.',r.taskId,r.agentId);
  if(r.stale&&byTask.get(r.taskId)?.status==='running'&&['working','thinking','waiting'].includes(r.lastPhase))alert('stale',r.id,r.title,'Son çalışma kaydı eski. Durum bilinmiyor; takılma kesin değil.',r.taskId,r.agentId);
 }
 for(const a of profiles){
  if(a.phase!=='waiting')continue;
  const taskId=byTask.has(a.profile?.relatedTask)?a.profile.relatedTask:null;
  if(runs.some(r=>r.agentId===a.id&&r.phase==='waiting'))continue;
  alert('waiting',a.id,a.name,'OpenBot bekleme kaydı var; bunun onay mı başka bir bekleme mi olduğu bilinmiyor.',taskId,a.id)
 }
 alerts.sort((a,b)=>(severity[a.kind]??99)-(severity[b.kind]??99)||a.title.localeCompare(b.title,'tr'));
 const count=alerts.filter(a=>a.kind!=='review').length;
 return {readonly:true,available:!!data,providerStatus:data?.providerEvents?.status??'not-connected',presenceStatus:presence?.status??'not-configured',roots,runs,alerts,count,phaseLabel,unknownScope:runs.filter(r=>r.scope==='unknown').length};
}
export const alertLabels={scope:'Kapsam uyuşmazlığı',approval:'Onay',blocked:'Engel',error:'Hata',waiting:'Bekleme',stale:'Eski kayıt',review:'QA'};