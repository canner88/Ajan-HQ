import {readFileSync,writeFileSync,openSync,closeSync,unlinkSync,renameSync,lstatSync,existsSync,realpathSync} from 'node:fs';
import {dirname,resolve,basename,join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {validate} from './core.mjs';
import {validateProviderEventFile,providerEventView,importProviderEvents,PROVIDER_INPUT_LIMIT} from './v8-events.mjs';
const MAX_FILE=2_000_000,MAX_STATE=5_000_000;
const [stateArg,eventArg,operation,...rest]=process.argv.slice(2);
let fd,lock,tmp;
const fail=(bad,reason)=>{if(bad)throw Error(reason)};
function checkFile(path,limit){
 const s=lstatSync(path);fail(!s.isFile()||s.isSymbolicLink()||s.size>limit,'File not regular or over size limit');
 return JSON.parse(readFileSync(path,'utf8'));
}
async function jsonStdin(){
 let size=0;const chunks=[];
 for await(const ch of process.stdin){const bytes=Buffer.isBuffer(ch)?ch:Buffer.from(ch);size+=bytes.length;fail(size>PROVIDER_INPUT_LIMIT,'Import input too large');chunks.push(bytes)}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
try{
 fail(!stateArg||!eventArg||!['import','brief'].includes(operation)||rest.length,'Use: node src/v8-events-cli.mjs portfolio-state.json v8-events.json import|brief (import reads JSON stdin)');
 const statePath=resolve(stateArg),state=checkFile(statePath,MAX_STATE);validate(state);
 const requested=resolve(eventArg);const path=join(realpathSync(dirname(requested)),basename(requested));
 fail(realpathSync(statePath)===path,'Event file cannot replace queue state');
 // Disallow arbitrary output names. Avoid accidentally replacing observations, source, config or backups.
 fail(basename(path)!=='v8-events.json','Event filename must be v8-events.json');
 lock=path+'.lock';
 const read=()=>existsSync(path)?checkFile(path,MAX_FILE):{version:1,events:[]};
 if(operation==='brief')console.log(JSON.stringify(providerEventView(validateProviderEventFile(read(),state)),null,2));
 else{
  const batch=await jsonStdin();
  fd=openSync(lock,'wx',0o600);
  const next=importProviderEvents(read(),batch,state);
  if(next.added){
   const bytes=JSON.stringify(next.file,null,2)+'\n';fail(Buffer.byteLength(bytes)>MAX_FILE,'Event file exceeds size limit');
   tmp=path+'.tmp-'+randomBytes(8).toString('hex');
   writeFileSync(tmp,bytes,{flag:'wx',mode:0o600});
   renameSync(tmp,path);tmp=undefined;
  }
  console.log(JSON.stringify({added:next.added,duplicates:next.duplicates,total:next.file.events.length,executed:false}));
 }
}catch{console.error('STOP: event input, file, queue or lock invalid; no command executed.');process.exitCode=1}
finally{if(tmp&&existsSync(tmp))unlinkSync(tmp);if(fd!==undefined){closeSync(fd);unlinkSync(lock)}}
