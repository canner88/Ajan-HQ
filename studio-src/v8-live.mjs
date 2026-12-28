// Elif Ops: distinguish an observed run from the planned queue state.
const phaseStatus={working:'running',thinking:'review',waiting:'awaiting_owner',done:'done',error:'blocked',idle:'queued',offline:'queued',running:'running',completed:'done'};
const phaseLabels={working:'Çalışıyor',thinking:'Düşünüyor',waiting:'Onay bekliyor',done:'Bitti',error:'Hata',idle:'Boşta',offline:'Çevrimdışı',running:'Çalışıyor',completed:'Bitti'};
export function observationForTask(data,id,now=Date.now()){
 const records=[...(data?.telemetry?.runs??[]),...(data?.providerEvents?.runs??[])].filter(x=>x.taskId===id&&Number.isFinite(Date.parse(x.observedAt)));
 records.sort((a,b)=>Number(a.source==='manual-test')-Number(b.source==='manual-test')||Date.parse(b.observedAt)-Date.parse(a.observedAt));
 const r=records[0];if(!r)return null;
 const phase=r.phase??r.status;const stale=!!r.stale||now-Date.parse(r.observedAt)>120000;
 return {source:r.source,runId:r.runId,taskId:id,observedAt:r.observedAt,phase,stale,test:r.source==='manual-test',label:phaseLabels[phase]??'Durum bilinmiyor',pose:phaseStatus[phase]??null};
}
export function workstationState(data,task,now=Date.now()){
 const obs=observationForTask(data,task.id,now);
 const visual=obs&&!obs.stale&&!obs.test&&obs.pose?obs.pose:task.status;
 return {queue:task.status,visual,observed:obs,fresh:!!(obs&&!obs.stale&&!obs.test),label:obs?(obs.test?'TEST · ':obs.stale?'ESKİ · ':'GÖZLEM · ')+obs.label:'KUYRUK · '+task.status};
}
