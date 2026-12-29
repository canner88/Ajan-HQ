export const QUALITY=Object.freeze({light:{fps:18,dpr:.72,shadow:512,shadowMs:1600,nearHz:10,farHz:4,pollMs:15000,shadows:false},eco:{fps:24,dpr:1,shadow:1024,shadowMs:650,nearHz:18,farHz:8,pollMs:10000},normal:{fps:30,dpr:1.15,shadow:1536,shadowMs:320,nearHz:24,farHz:12,pollMs:5000},high:{fps:45,dpr:1.4,shadow:2048,shadowMs:160,nearHz:30,farHz:15,pollMs:3000}});
export function frameDue(now,last,fps){return !Number.isFinite(last)||now-last>=1000/fps-.75}
export function advanceFrame(now,last,fps){const step=1000/fps;if(!Number.isFinite(last)||now-last>step*4)return now;return last+Math.max(1,Math.floor((now-last+.75)/step))*step}
export function motionDue(now,last,near,working,speaking,q){const hz=speaking||near?q.fps:working?q.nearHz:q.farHz;return frameDue(now,last,hz)}
export function statusFingerprint(data,presence){return JSON.stringify([data?.revision??null,data?.providerEvents?.status??null,data?.telemetry?.status??null,(data?.proofRegistry?.proofs??[]).map(p=>[p.taskId,p.url,p.title,p.version]),presence?.status??null,(presence?.agents??[]).map(a=>[a.id,a.name,a.profile?.displayName,a.profile?.identity?.introNameCurrent,a.profile?.identity?.introAsset,a.phase,a.terminalEvent?.id,a.terminalEvent?.kind,a.terminalEvent?.at,a.profile?.providerAssignment,a.profile?.role,a.profile?.task,a.profile?.localSkills?.map(s=>[s.name,s.installed]),a.profile?.voice,a.profile?.avatar,a.profile?.relatedTask,a.profile?.order,a.profile?.rate,a.profile?.pitch,a.profile?.skills?.map(s=>s.name)])])}

// Retain visual identity on a transient outage, but never present cached phases as current.
export function presenceSnapshot(previous,incoming){
 if(incoming?.status==='connected'&&Array.isArray(incoming.agents)&&incoming.agents.every(a=>typeof a?.id==='string'&&typeof a.name==='string'))return incoming;
 const agents=(previous?.agents??[]).map(a=>({...a,phase:'unknown'}));
 return {status:'unavailable',agents,stale:agents.length>0,observedAt:previous?.observedAt??null};
}
export function validPortfolio(data){return !!data&&Array.isArray(data.tasks)&&Number.isInteger(data.revision)&&data.revision>=0}

