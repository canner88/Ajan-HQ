// Read-only projection. No new queue, external call, approval or fabricated completion.
const levels={P0:0,P1:1,P2:2,P3:3};
const kinds={provider:'Sağlayıcı sonucu doğrulanmadı',blocked:'Engel',review:'Bağımsız QA',approval:'Kullanıcı kararı'};
const ranks={provider:0,blocked:1,approval:2,review:3};
const number=x=>Number.isSafeInteger(x)&&x>=0?x:null;
export function decisionCenter(portfolio,providers={}){
 const tasks=portfolio.tasks,byId=new Map(tasks.map(t=>[t.id,t])),runs=Array.isArray(providers.runs)?providers.runs:[];
 const latest=new Map();
 for(const r of runs){const old=latest.get(r.taskId);if(!old||String(r.observedAt)>String(old.observedAt))latest.set(r.taskId,r)}
 const cards=[],waiting=[];
 for(const t of tasks){
  const deps=t.depends.filter(id=>byId.get(id)?.status!=='done');
  const run=latest.get(t.id);
  let kind=null;
  if(t.status==='blocked')kind=run&&['done','error'].includes(run.phase)?'provider':'blocked';
  else if(t.status==='review')kind='review';
  else if(t.status==='awaiting_owner'){if(deps.length){waiting.push({taskId:t.id,title:t.title,project:t.project,depends:deps});continue}kind='approval'}
  if(!kind)continue;
  cards.push({id:kind+':'+t.id,taskId:t.id,title:t.title,project:t.project,priority:t.priority,kind,label:kinds[kind],status:t.status,role:t.role,reason:kind==='provider'?'Sağlayıcı turu ve görevin kabulü ayrı; doğrulanmış teslim yok.':kind==='review'?'Bağımsız kanıt incelemesi gerekiyor.':kind==='approval'?'Kullanıcı kararı olmadan işlem yapılamaz.':t.blocker||'Engel nedeni kayıtlı değil.',blocker:t.blocker??null,evidenceCount:t.evidenceCount,depends:deps,lastEvent:t.lastEvent??null,provider:run?{source:run.source,phase:run.phase,stale:!!run.stale,inputTokens:number(run.inputTokens),cachedInputTokens:number(run.cachedInputTokens),outputTokens:number(run.outputTokens)}:null,applied:false});
 }
 cards.sort((a,b)=>(levels[a.priority]??9)-(levels[b.priority]??9)||ranks[a.kind]-ranks[b.kind]||String(a.lastEvent??'').localeCompare(String(b.lastEvent??''))||a.taskId.localeCompare(b.taskId));
 const counts=Object.fromEntries(Object.keys(kinds).map(k=>[k,cards.filter(c=>c.kind===k).length]));
 const measured=runs.filter(r=>number(r.inputTokens)!==null||number(r.outputTokens)!==null);
 const usage=measured.length?{inputTokens:number(providers.usage?.inputTokens),cachedInputTokens:number(providers.usage?.cachedInputTokens),outputTokens:number(providers.usage?.outputTokens),measuredRuns:measured.length,reportedCosts:providers.usage?.reportedCosts??{},partial:measured.length<runs.length}:null;
 return {readonly:true,revision:portfolio.revision,updated:portfolio.updated,cards,waiting,counts,ready:portfolio.next,projects:portfolio.projects,usage,providerStatus:providers.status??'not-connected'};
}
