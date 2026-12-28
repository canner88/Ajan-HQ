import {createHash,randomUUID} from 'node:crypto';
import {openSync,writeFileSync,readFileSync,closeSync,fsyncSync,lstatSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {validate} from './core.mjs';
const fail=(x,m)=>{if(x)throw Error(m)};
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,79}$/.test(x);
const hash=x=>createHash('sha256').update(x).digest('hex');
export const revision=s=>s.audit.length+':'+s.audit.at(-1).hash;
function exclusive(path,body){const fd=openSync(path,'wx',0o600);try{writeFileSync(fd,JSON.stringify(body,null,2)+'\n');fsyncSync(fd)}finally{closeSync(fd)}}
function read(path){const st=lstatSync(path);fail(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>100000,'Invalid receipt file');return JSON.parse(readFileSync(path,'utf8'))}
function safeDir(dir){const st=lstatSync(dir);fail(!st.isDirectory()||st.isSymbolicLink(),'Receipt directory invalid')}
export function reserve({dir,state,taskId,expected,provider,request}){
 safeDir(dir);validate(state);fail(state.version!==2||revision(state)!==expected,'Queue version or revision conflict');
 fail(!id(taskId)||provider!=='codex-cli'||typeof request!=='string'||request.length>4000,'Invalid scope');
 const task=state.tasks.find(t=>t.id===taskId);
 fail(!task||task.status!=='running'||task.risk!=='internal'||!task.reviewRequired,'Claimed QA-required internal task only');
 const attempt={version:1,taskId,attemptId:randomUUID(),provider,queueRevision:expected,requestHash:hash(request),createdAt:new Date().toISOString(),status:'attempted-unconfirmed'};
 // One immutable marker per task. Existing marker, including unknown delivery, refuses new dispatch.
 exclusive(join(dir,taskId+'.intent.json'),attempt);return attempt;
}
export function conclude({dir,attempt,status,runId=null,exitCode=null,resultHash=null,eventCount=0}){
 safeDir(dir);fail(!id(attempt?.taskId),'Invalid task');
 const original=read(join(dir,attempt.taskId+'.intent.json'));
 fail(JSON.stringify(original)!==JSON.stringify(attempt),'Intent mismatch');
 fail(!['terminal-observed','failed','delivery-unknown'].includes(status)||!Number.isSafeInteger(eventCount)||eventCount<0||eventCount>10000,'Invalid result');
 fail(runId!==null&&!(typeof runId==='string'&&/^codex-[a-f0-9]{32}$/.test(runId)),'Invalid run alias');
 fail(exitCode!==null&&!Number.isInteger(exitCode),'Invalid exit code');
 fail(resultHash!==null&&!(typeof resultHash==='string'&&/^[a-f0-9]{64}$/.test(resultHash)),'Invalid result hash');
 fail(status==='terminal-observed'&&(exitCode!==0||runId===null||resultHash===null),'Missing observed proof');
 const receipt={version:1,taskId:attempt.taskId,attemptId:attempt.attemptId,status,runId,exitCode,resultHash,eventCount,recordedAt:new Date().toISOString(),qa:false};
 exclusive(join(dir,attempt.taskId+'.result.json'),receipt);return receipt;
}
export function inspectAttempt(dir,taskId){
 safeDir(dir);fail(!id(taskId),'Invalid task');let intent;
 try{intent=read(join(dir,taskId+'.intent.json'))}catch(e){if(e.code==='ENOENT')return {status:'not-attempted'};throw e}
 let result;try{result=read(join(dir,taskId+'.result.json'))}catch(e){if(e.code==='ENOENT')return {status:'delivery-unknown',attemptId:intent.attemptId,retry:false};throw e}
 fail(result.taskId!==taskId||result.attemptId!==intent.attemptId,'Receipt mismatch');return {...result,retry:false}
}
export function reserveFromQueue({queue,dir,taskId,expected,provider,request}){
 const lock=queue+'.lock',fd=openSync(lock,'wx',0o600),owner=randomUUID();
 try{
  writeFileSync(fd,JSON.stringify({owner,pid:process.pid,createdAt:new Date().toISOString()}));fsyncSync(fd);
  const st=lstatSync(queue);fail(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>5000000,'Invalid queue file');
  return reserve({dir,state:JSON.parse(readFileSync(queue,'utf8')),taskId,expected,provider,request});
 }finally{closeSync(fd);try{if(JSON.parse(readFileSync(lock,'utf8')).owner===owner)unlinkSync(lock)}catch{}}
}
