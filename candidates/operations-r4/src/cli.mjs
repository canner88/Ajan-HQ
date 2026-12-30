import {readFileSync,writeFileSync,openSync,closeSync,renameSync,unlinkSync,existsSync,lstatSync,fsyncSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {receipt,verifyReceipts,invalidCompletedProofs} from './operations-evidence.mjs';
import {resolve} from 'node:path'; import {queueHealth} from './operations-health.mjs'; import {localRoster,checkAdmission,rosterStatus,defaultRosterOptions} from './roster-admission.mjs';
import {createPortfolio} from './seed.mjs';
import {validate,brief,nextTasks,addTask,claim,unblock,block,handoff,review,sealState} from './core.mjs';
const [file,cmd,...rawArgs]=process.argv.slice(2);
const matches=rawArgs.filter(x=>x.startsWith('--expect-revision='));
const args=rawArgs.filter(x=>!x.startsWith('--expect-revision='));
const expected=matches[0]?.slice('--expect-revision='.length);
if(!file||!cmd){console.error('Usage: node src/cli.mjs <state.json> init|brief|next|revision|seal|add|claim|unblock|block|handoff|review');process.exit(2)}
const path=resolve(file),lock=path+'.lock';let fd,temp;const owner=randomUUID();
const revision=s=>s.audit.length+':'+s.audit.at(-1).hash;
try{
 if(matches.length>1||(matches.length&&(!/^\d+:[a-f0-9]{64}$/.test(expected)||['brief','next','revision','init','roster-status','health-ops'].includes(cmd))))throw Error('Invalid expected revision');
 const read=()=>{const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>5_000_000)throw Error('State must be bounded regular file');const s=JSON.parse(readFileSync(path,'utf8'));validate(s);return s};
 if(cmd==='health-ops'){const s=read();console.log(JSON.stringify(queueHealth(path,s),null,2));}
 else if(cmd==='roster-status'){if(args.length!==1)throw Error('Explicit local HQ installation directory required');const s=read();const view=rosterStatus(s,localRoster(s,defaultRosterOptions(args[0]))),bad=invalidCompletedProofs(path,s);const health=queueHealth(path,s);view.operationsBlocked=bad.length>0||health.lock.status!=='absent'||health.uncertain.length>0||health.attemptDirectory==='unavailable';if(view.operationsBlocked){view.proposals=[];view.hq.ready=0;}view.invalidCompletedProofs=bad;console.log(JSON.stringify(view,null,2));}
 else if(['brief','next','revision'].includes(cmd)){const s=read(),invalid=invalidCompletedProofs(path,s);if(cmd==='next'&&invalid.length)throw Error('Completed proof missing or changed; restore matching artifact before work');const view=cmd==='brief'?{...brief(s),...(invalid.length?{next:[],invalidCompletedProofs:invalid,operationsBlocked:true}:{invalidCompletedProofs:[],operationsBlocked:false})}:cmd==='next'?nextTasks(s):{revision:revision(s)};console.log(JSON.stringify(view,null,2));}
 else{
   fd=openSync(lock,'wx',0o600);
   writeFileSync(fd,JSON.stringify({owner,pid:process.pid,createdAt:new Date().toISOString()}));fsyncSync(fd);
   let s;
   if(cmd==='init'){if(existsSync(path))throw Error('State exists; not overwritten');s=createPortfolio()}
   else{
     s=read();if(invalidCompletedProofs(path,s).length)throw Error('Completed proof missing or changed; restore matching artifact before work');
     if(expected&&revision(s)!==expected)throw Error('Revision conflict; reread before retry');
     if(cmd==='seal')s=sealState(s);
     else if(cmd==='add'){const raw=JSON.parse(args[0]);if(raw.project==='agent-office'&&(raw.risk??'internal')==='internal'&&raw.operationsContract!==true)throw Error('New HQ internal work requires a named operations contract');if(raw.operationsContract===true&&!expected)throw Error('Expected revision is mandatory for strict operations');
       if(Object.hasOwn(raw,'inputFiles')){if(!raw.operationsContract||!Array.isArray(raw.inputFiles)||!raw.inputFiles.length||raw.inputFiles.length>10||Object.hasOwn(raw,'inputArtifacts'))throw Error('Invalid input file list');raw.inputArtifacts=raw.inputFiles.map(name=>receipt(path,raw.id,name));delete raw.inputFiles;}
       else if(Object.hasOwn(raw,'inputArtifacts'))throw Error('Use inputFiles; hashes must be measured');
       s=addTask(s,raw);}
     else if(cmd==='claim-roster'){
       const t=s.tasks.find(t=>t.id===args[0]);
       if(!expected||args.length!==4||t?.operationsContract?.workerAdmission!=='openbot-roster')throw Error('Roster task, revision, worker identity and installation directory required');
       if(t.inputArtifacts&&!verifyReceipts(path,t.id,t.inputArtifacts))throw Error('Required handoff input missing or changed');
       const health=queueHealth(path,s);if(health.uncertain.length||health.attemptDirectory==='unavailable')throw Error('Unresolved provider receipt; reconcile before new assignment');const snapshot=localRoster(s,defaultRosterOptions(args[3])),gate=checkAdmission(s,snapshot,{taskId:args[0],agentId:args[2]});
       if(!gate.eligible)throw Error(gate.reason);
       s=claim(s,args[0],args[1],{workerId:args[2],rosterAdmission:gate.receipt});
     }
     else if(cmd==='claim-verified'){
       if(!expected||args.length!==3||!s.tasks.find(t=>t.id===args[0])?.operationsContract)throw Error('Strict task, revision and worker ID required');
       const t=s.tasks.find(t=>t.id===args[0]);if(t.inputArtifacts&&!verifyReceipts(path,t.id,t.inputArtifacts))throw Error('Required handoff input missing or changed');
       s=claim(s,args[0],args[1],{workerId:args[2]});
     }
     else if(cmd==='handoff-verified'){
       if(!expected||args.length<5||args.length>24||!s.tasks.find(t=>t.id===args[0])?.operationsContract)throw Error('Strict task, revision, worker ID, summary and artifact names required');
       const artifacts=args.slice(4).map(file=>receipt(path,args[0],file));
       s=handoff(s,args[0],args[1],[args[3]],{workerId:args[2],artifacts});
     }
     else if(cmd==='review-roster'){
       const t=s.tasks.find(t=>t.id===args[0]);
       if(!expected||args.length!==7||t?.operationsContract?.workerAdmission!=='openbot-roster')throw Error('Roster task, revision, QA identity, verdict, reason, evidence and installation directory required');
       const snapshot=localRoster(s,defaultRosterOptions(args[6])),gate=checkAdmission(s,snapshot,{taskId:args[0],agentId:args[2],mode:'reviewer'});
       if(!gate.eligible)throw Error(gate.reason);
       const reviewArtifact=receipt(path,args[0],args[5]);
       if(args[3]==='pass'&&!verifyReceipts(path,args[0],t.operationsContract.artifacts))throw Error('Work artifact missing or modified; cannot pass');
       s=review(s,args[0],args[1],args[3],args[4],{reviewerId:args[2],reviewArtifact,rosterAdmission:gate.receipt});
     }
     else if(cmd==='review-verified'){
       const t=s.tasks.find(t=>t.id===args[0]);
       if(!expected||args.length!==6||!t?.operationsContract)throw Error('Strict task, revision, reviewer ID, verdict, reason and QA artifact required');
       const reviewArtifact=receipt(path,args[0],args[5]);
       if(args[3]==='pass'&&!verifyReceipts(path,args[0],t.operationsContract.artifacts))throw Error('Work artifact missing or modified; cannot pass');
       s=review(s,args[0],args[1],args[3],args[4],{reviewerId:args[2],reviewArtifact});
     }
     else if(cmd==='claim')s=claim(s,args[0],args[1]);
     else if(cmd==='unblock'){if(s.tasks.find(t=>t.id===args[0])?.operationsContract&&!expected)throw Error('Expected revision is mandatory');s=unblock(s,args[0],args[1]);}
     else if(cmd==='block'){if(s.tasks.find(t=>t.id===args[0])?.operationsContract)throw Error('Use block-verified for a named task');s=block(s,args[0],args[1],args[2]);}
     else if(cmd==='block-verified'){const t=s.tasks.find(t=>t.id===args[0]);if(!expected||args.length!==4||!t?.operationsContract||t.status!=='running'||t.operationsContract.workerId!==args[2])throw Error('Named running worker and revision required');s=block(s,args[0],args[1],args[3]);}
     else if(cmd==='handoff')s=handoff(s,args[0],args[1],args.slice(2));
     else if(cmd==='review')s=review(s,args[0],args[1],args[2],args[3]);
     else throw Error('Unknown operation; external approvals cannot execute from this queue');
   }
   validate(s);const bytes=JSON.stringify(s,null,2)+'\n';if(Buffer.byteLength(bytes)>5_000_000)throw Error('State exceeds file limit');
   temp=path+'.tmp-'+owner;const target=openSync(temp,'wx',0o600);
   try{writeFileSync(target,bytes);fsyncSync(target)}finally{closeSync(target)}
   renameSync(temp,path);temp=undefined;
   console.log(JSON.stringify(brief(s),null,2));
 }
}catch(e){console.error('STOP: '+e.message);process.exitCode=1}
finally{
 if(temp&&existsSync(temp))try{unlinkSync(temp)}catch{}
 if(fd!==undefined){closeSync(fd);try{const current=JSON.parse(readFileSync(lock,'utf8'));if(current.owner===owner)unlinkSync(lock)}catch{}}
}
