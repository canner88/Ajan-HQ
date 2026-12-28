// Provider status derived from explicit local telemetry, never from a simulated workflow.
export const ACTIVE_PHASES=new Set(['working','thinking','waiting','running']);
const id=/^[a-zA-Z0-9_-]{2,80}$/;
export function liveSummary(data,now=Date.now()){
 const rows=[...(data?.providerEvents?.runs??[]),...(data?.telemetry?.runs??[])];
 const actual=new Map(),tests=new Map();
 for(const run of rows){
  if(!run||!id.test(run.runId??'')||!id.test(run.taskId??'')||!data.tasks?.some(t=>t.id===run.taskId))continue;
  const observed=Date.parse(run.phaseAt??run.observedAt),phase=run.phase??run.status;
  if(!Number.isFinite(observed)||observed>now+60000)continue;
  const target=run.source==='manual-test'?tests:actual;
  const key=run.source+'|'+run.runId;
  const entry={source:run.source,runId:run.runId,taskId:run.taskId,observedAt:new Date(observed).toISOString(),phase,stale:!!run.stale||now-observed>120000};
  const existing=target.get(key);if(!existing||Date.parse(existing.observedAt)<observed)target.set(key,entry);
 }
 const all=[...actual.values()].sort((a,b)=>b.observedAt.localeCompare(a.observedAt));
 const active=all.filter(r=>!r.stale&&ACTIVE_PHASES.has(r.phase));
 return {actual:all,active,activeTasks:[...new Set(active.map(r=>r.taskId))],stale:all.filter(r=>r.stale),tests:[...tests.values()]};
}
export function bridgeCommand(taskId,tasks){
 if(!id.test(taskId)||!tasks?.some(t=>t.id===taskId))throw Error('Kayıtlı görev seçilmeli.');
 return 'node src/v9-provider-cli.mjs portfolio-state.json v8-events.json '+taskId+' --accept-codex-json';
}
