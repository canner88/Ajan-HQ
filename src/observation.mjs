const SOURCES=['codex-cli','claude-code','openbot','manual-test','other-approved'];
const STATUS=['running','waiting','completed','error'];
const token=v=>v===null||v===undefined?null:Number.isSafeInteger(v)&&v>=0&&v<=1e10?v:NaN;
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{2,90}$/.test(v);
export function validateObservation(raw,state,now=Date.now()){
 if(!raw||!id(raw.runId)||!state.tasks.some(t=>t.id===raw.taskId)||!SOURCES.includes(raw.source)||!STATUS.includes(raw.status))throw Error('Invalid observation identity/source');
 if(typeof raw.observedAt!=='string'||!Number.isFinite(Date.parse(raw.observedAt))||Date.parse(raw.observedAt)>now+60_000)throw Error('Invalid observation timestamp');
 const input=token(raw.inputTokens),output=token(raw.outputTokens),cached=token(raw.cachedInputTokens);
 if([input,output,cached].some(Number.isNaN)||cached!==null&&(input===null||cached>input))throw Error('Invalid measured usage');
 const amount=raw.reportedCostMicros===undefined||raw.reportedCostMicros===null?null:raw.reportedCostMicros,currency=amount===null?null:raw.currency;
 if(amount!==null&&(!Number.isSafeInteger(amount)||amount<0||amount>1e12||typeof currency!=='string'||!(/^[A-Z]{3}$/).test(currency)))throw Error('Invalid reported cost');
 if(amount!==null&&raw.costBasis!=='provider-reported')throw Error('Cost must be provider-reported');
 // Deliberately no command, output, private path, free-text or secret fields.
 return {runId:raw.runId,taskId:raw.taskId,source:raw.source,status:raw.status,observedAt:new Date(raw.observedAt).toISOString(),inputTokens:input,outputTokens:output,cachedInputTokens:cached,reportedCostMicros:amount,currency,costBasis:amount===null?null:'provider-reported'};
}
export function validateObservationFile(input,state,now=Date.now()){
 if(!input||input.version!==1||!Array.isArray(input.events)||input.events.length>2000)throw Error('Invalid observation file');
 const events=input.events.map(e=>validateObservation(e,state,now));const keys=new Set();
 for(const e of events){const key=e.source+'|'+e.runId+'|'+e.observedAt;if(keys.has(key))throw Error('Duplicate observation');keys.add(key)}
 return events.sort((a,b)=>a.observedAt.localeCompare(b.observedAt))
}
export function appendObservation(input,raw,state,now=Date.now()){
 const events=validateObservationFile(input,state,now),e=validateObservation(raw,state,now);
 if(events.some(x=>x.source===e.source&&x.runId===e.runId&&x.observedAt===e.observedAt))throw Error('Duplicate observation');
 if(events.length>=2000)throw Error('Observation limit reached; archive explicitly');
 return {version:1,events:[...events,e]}
}
export function observationView(events,now=Date.now()){
 const latest=new Map();for(const e of events){const k=e.source+'|'+e.runId;const prev=latest.get(k);if(!prev||prev.observedAt<=e.observedAt)latest.set(k,e)}
 const runs=[...latest.values()].map(e=>({...e,stale:now-Date.parse(e.observedAt)>120000}));
 const measured=runs.filter(r=>r.inputTokens!==null||r.outputTokens!==null),costs={};
 for(const e of runs)if(e.reportedCostMicros!==null)costs[e.currency]=(costs[e.currency]??0)+e.reportedCostMicros;
 const sum=k=>{const a=runs.filter(e=>e[k]!==null);return a.length?a.reduce((n,e)=>n+e[k],0):null};
 return {available:runs.length>0,observedRuns:runs.length,freshRuns:runs.filter(e=>!e.stale).length,measuredRuns:measured.length,inputTokens:sum('inputTokens'),outputTokens:sum('outputTokens'),cachedInputTokens:sum('cachedInputTokens'),reportedCosts:costs,runs:runs.slice(-100).reverse(),measurementNotice:'Yalnız açıkça kaydedilmiş sağlayıcı ölçümleri; eksik alanlar bilinmiyor.'}
}
