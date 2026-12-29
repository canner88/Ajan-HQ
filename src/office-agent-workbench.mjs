// Read-only local receipt projection. Existing HQ receipts deliberately do
// not store prompts or answers. No provider requests or raw IDs/paths escape.
import {lstat,realpath,readdir,open} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const ID=/^[a-f0-9]{24}$/,KEY=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/,PROVIDER=/^[A-Za-z0-9_-]{1,128}$/;
const phases=new Set(['attempted','accepted','queued','starting','running','unknown','completed','failed','interrupted','cancelled']);
const maxFile=8192,maxFiles=2000;
const empty=(status)=>({status,source:'hq-local-receipts',contentAvailable:false,receipts:[],partial:false,children:{status:'not-verified',entries:[]}});
async function receipt(file,key,root){
 const first=await lstat(file);if(!first.isFile()||first.isSymbolicLink()||first.size>maxFile||first.size<2)return null;
 if(dirname(await realpath(file))!==root)return null;
 let h;try{h=await open(file,'r');const st=await h.stat();if(!st.isFile()||st.size>maxFile||st.size!==first.size||st.ino!==first.ino||st.dev!==first.dev)return null;
 const b=Buffer.alloc(st.size+1);const {bytesRead}=await h.read(b,0,b.length,0);if(bytesRead!==st.size||bytesRead>maxFile)return null;
 const again=await lstat(file);if(again.isSymbolicLink()||again.ino!==first.ino||again.dev!==first.dev||again.size!==first.size||again.mtimeMs!==first.mtimeMs)return null;
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,bytesRead)));const time=Date.parse(data?.createdAt);
 if(data?.key!==key||!ID.test(data.agent??'')||!PROVIDER.test(data.providerAgent??'')||!phases.has(data.phase)||!Number.isFinite(time)||createHash('sha256').update(data.providerAgent).digest('hex').slice(0,24)!==data.agent)return null;
 return {key,agentId:data.agent,phase:data.phase,createdAt:new Date(time).toISOString()};
 }catch{return null}finally{await h?.close()}
}
export async function listAgentWorkbenchReceipts(receiptDir,agentId,visibleIds,{limit=60}={}){
 if(!ID.test(agentId??'')||!Array.isArray(visibleIds)||!visibleIds.includes(agentId))return empty('not-authorized');
 const out=empty('unavailable'),cap=Math.max(1,Math.min(100,Number.isInteger(limit)?limit:60));
 try{const dir=await lstat(receiptDir);if(!dir.isDirectory()||dir.isSymbolicLink())return out;const real=await realpath(receiptDir);
 const all=(await readdir(real)).filter(f=>f.endsWith('.json')&&KEY.test(f.slice(0,-5))).sort(),files=all.slice(0,maxFiles),found=[];
 let malformed=0;for(const file of files){try{const r=await receipt(join(real,file),file.slice(0,-5),real);if(!r){malformed++;continue;}if(r.agentId===agentId)found.push(r);}catch{malformed++;}}
 found.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.key.localeCompare(b.key));
 return {...out,status:'ready',receipts:found.slice(0,cap),partial:all.length>maxFiles||found.length>cap||malformed>0};
 }catch(e){return {...out,status:e?.code==='ENOENT'?'not-configured':'unavailable'};}
}
