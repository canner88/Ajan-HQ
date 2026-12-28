import {readFileSync,writeFileSync,openSync,closeSync,unlinkSync,renameSync,lstatSync,realpathSync} from 'node:fs';
import {dirname,resolve,basename,join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {validate} from './core.mjs';
import {validateProviderEventFile,importProviderEvents} from './v8-events.mjs';
import {createCodexEventAdapter,parseCodexJsonl} from './v9-provider.mjs';
const fail=(test,why)=>{if(test)throw Error(why)};
const MAX_FILE=2_000_000,MAX_STATE=5_000_000;
function checkFile(path,limit,missing=false){
 let st;try{st=lstatSync(path)}catch(e){if(missing&&e.code==='ENOENT')return undefined;throw e}
 fail(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size>limit,'File must be a bounded regular file');
 return JSON.parse(readFileSync(path,'utf8'));
}
let counts={added:0,duplicates:0},adapter;
try{
 const [stateArg,eventArg,taskId,flag,...extra]=process.argv.slice(2);
 fail(!stateArg||!eventArg||!taskId||flag!=='--accept-codex-json'||(extra.length!==0&&(extra.length!==2||extra[0]!=='--recorded-at')),'Usage');
 const statePath=resolve(stateArg),state=checkFile(statePath,MAX_STATE);validate(state);
 fail(!state.tasks.some(t=>t.id===taskId),'Unknown task');
 const requested=resolve(eventArg),path=join(realpathSync(dirname(requested)),basename(requested)),lock=path+'.lock';
 fail(realpathSync(statePath)===path||basename(path)!=='v8-events.json','Only v8-events.json may be written');
 // Validate existing event file before consuming a real provider stream.
 const read=()=>{const f=checkFile(path,MAX_FILE,true);return f===undefined?{version:1,events:[]}:f};
 validateProviderEventFile(read(),state);
 adapter=createCodexEventAdapter(taskId,{recordedAt:extra[1]??null});
 let replayOnly=false;
 async function append(batch){
  if(!batch.length)return;
  let fd,tmp;
  try{
   for(let attempt=0;attempt<20;attempt++){
    try{fd=openSync(lock,'wx',0o600);break}catch(e){if(e.code!=='EEXIST'||attempt===19)throw e;await new Promise(r=>setTimeout(r,50));}
   }
   const prior=read();const existing=validateProviderEventFile(prior,state);
   const byKey=new Map(existing.map(e=>[e.source+'|'+e.runId+'|'+e.eventId,e]));
   // Receipt time is metadata. Exact replay preserves the original accepted time, never refreshes an old run.
   // The original normalized event (other fields unchanged) still gets checked for conflicts by v8's importer.
   if(batch[0].kind==='join'&&existing.some(e=>e.source==='codex-cli'&&e.runId===batch[0].runId))replayOnly=true;
   const stable=batch.map(e=>{const before=byKey.get(e.source+'|'+e.runId+'|'+e.eventId);
    return before?{...e,observedAt:before.observedAt}:e;});
   // A stored terminal event seals this thread. A replay may re-observe only already-known events.
   const sealed=new Set(existing.filter(e=>e.source==='codex-cli'&&(e.kind==='finish'||e.kind==='failure'&&e.errorCode==='provider'&&e.severity==='major')).map(e=>e.runId));
   for(const e of stable)fail((replayOnly||sealed.has(e.runId))&&!byKey.has(e.source+'|'+e.runId+'|'+e.eventId),'An existing thread cannot accept new events through replay');
   const next=importProviderEvents(prior,stable,state);
   if(next.added){
    const bytes=JSON.stringify(next.file,null,2)+'\n';fail(Buffer.byteLength(bytes)>MAX_FILE,'Event file exceeds limit');
    tmp=path+'.tmp-'+randomBytes(8).toString('hex');
    writeFileSync(tmp,bytes,{flag:'wx',mode:0o600});renameSync(tmp,path);tmp=undefined;
   }
   counts.added+=next.added;counts.duplicates+=next.duplicates;
  }finally{if(tmp)try{unlinkSync(tmp)}catch{}if(fd!==undefined){closeSync(fd);try{unlinkSync(lock)}catch{}}}
 }
 for await(const raw of parseCodexJsonl(process.stdin))await append(adapter.consume(raw));
 const summary=adapter.summary();
 console.log(JSON.stringify({...counts,...summary,executed:false,complete:summary.terminal!==null}));
 // Missing terminal unambiguously means incomplete. Do not manufacture a finished or failed run.
 if(summary.terminal===null||summary.terminal==='failed')process.exitCode=1;
}catch{
 // No raw tokens, prompt, logs, paths, filenames, IDs or tool outputs are printed on failure.
 console.error('STOP: invalid, conflicting, incomplete or locked Codex JSONL import; previously accepted events retained. No agent command executed.');
 console.log(JSON.stringify({...counts,...adapter?.summary(),executed:false,complete:false}));process.exitCode=1;
}
