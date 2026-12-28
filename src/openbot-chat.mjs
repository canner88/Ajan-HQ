// Official Local scripts API; credentials never leave this server.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
const alias=id=>createHash('sha256').update(id).digest('hex').slice(0,24);
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const validKey=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
const terminal=new Set(['completed','failed','interrupted','cancelled']);
const MAX=600;
const unresolved=new Set(['attempted','accepted','queued','starting','running','unknown']);
function boundedFile(f,n){const st=fs.lstatSync(f);if(!st.isFile()||st.isSymbolicLink()||st.size>n)throw Error('invalid credential file');return fs.readFileSync(f,'utf8').trim()}
export function localCredentials(dir){
 if(!dir)throw Error('not configured');
 const u=new URL(boundedFile(path.join(dir,'url'),512)),token=boundedFile(path.join(dir,'token'),4096);
 if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||u.pathname!=='/'||u.username||u.password||u.search||u.hash||token.length<8||/\s/.test(token))throw Error('invalid local credentials');
 return {origin:u.origin,token};
}
export function chatGateway({credentials,receiptDir,fetchFn=fetch,clock=Date.now}){
 const csrf=randomBytes(32).toString('hex');let submitting=false;
 const internal=async(route,options={})=>{const {origin,token}=credentials();const r=await fetchFn(origin+route,{...options,headers:{authorization:'Bearer '+token,...options.headers},redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('provider unavailable');const len=Number(r.headers.get('content-length')||0);if(len>500000)throw Error('response too large');const body=await r.text();if(body.length>500000)throw Error('response too large');return JSON.parse(body)};
 async function allowed(){const list=await internal('/v1/agents');if(!Array.isArray(list)||list.length>200)throw Error('invalid roster');return list.filter(a=>validId(a.id)).map(a=>({id:a.id,alias:alias(a.id),status:String(a.status??'unknown')}))}
 function receiptFile(key){if(!validKey(key))throw Error('bad key');return path.join(receiptDir,key+'.json')}
 function receipts(){if(!fs.existsSync(receiptDir))return [];return fs.readdirSync(receiptDir).filter(x=>/^[a-f0-9-]{36}\.json$/.test(x)).slice(0,2000).map(f=>JSON.parse(boundedFile(path.join(receiptDir,f),8192)))}
 function save(r){const dest=receiptFile(r.key),tmp=dest+'.'+randomBytes(6).toString('hex')+'.tmp';fs.writeFileSync(tmp,JSON.stringify(r),{flag:'wx'});fs.renameSync(tmp,dest)}
 function safe(r){return {key:r.key,agent:r.agent,phase:r.phase,createdAt:r.createdAt}}
 return {csrf,async capabilities(visible){let blocked=true,pending=null;try{const h=receipts().filter(x=>unresolved.has(x.phase));blocked=h.length>0;const item=h.find(x=>visible.includes(x.agent));if(item)pending=safe(item)}catch{}try{const a=await allowed(),v=new Set(visible);return {connected:true,agents:a.filter(x=>v.has(x.alias)).map(({alias,status})=>({alias,status})),maxChars:MAX,csrf,blocked,pending}}catch{return {connected:false,agents:[],maxChars:MAX,csrf,blocked,pending}}},
 async send({agent,key,text},visible){
  if(submitting||!validKey(key)||typeof text!=='string'||!text.trim()||text.length>MAX||!visible.includes(agent))throw Error('invalid or busy');
  if(/(?:sk-[\w-]{12,}|ghp_[\w]+|github_pat_[\w]+|Bearer\s+[\w.-]{12,})/i.test(text))throw Error('potential secret');
  submitting=true;
  try{
   fs.mkdirSync(receiptDir,{recursive:true});const f=receiptFile(key);
   if(fs.existsSync(f)){const old=JSON.parse(boundedFile(f,8192));if(old.agent!==agent)throw Error('key conflict');return safe(old)}
   const history=receipts();if(history.some(x=>unresolved.has(x.phase)))throw Error('one unresolved conversation');
   if(history.filter(x=>clock()-Date.parse(x.createdAt)<3600000).length>=6)throw Error('hourly cap');
   const a=(await allowed()).find(x=>x.alias===agent);if(!a||!['ready','idle'].includes(a.status))throw Error('agent not permitted or busy');
   let r={key,agent,providerAgent:a.id,createdAt:new Date(clock()).toISOString(),phase:'attempted',delivery:null};
   fs.writeFileSync(f,JSON.stringify(r),{flag:'wx'});
   try{
    const v=await internal('/v1/agents/'+encodeURIComponent(a.id)+'/messages',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'Kısa yanıt ver. Bu bir sohbet; bu mesaj için dış işlem veya araç kullanma.\n'+text.trim(),clientMessageId:'hq-'+key})});
    const d=v?.deliveries?.find(d=>d.recipientAgentId===a.id&&validId(d.id));
    if(!d)throw Error('unknown delivery');
    r={...r,delivery:d.id,phase:'accepted'};save(r);return safe(r);
   }catch{r={...r,phase:'unknown'};save(r);return safe(r)}
  }finally{submitting=false}
 },
 async status(key,visible){const f=receiptFile(key);if(!submitting&&!fs.existsSync(f)){const e=Error('No local delivery receipt');e.code='NO_RECEIPT';throw e;}const r=JSON.parse(boundedFile(f,8192));if(!visible.includes(r.agent))throw Error('agent not in office');if(!r.delivery)return safe(r);
 const a=(await allowed()).find(x=>x.alias===r.agent&&x.id===r.providerAgent);if(!a)throw Error('permission removed');
 const d=await internal('/v1/agents/'+encodeURIComponent(a.id)+'/deliveries/'+encodeURIComponent(r.delivery));if(d.id!==r.delivery||!['queued','starting','running','completed','failed','interrupted','cancelled'].includes(d.status))throw Error('invalid delivery');
 if(r.phase!==d.status)save({...r,phase:d.status});return {...safe({...r,phase:d.status}),answer:terminal.has(d.status)&&typeof d.answer==='string'?d.answer.slice(0,8000):null,error:terminal.has(d.status)&&typeof d.error==='string'?d.error.slice(0,400):null};
 }};
}
