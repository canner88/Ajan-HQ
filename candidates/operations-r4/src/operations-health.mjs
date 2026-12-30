import {lstatSync,readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {validate,nextTasks} from './core.mjs';
import {invalidCompletedProofs} from './operations-evidence.mjs';
import {inspectAttempt} from './provider-attempt.mjs';
export function queueHealth(queue,state,{now=Date.now(),probe=pid=>{try{process.kill(pid,0);return 'pid-exists-not-owner-proof';}catch(e){return e.code==='ESRCH'?'pid-not-found':'pid-status-unknown';}},lateMs=30*60000}={}){
 validate(state);let lock={status:'absent',action:'none'};
 try{const s=lstatSync(queue+'.lock');if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>2048)throw Error('Unsafe lock');
 const v=JSON.parse(readFileSync(queue+'.lock','utf8')),at=Date.parse(v.createdAt);
 if(!Number.isSafeInteger(v.pid)||v.pid<=0||!Number.isFinite(at)||at>now+1000||typeof v.owner!=='string'||!/^[a-f0-9-]{36}$/i.test(v.owner))throw Error('Invalid lock');
 const ageMs=Math.max(0,now-at),pidStatus=probe(v.pid);lock={status:ageMs>lateMs?'old-lock':'held',ageMs,pidStatus,action:'manual-reconciliation-only'};
 }catch(e){if(e.code!=='ENOENT')lock={status:'invalid-or-unreadable',action:'manual-reconciliation-only'};}
 const invalid=invalidCompletedProofs(queue,state),active=state.tasks.filter(t=>t.project==='agent-office'&&t.status==='running').map(t=>{const last=state.audit.filter(e=>e.taskId===t.id).at(-1),stamp=Date.parse(last?.when??'');return {taskId:t.id,ageMs:Number.isFinite(stamp)?Math.max(0,now-stamp):null,attention:Number.isFinite(stamp)&&now-stamp>lateMs?'review-progress-record':'none',automaticRetry:false};});
 const uncertain=[],dir=join(dirname(queue),'provider-attempts');
 let attemptDirectory='missing';
 try{const st=lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Invalid attempt directory');attemptDirectory='present';for(const t of state.tasks.filter(t=>t.project==='agent-office')){try{const a=inspectAttempt(dir,t.id);if(['delivery-unknown','failed','terminal-observed'].includes(a.status)&&t.status!=='done')uncertain.push({taskId:t.id,status:a.status,automaticRetry:false,action:a.status==='terminal-observed'?'verify-output-separately':'manual-reconcile-before-retry'});}catch{uncertain.push({taskId:t.id,status:'invalid-receipt',automaticRetry:false,action:'manual-reconcile-before-retry'});}}}catch(e){if(e.code!=='ENOENT')attemptDirectory='unavailable';}
 return {readOnly:true,dispatch:false,lock,invalidCompletedProofs:invalid,active,attemptDirectory,uncertain,ready:(lock.status==='absent'&&!invalid.length&&!uncertain.length&&attemptDirectory!=='unavailable')?nextTasks(state).filter(t=>t.project==='agent-office').length:0,automaticRecovery:false};
}
