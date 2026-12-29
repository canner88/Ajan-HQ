import {lstat,realpath,readFile,open} from 'node:fs/promises';
import {isAbsolute,resolve,relative,sep,extname,basename} from 'node:path';
const agentPattern=/^[a-f0-9]{24}$/,filePattern=/^[A-Za-z0-9_-]{1,64}$/;
const textExtensions=new Set(['.txt','.md','.json','.csv','.log','.yaml','.yml','.js','.mjs','.ts','.tsx','.css','.html','.py','.cpp','.h','.cs','.glsl']);
const imageExtensions=new Set(['.png','.jpg','.jpeg','.webp']);
const sensitive=/(?:^|[._-])(?:passwords?|secrets?|tokens?|credentials?|private[-_]?key|id_rsa|id_ed25519|auth)(?:[._-]|$)/i;
export const MAX_PREVIEW=1_000_000;
function fail(bad){if(bad)throw Error('Invalid workspace entry')}
function validRelative(path){return typeof path==='string'&&path.length<=240&&path.split('/').every(s=>s.length&&s!=='.'&&s!=='..'&&!s.startsWith('.')&&!/[. ]$/.test(s)&&!/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(s)&&!/[:\\\x00-\x1f\x7f]/.test(s)&&!sensitive.test(s)&&!['node_modules','credentials','secrets','privateassets'].includes(s.toLowerCase()))}
export function validateWorkspaceRegistry(raw){
 fail(raw?.version!==1||!Array.isArray(raw.agents)||raw.agents.length>200);
 const seen=new Set();
 return raw.agents.map(a=>{
  fail(!agentPattern.test(a?.agentId??'')||seen.has(a.agentId)||typeof a.root!=='string'||!isAbsolute(a.root)||!Array.isArray(a.files)||a.files.length>100);
  seen.add(a.agentId);const ids=new Set();
  const files=a.files.map(f=>{
   fail(!filePattern.test(f?.id??'')||ids.has(f.id)||!validRelative(f.path));
   const extension=extname(f.path).toLowerCase();fail(!textExtensions.has(extension)&&!imageExtensions.has(extension));ids.add(f.id);
   return {id:f.id,path:f.path,label:basename(f.path),type:imageExtensions.has(extension)?'image':'text',extension};
  });return {agentId:a.agentId,root:a.root,files}
 });
}
async function lookup(registryFile,agentId,visible){
 if(!agentPattern.test(agentId??'')||!Array.isArray(visible)||!visible.includes(agentId))return {status:'unavailable'};
 try{
  const s=await lstat(registryFile);if(!s.isFile()||s.isSymbolicLink()||s.size>200000)return {status:'invalid-config'};
  const a=validateWorkspaceRegistry(JSON.parse(await readFile(registryFile,'utf8'))).find(a=>a.agentId===agentId);
  return a?{status:'ready',row:a}:{status:'not-configured'};
 }catch(e){return {status:e.code==='ENOENT'?'not-configured':'invalid-config'}}
}
async function approvedPath(row,f){
 const rs=await lstat(row.root);fail(!rs.isDirectory()||rs.isSymbolicLink());
 const root=await realpath(row.root);
 let current=root;
 for(const part of f.path.split('/')){current=resolve(current,part);const s=await lstat(current);fail(s.isSymbolicLink())}
 const actual=await realpath(current),rel=relative(root,actual);
 fail(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel));
 const info=await lstat(actual);fail(!info.isFile()||info.isSymbolicLink()||info.size>MAX_PREVIEW);
 return {actual,info}
}
export async function listWorkspace(registryFile,agentId,visible){
 const r=await lookup(registryFile,agentId,visible);
 if(r.status!=='ready')return {readonly:true,status:r.status,files:[]};
 const files=[];
 for(const f of r.row.files){
  try{const {info}=await approvedPath(r.row,f);files.push({id:f.id,label:f.label,type:f.type,bytes:info.size,modifiedAt:info.mtime.toISOString(),available:true})}
  catch{files.push({id:f.id,label:f.label,type:f.type,bytes:null,modifiedAt:null,available:false})}
 }
 return {readonly:true,status:'ready',files};
}
function imageMime(b,ext){
 if(ext==='.png'&&b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
 if(['.jpg','.jpeg'].includes(ext)&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(ext==='.webp'&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'image/webp';
 return null;
}
export async function readWorkspacePreview(registryFile,agentId,fileId,visible){
 const r=await lookup(registryFile,agentId,visible);if(r.status!=='ready'||!filePattern.test(fileId??''))return null;
 const f=r.row.files.find(x=>x.id===fileId);if(!f)return null;
 let h;
 try{
  const {actual}=await approvedPath(r.row,f);
  h=await open(actual,'r');const info=await h.stat();
  if(!info.isFile()||info.size>MAX_PREVIEW)return null;
  const buffer=Buffer.alloc(info.size+1),{bytesRead}=await h.read(buffer,0,buffer.length,0);
  if(bytesRead>MAX_PREVIEW||bytesRead!==info.size)return null;
  const b=buffer.subarray(0,bytesRead);
  // Revalidate after opening, and never accept a changed path.
  if((await approvedPath(r.row,f)).actual!==actual)return null;
  if(f.type==='image'){const mime=imageMime(b,f.extension);if(!mime)return null;return {type:'image',label:f.label,bytes:bytesRead,mime,base64:b.toString('base64')}}
  if(b.includes(0))return null;
  return {type:'text',label:f.label,bytes:bytesRead,text:new TextDecoder('utf-8',{fatal:true}).decode(b)};
 }catch{return null}finally{await h?.close()}
}