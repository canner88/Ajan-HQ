import {readFile,lstat,writeFile,rename,unlink} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
export const SOURCE='dot-explicit-lifecycle', TTL=180000;
const phaseSet=new Set(['working','idle','completed','failed']);
const nameSafe=v=>typeof v==='string'&&v.length<=100&&v.trim().length>0&&!/[\p{Cc}\p{Cf}]/u.test(v);
const modelSafe=v=>typeof v==='string'&&/^agent-model-(0[1-9]|1[0-9]|20)$/.test(v);
const root=phase=>({id:'dot-elif',name:'Elif',phase,role:'Koordinatör'});
const offline=(status='unavailable',observedAt=null)=>({source:SOURCE,status,observedAt,coordinator:root('idle'),agents:[],dispatch:false});
export function validateSnapshot(raw,now=Date.now()){
 if(!raw||raw.source!==SOURCE||raw.dispatch!==false||typeof raw.observedAt!=='string')return offline();
 const at=Date.parse(raw.observedAt);
 if(!Number.isFinite(at)||at>now+5000)return offline();
 if(now-at>TTL)return offline('stale',raw.observedAt);
 if(!['idle','working'].includes(raw.coordinator?.phase)||!Array.isArray(raw.agents)||raw.agents.length>12)return offline();
 const seen=new Set(),agents=[];
 for(const item of raw.agents){
  if(!item||!(/^[a-f0-9]{24}$/).test(item.id)||seen.has(item.id)||!nameSafe(item.name)||!nameSafe(item.role)||!nameSafe(item.task)||!phaseSet.has(item.phase)||!modelSafe(item.modelId))return offline();
  seen.add(item.id);agents.push({id:item.id,name:item.name,role:item.role,task:item.task,phase:item.phase,modelId:item.modelId});
 }
 return {source:SOURCE,status:'connected',observedAt:raw.observedAt,coordinator:root(raw.coordinator.phase),agents,dispatch:false};
}
export async function readDotCoordinator(path,now=Date.now()){
 try{const info=await lstat(path);if(!info.isFile()||info.isSymbolicLink()||info.size>32768)return offline();return validateSnapshot(JSON.parse(await readFile(path,'utf8')),now)}catch{return offline()}
}
export async function writeDotCoordinator(path,input,now=Date.now()){
 const payload={source:SOURCE,dispatch:false,observedAt:new Date(now).toISOString(),coordinator:{phase:input?.phase},agents:input?.agents};
 const normalized=validateSnapshot(payload,now);if(normalized.status!=='connected')throw new Error('Invalid lifecycle state');
 const tmp=join(dirname(path),'.dot-coordinator-'+randomUUID()+'.tmp');
 try{await writeFile(tmp,JSON.stringify(normalized,null,2)+'\n',{flag:'wx'});await rename(tmp,path)}finally{await unlink(tmp).catch(()=>{})}
 return normalized;
}