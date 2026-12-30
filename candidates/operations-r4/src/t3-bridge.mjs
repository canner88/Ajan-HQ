import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync} from 'node:fs';
import {resolve,join,normalize} from 'node:path';
import {homedir} from 'node:os';
import {execFileSync} from 'node:child_process';
const defaultExe=process.env.HQ_T3_EXECUTABLE || '';
const norm=x=>typeof x==='string'?normalize(resolve(x)).replace(/[\\/]+$/,'').toLowerCase():'';
const str=(x,n=120)=>typeof x==='string'?x.slice(0,n):'';
const num=x=>Number.isSafeInteger(x)&&x>=0?x:0;
export function probeT3(exe=defaultExe){if(!existsSync(exe))return null;try{const j=JSON.parse(execFileSync(exe,['status','--json'],{encoding:'utf8',windowsHide:true,timeout:2800,maxBuffer:16000}));return {serviceInstalled:j.service?.installed===true,version:str(j.service?.installedVersion,25),connectEnabled:j.connect?.enabled===true,connectRevoked:j.connect?.revoked===true,lanEnabled:j.lan?.enabled===true};}catch{return null}}
export function localT3RuntimeUrl(rt){
 if(!rt||!Number.isSafeInteger(rt.port)||rt.port<1024||rt.port>65535)return null;
 const allowed=['127.0.0.1','localhost'];
 if(typeof rt.origin==='string'){
  try{const u=new URL(rt.origin);if(u.protocol!=='http:'||!allowed.includes(u.hostname)||u.port!==String(rt.port)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)return null;}catch{return null}
 }else if(!allowed.includes(rt.host))return null;
 return 'http://127.0.0.1:'+rt.port+'/';
}
export function readT3Bridge({hqRoot,home=homedir(),dbPath=join(home,'.t3','userdata','statev2.sqlite'),probe=()=>probeT3(),now=()=>new Date().toISOString()}={}){
 const base={schema:1,at:now(),observationOnly:true,dispatch:false,source:'T3 local SQLite project/session projection + official CLI status',projects:[],counts:{projects:0,threads:0,activeTurns:0,pendingApproval:0,pendingInput:0},hqLinked:false,service:null,localUrl:null};
 try{if(!existsSync(dbPath))return {...base,available:false,reason:'T3 local database not found'};const db=new DatabaseSync(dbPath,{readOnly:true});try{
  db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=500');
  const rows=db.prepare(`SELECT p.project_id,p.title,p.workspace_root,p.updated_at,COUNT(t.thread_id) AS threads,
  COALESCE(SUM(CASE WHEN s.active_turn_id IS NOT NULL THEN 1 ELSE 0 END),0) AS activeTurns,
  COALESCE(SUM(t.pending_approval_count),0) AS pendingApproval,COALESCE(SUM(t.pending_user_input_count),0) AS pendingInput
  FROM projection_projects p LEFT JOIN projection_threads t ON t.project_id=p.project_id AND t.deleted_at IS NULL AND t.archived_at IS NULL
  LEFT JOIN projection_thread_sessions s ON s.thread_id=t.thread_id
  WHERE p.deleted_at IS NULL AND p.archived_at IS NULL GROUP BY p.project_id,p.title,p.workspace_root,p.updated_at ORDER BY p.title LIMIT 100`).all();
  base.projects=rows.map(r=>{const linked=norm(r.workspace_root)===norm(hqRoot);return {id:str(r.project_id,80),title:str(r.title),hqLinked:linked,threads:num(r.threads),activeTurns:num(r.activeTurns),pendingApproval:num(r.pendingApproval),pendingInput:num(r.pendingInput),lastProjectUpdate:str(r.updated_at,40)}});
  base.hqLinked=base.projects.some(p=>p.hqLinked);base.counts=base.projects.reduce((v,p)=>({projects:v.projects+1,threads:v.threads+p.threads,activeTurns:v.activeTurns+p.activeTurns,pendingApproval:v.pendingApproval+p.pendingApproval,pendingInput:v.pendingInput+p.pendingInput}),base.counts);
 }finally{db.close()}
 try{base.service=probe()}catch{base.service=null}
 try{const rt=JSON.parse(readFileSync(join(home,'.t3','userdata','server-runtime.json'),'utf8'));base.localUrl=localT3RuntimeUrl(rt)}catch{}
 return {...base,available:true};
 }catch{return {...base,available:false,reason:'T3 local projection unavailable'}}
}
