// Explicit read-only OpenBot projection -> local Elif V9 event ledger.
// No messages, agent profiles, prompts, titles, API tokens or private transcript fields are queried.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const ok=(x,m)=>{if(!x)throw Error(m)};
const agentOK=x=>typeof x==='string'&&/^agent-[A-Za-z0-9_-]{2,120}$/.test(x);
const taskOK=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,79}$/.test(x);
const sha=x=>createHash('sha256').update(x).digest('hex');
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
const strictDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(x)&&date(x)?.slice(0,19)===x.slice(0,19);
function readJson(p,max=2_000_000){const s=fs.lstatSync(p);ok(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.size<=max,'Normal ve sinirli dosya gerekli.');return JSON.parse(fs.readFileSync(p,'utf8'))}
export function validateConfig(cfg,state){
 ok(cfg?.version===1&&Array.isArray(cfg.mappings)&&cfg.mappings.length>0&&cfg.mappings.length<=20,'1-20 acik ajan/gorev eslestirmesi gerekli.');
 const seen=new Set(),tasks=new Set();
 for(const m of cfg.mappings){ok(m&&agentOK(m.agentId)&&taskOK(m.taskId)&&state.tasks.some(t=>t.id===m.taskId)&&strictDate(m.notBefore),'Eslestirme, gorev veya baslangic zamani gecersiz.');ok(!seen.has(m.agentId)&&!tasks.has(m.taskId),'Her ajan ve gorev tek eslestirme kullanmali.');seen.add(m.agentId);tasks.add(m.taskId)}
 return cfg.mappings.map(({agentId,taskId,notBefore})=>({agentId,taskId,notBefore:date(notBefore)}))
}
const SQL=`
SELECT a.agent_id AS agent_id,
 (SELECT t.status FROM projection_turns t JOIN projection_threads th ON th.thread_id=t.thread_id WHERE th.agent_id=a.agent_id ORDER BY t.started_at DESC, th.thread_id DESC LIMIT 1) AS turn_status,
 (SELECT t.started_at FROM projection_turns t JOIN projection_threads th ON th.thread_id=t.thread_id WHERE th.agent_id=a.agent_id ORDER BY t.started_at DESC, th.thread_id DESC LIMIT 1) AS started_at,
 (SELECT th.thread_id FROM projection_turns t JOIN projection_threads th ON th.thread_id=t.thread_id WHERE th.agent_id=a.agent_id ORDER BY t.started_at DESC, th.thread_id DESC LIMIT 1) AS thread_id,
 (SELECT COUNT(*) FROM agent_waits w WHERE w.agent_id=a.agent_id AND w.woken_at IS NULL) AS waits
FROM projection_agents a WHERE a.agent_id=?
`;
export function readSnapshot(dbPath,mappings,now=Date.now()){
 // Only explicit regular DB file; no directory searches or copying.
 const f=path.resolve(dbPath),s=fs.lstatSync(f);ok(s.isFile()&&!s.isSymbolicLink(),'Acikca secilmis normal SQLite dosyasi gerekli.');
 const db=new DatabaseSync(f,{readOnly:true,timeout:1500});
 try{db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF;');
  const query=db.prepare(SQL),out=[];
  for(const m of mappings){
   ok(agentOK(m.agentId),'Ajan kimligi gecersiz.');
   const row=query.get(m.agentId);if(!row)continue;
   const started=date(row.started_at);if(!started||Date.parse(started)<Date.parse(m.notBefore)||Date.parse(started)>now+60000||typeof row.thread_id!=='string'||row.thread_id.length>200)continue;
   const status=String(row.turn_status??'');
   // Unknown statuses are not guessed. A recorded wait counts only for the selected latest turn.
   let phase=status==='running'?(Number(row.waits)>0?'waiting':'working'):['failed','interrupted'].includes(status)?'error':['completed','finished','succeeded'].includes(status)?'done':null;
   if(!phase)continue;
   const runId='openbot-'+sha(m.agentId+'|'+row.thread_id+'|'+started+'|'+m.taskId).slice(0,32);
   out.push({runId,taskId:m.taskId,phase,startedAt:started});
  }
  return out;
 }finally{db.close()}
}
const kinds={working:'start',waiting:'wait',done:'finish',error:'failure'};
export function nextEvents(snapshots,ledger,now=Date.now()){
 const result=[];const when=new Date(now).toISOString();
 for(const s of snapshots){
  const rows=ledger.events.filter(e=>e.source==='openbot'&&e.runId===s.runId).sort((a,b)=>a.sequence-b.sequence);
  const old=rows.at(-1);
  // A historical completed run observed on first connection is not made a fresh active event.
  if(!old&&['done','error'].includes(s.phase))continue;
  // Never reopen a terminal run by a stale DB row. A new turn yields a new run id.
  if(old&&['done','error'].includes(old.phase))continue;
  if(old?.phase===s.phase&&now-Date.parse(old.observedAt)<60000)continue;
  const seq=(old?.sequence??0)+1;
  const event={source:'openbot',eventId:'ob-'+sha(s.runId+'|'+seq+'|'+s.phase).slice(0,32),runId:s.runId,taskId:s.taskId,observedAt:when,sequence:seq,kind:kinds[s.phase]};
  if(s.phase==='error')Object.assign(event,{errorCode:'provider',severity:'moderate'});
  result.push(event);
 }
 return result
}
export async function connectOnce({office,db,config,now=Date.now()}){
 const dir=path.resolve(office),statePath=path.join(dir,'portfolio-state.json'),eventPath=path.join(dir,'v8-events.json');
 const state=readJson(statePath,5_000_000),settings=readJson(path.resolve(config),64_000);
 const {validate}=await import(pathToFileURL(path.join(dir,'src','core.mjs')).href);validate(state);
 const mappings=validateConfig(settings,state),ledger=readJson(eventPath);
 const {validateProviderEventFile}=await import(pathToFileURL(path.join(dir,'src','v8-events.mjs')).href);validateProviderEventFile(ledger,state,now);
 const snapshots=readSnapshot(db,mappings,now),events=nextEvents(snapshots,ledger,now);
 if(events.length){
  const r=spawnSync(process.execPath,[path.join(dir,'src','v8-events-cli.mjs'),statePath,eventPath,'import'],{input:JSON.stringify(events),encoding:'utf8',windowsHide:true,timeout:30000,maxBuffer:1_000_000});
  ok(r.status===0&&!r.error,'Olay defteri kilitli, dolu veya tutarsiz. Otomatik silme yok.');
  const accepted=JSON.parse(r.stdout);ok(accepted.added+accepted.duplicates===events.length,'Olay alimi dogrulanamadi.');
 }
 return {mapped:mappings.length,observed:snapshots.length,added:events.length,phases:Object.fromEntries(['working','waiting','done','error'].map(p=>[p,snapshots.filter(s=>s.phase===p).length])),rawContentRead:false,providerProcessVerified:false,dispatch:false};
}
async function main(){
 const [mode,office,db,config,flag,minutes='60',...rest]=process.argv.slice(2);ok(['--once','--watch'].includes(mode)&&office&&db&&config&&flag==='--accept-read-only-db'&&!rest.length,'Kullanim: --once|--watch V9-klasor OpenBot-db config.json --accept-read-only-db [dakika]');
 ok(mode==='--watch'?/^\d+$/.test(minutes)&&Number(minutes)>=1&&Number(minutes)<=240:minutes==='60','Izleme suresi 1-240 dakika.');
 const lockPath=path.join(path.resolve(office),'openbot-observer.lock');let fd;
 try{fd=fs.openSync(lockPath,'wx',0o600);const until=Date.now()+Number(minutes)*60000;
  do{console.log(JSON.stringify(await connectOnce({office,db,config})));if(mode==='--once')break;await new Promise(r=>setTimeout(r,15000))}while(Date.now()<until)
 }finally{if(fd!==undefined){fs.closeSync(fd);fs.unlinkSync(lockPath)}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{await main()}catch(e){console.error('DURDURULDU: '+(/(eslestir|gecersiz|gerekli|kilitli|dogrulan|Kullanim|su resi)/i.test(e.message)?e.message:'OpenBot semasi, erisim veya durum dogrulanamadi. Ham ayrinti gosterilmedi.'));process.exitCode=1}}
