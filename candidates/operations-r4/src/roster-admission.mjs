import {readFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {readOpenBotPresence} from './openbot-presence.mjs';
import {validateProviderEventFile,providerEventView} from './v8-events.mjs';
import {projectState} from './office-projection.mjs';
import {providerRunEvidence,activeProviderWorkload} from '../shared-src/office-company-metrics.mjs';
import {organizationAssignment} from '../shared-src/office-organization.mjs';
import {nextTasks,validate} from './core.mjs';
const id=x=>typeof x==='string'&&/^[a-f0-9]{24}$/.test(x);
const txt=x=>typeof x==='string'?x.normalize('NFKC').trim().toLocaleLowerCase('tr-TR'):'';
const setSkills=x=>new Set((Array.isArray(x)?x:[]).map(s=>txt(typeof s==='string'?s:s?.name)).filter(Boolean));
const read=(file,max)=>{const st=lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>max)throw Error('Invalid local roster record');return JSON.parse(readFileSync(file,'utf8'));};
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fresh=(stamp,now)=>Number.isFinite(Date.parse(stamp))&&now-Date.parse(stamp)<=30000&&Date.parse(stamp)<=now+1000;
export function localRoster(state,{profileDir,dbFile,now=Date.now()}){
 validate(state);
 const presence=readOpenBotPresence(dbFile,now);let profiles=[],events=[],profileStatus='unavailable',ledgerStatus='unavailable';
 try{const raw=read(join(profileDir,'agent-assignments.json'),150000);if(raw.version!==1||!Array.isArray(raw.profiles)||raw.profiles.length>200||raw.profiles.some(x=>!id(x?.id))||new Set(raw.profiles.map(x=>x.id)).size!==raw.profiles.length||raw.profiles.some(x=>!txt(x.name))||new Set(raw.profiles.map(x=>txt(x.name))).size!==raw.profiles.length)throw Error('Duplicate or invalid profile');profiles=raw.profiles;profileStatus='valid';}catch{}
 try{events=validateProviderEventFile(read(join(profileDir,'v8-events.json'),1500000),state,now);ledgerStatus='valid';}catch{}
 const map=new Map(profiles.map(x=>[x.id,x])),byId=new Set(),duplicate=new Set();
 for(const a of presence.agents){if(byId.has(a.id))duplicate.add(a.id);byId.add(a.id);}
 const agents=presence.agents.filter(a=>!duplicate.has(a.id)).map(a=>{const p=map.get(a.id);return {...a,profile:p?.name===a.name?p:null};});
 const providerEvents=providerEventView(events,now),p=projectState(state);
 const provider=providerRunEvidence({...p,providerEvents},{now});
 return {source:'openbot-local-db',observedAt:presence.observedAt,status:presence.status,profileStatus,ledgerStatus,duplicateCount:duplicate.size+(presence.agents.length-new Set(presence.agents.map(x=>txt(x.name))).size),truncated:presence.agents.length>=200,agents,provider,dispatch:false};
}
export function checkAdmission(state,snapshot,{taskId,agentId,mode='worker',now=Date.now()}){
 validate(state);const fail=reason=>({eligible:false,reason,dispatch:false,identityAuthenticated:false});
 if(snapshot?.source!=='openbot-local-db'||snapshot.status!=='connected'||snapshot.profileStatus!=='valid'||snapshot.ledgerStatus!=='valid'||snapshot.duplicateCount!==0||snapshot.truncated===true||!fresh(snapshot.observedAt,now))return fail('roster-or-ledger-unavailable');
 if(!id(agentId)||!['worker','reviewer'].includes(mode)||!Array.isArray(snapshot.agents))return fail('invalid-request');
 const task=state.tasks.find(t=>t.id===taskId);if(task?.project!=='agent-office'||!task.operationsContract)return fail('not-strict-hq-task');
 if(mode==='worker'&&!nextTasks(state).some(t=>t.id===taskId)||mode==='reviewer'&&task.status!=='review')return fail('task-not-eligible');
 if(mode==='reviewer'&&task.operationsContract.workerId===agentId)return fail('self-review');
 if(state.tasks.some(t=>t.id!==taskId&&t.status==='running'&&t.operationsContract?.workerId===agentId))return fail('already-assigned');
 const agents=snapshot.agents.filter(a=>a.id===agentId);if(agents.length!==1)return fail('unknown-or-duplicate-agent');
 const a=agents[0],p=a.profile,org=organizationAssignment(a);
 if(!org||p?.id!==agentId||p.name!==a.name||p.providerAssignment!=='applied'||p.dispatch!==false||a.phase!=='idle')return fail('identity-role-or-idle-not-confirmed');
 const role=mode==='reviewer'?(task.role==='qa'?'elif':'qa'):task.role;
 if(!org.queueRoles.includes(role))return fail('role-mismatch');
 const linked=p.relatedTask?state.tasks.find(t=>t.id===p.relatedTask):null;
 if(p.relatedTask&&(!linked||linked.project!=='agent-office'||linkBlocked(linked,task,mode)))return fail('conflicting-task-association');
 const workload=activeProviderWorkload(snapshot.provider,agentId);
 if(workload.conflict||workload.activeAttributedRuns>0||snapshot.provider?.truncated)return fail('provider-busy-conflicting-or-truncated');
 const assigned=setSkills(p.skills),installed=setSkills((Array.isArray(p.localSkills)?p.localSkills:[]).filter(x=>x?.available===true&&x.installed===true));
 if(mode==='worker'&&((task.requiredSkills??[]).some(x=>!assigned.has(txt(x))&&!installed.has(txt(x)))||(task.requiredInstalledSkills??[]).some(x=>!installed.has(txt(x)))))return fail('required-skill-missing');
  if(mode==='reviewer'&&((task.requiredReviewerSkills??[]).some(x=>!assigned.has(txt(x))&&!installed.has(txt(x)))||(task.requiredReviewerInstalledSkills??[]).some(x=>!installed.has(txt(x)))))return fail('required-reviewer-skill-missing');
 if(!assigned.size&&!installed.size)return fail('no-recorded-skill');
 const receipt={source:'openbot-local-db',observedAt:snapshot.observedAt,actorId:agentId,role,mode,taskId,revision:state.audit.length+':'+state.audit.at(-1).hash,identityAuthenticated:false,dispatch:false};
 return {eligible:true,reason:'roster-role-skill-and-idle-matched',receipt:{...receipt,digest:sha(receipt)},providerCoverage:workload.known?'attributed-record':'unknown',identityAuthenticated:false,dispatch:false};
}
function linkBlocked(linked,task,mode){return linked.status!=='done'&&(mode==='reviewer'||linked.id!==task.id);}
export function rosterStatus(state,snapshot,{now=Date.now()}={}){
 const live=snapshot?.status==='connected'&&fresh(snapshot.observedAt,now),agents=snapshot.agents??[];
 const phases={},roles={};let matched=0,applied=0,installed=0;
 for(const a of agents){phases[a.phase]=(phases[a.phase]??0)+1;if(!a.profile)continue;matched++;if(a.profile.providerAssignment==='applied')applied++;installed+=(Array.isArray(a.profile.localSkills)?a.profile.localSkills:[]).filter(x=>x?.available===true&&x.installed===true).length;for(const r of organizationAssignment(a)?.queueRoles??[])roles[r]=(roles[r]??0)+1;}
 const tasks=state.tasks.filter(t=>t.project==='agent-office'),ready=nextTasks(state).filter(t=>t.project==='agent-office'),proposals=[];
 for(const t of ready.filter(t=>t.operationsContract))for(const a of agents){const x=checkAdmission(state,snapshot,{taskId:t.id,agentId:a.id,now});if(x.eligible)proposals.push({taskId:t.id,agentId:a.id,role:t.role,providerCoverage:x.providerCoverage});}
 return {source:'openbot-local-db-read-only',live,profileStatus:snapshot.profileStatus,ledgerStatus:snapshot.ledgerStatus,agents:agents.length,matched,applied,installed,phases,roles,hq:{total:tasks.length,done:tasks.filter(t=>t.status==='done').length,blocked:tasks.filter(t=>t.status==='blocked').length,ready:ready.length,strict:tasks.filter(t=>t.operationsContract).length},proposals,identityAuthenticated:false,dispatch:false};
}
export function defaultRosterOptions(profileDir){if(!process.env.APPDATA)throw Error('OpenBot application directory unavailable');return {profileDir:resolve(profileDir),dbFile:join(process.env.APPDATA,'OpenBot','openbot.db')};}
