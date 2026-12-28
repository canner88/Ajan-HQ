// Fixed-scope read-only pilot. Never automatically dispatch a second attempt.
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {reserveFromQueue,conclude,revision} from '../src/provider-attempt.mjs';
import {createCodexEventAdapter,parseCodexJsonl} from '../src/v9-provider.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),queue=join(root,'portfolio-state.json'),dir=join(root,'provider-attempts'),input=join(root,'pilot-input'),taskId='hq-physika-manifest';
const sha=x=>createHash('sha256').update(x).digest('hex');
const request='Read ONLY desk.glb and report.json in the current directory. Independently calculate file byte size and SHA256 using a read-only command, compare with report.json exports[0]. Return only the required JSON with file, bytes, sha256, matches. Do not use network tools, write files, inspect other folders, or run other tasks.';
const [exe,approved,...extra]=process.argv.slice(2);
if(!exe||approved!=='--approve-one-readonly-pilot'||extra.length)throw Error('Single explicit pilot approval required');
const current=JSON.parse(readFileSync(queue,'utf8'));
const attempt=reserveFromQueue({queue,dir,taskId,expected:revision(current),provider:'codex-cli',request});
let events=[],answer=null,runId=null,exitCode=null,status='delivery-unknown',errorCategory=null,terminal=null;
const adapter=createCodexEventAdapter(taskId);
try{
 const result=spawnSync(exe,['-a','never','-s','read-only','exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','-C',input,'--json','--output-schema',join(input,'result-schema.json'),request],{cwd:input,encoding:'utf8',timeout:120000,maxBuffer:2_000_000,windowsHide:true});
 exitCode=Number.isInteger(result.status)?result.status:null;
 if(result.error)errorCategory=result.error.code==='ETIMEDOUT'?'timeout':'spawn-or-buffer-failure';
 const diagnostic=(result.stderr??'')+' '+(result.stdout??'');
 if(/quota|usage limit|rate limit|insufficient_quota/i.test(diagnostic))errorCategory='quota-or-rate-limit';
 else if(/not logged in|authentication|unauthorized|invalid token/i.test(diagnostic))errorCategory='authentication';
 for await(const raw of parseCodexJsonl([Buffer.from(result.stdout??'','utf8')])){
  events.push(...adapter.consume(raw));
  if(raw.type==='item.completed'&&raw.item?.type==='agent_message'){
   try{
    const x=JSON.parse(raw.item.text);
    if(Object.keys(x).sort().join(',')==='bytes,file,matches,sha256'&&x.file==='desk.glb'&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&/^[a-f0-9]{64}$/.test(x.sha256)&&typeof x.matches==='boolean')answer=x;
   }catch{}
  }
 }
 ({runId,terminal}=adapter.summary());
 if(terminal==='completed'&&exitCode===0&&answer)status='terminal-observed';
 else if(terminal==='failed')status='failed';
 // Imported safe events only; never persist the raw provider stream.
 let imported=false;
 if(events.length){
  const r=spawnSync(process.execPath,[join(root,'src','v8-events-cli.mjs'),queue,join(root,'v8-events.json'),'import'],{input:JSON.stringify(events),encoding:'utf8',timeout:30000,windowsHide:true,maxBuffer:100000});
  imported=r.status===0;
 }
 if(status==='terminal-observed'){
  const p=join(dir,taskId+'.artifact.json'),bytes=JSON.stringify(answer)+'\n',fd=openSync(p,'wx',0o600);try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
  const receipt=conclude({dir,attempt,status,runId,exitCode,resultHash:sha(bytes),eventCount:imported?events.length:0});
  console.log(JSON.stringify({status:receipt.status,runId,imported,eventCount:receipt.eventCount,usage:events.findLast(e=>e.usage)?.usage??null,qa:false})); 
 }else{
  conclude({dir,attempt,status,runId,exitCode,eventCount:imported?events.length:0});
  console.log(JSON.stringify({status,runId,terminal,exitCode,errorCategory,imported,eventCount:imported?events.length:0,retry:false,qa:false}));process.exitCode=1;
 }
}catch(e){
 try{conclude({dir,attempt,status:'delivery-unknown',runId:adapter.summary().runId,exitCode,eventCount:0})}catch{}
 console.log(JSON.stringify({status:'delivery-unknown',errorCategory:'processing-error',retry:false,qa:false}));process.exitCode=1;
}
