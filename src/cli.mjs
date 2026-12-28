import {readFileSync,writeFileSync,openSync,closeSync,renameSync,unlinkSync,existsSync,lstatSync,fsyncSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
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
 if(matches.length>1||(matches.length&&(!/^\d+:[a-f0-9]{64}$/.test(expected)||['brief','next','revision','init'].includes(cmd))))throw Error('Invalid expected revision');
 const read=()=>{const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>5_000_000)throw Error('State must be bounded regular file');const s=JSON.parse(readFileSync(path,'utf8'));validate(s);return s};
 if(['brief','next','revision'].includes(cmd)){const s=read();console.log(JSON.stringify(cmd==='brief'?brief(s):cmd==='next'?nextTasks(s):{revision:revision(s)},null,2));}
 else{
   fd=openSync(lock,'wx',0o600);
   writeFileSync(fd,JSON.stringify({owner,pid:process.pid,createdAt:new Date().toISOString()}));fsyncSync(fd);
   let s;
   if(cmd==='init'){if(existsSync(path))throw Error('State exists; not overwritten');s=createPortfolio()}
   else{
     s=read();
     if(expected&&revision(s)!==expected)throw Error('Revision conflict; reread before retry');
     if(cmd==='seal')s=sealState(s);
     else if(cmd==='add')s=addTask(s,JSON.parse(args[0]));
     else if(cmd==='claim')s=claim(s,args[0],args[1]);
     else if(cmd==='unblock')s=unblock(s,args[0],args[1]);
     else if(cmd==='block')s=block(s,args[0],args[1],args[2]);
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
