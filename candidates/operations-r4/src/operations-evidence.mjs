import {createHash} from 'node:crypto';
import {lstatSync,realpathSync,openSync,readFileSync,closeSync,fstatSync} from 'node:fs';
import {dirname,join,resolve,relative,isAbsolute} from 'node:path';
const fail=(x,m)=>{if(x)throw Error(m)};
const id=x=>/^[a-z][a-z0-9-]{1,79}$/.test(x??'');
const fileId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}$/.test(x)&&!x.endsWith('.')&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x);
const limit=16777216;
export function receipt(queue,taskId,file) {
 fail(!id(taskId)||!fileId(file),'Invalid evidence name');
 const parent=dirname(resolve(queue)),root=join(parent,'operations-evidence'),folder=join(root,taskId),path=join(folder,file);
 for(const dir of [root,folder]){
  const st=lstatSync(dir);fail(!st.isDirectory()||st.isSymbolicLink(),'Evidence directory must be real');
  fail(realpathSync(dir).toLowerCase()!==dir.toLowerCase(),'Evidence path is redirected');
 }
 const relativePath=relative(folder,path);fail(isAbsolute(relativePath)||relativePath.startsWith('..'),'Evidence escapes task folder');
 const before=lstatSync(path);fail(!before.isFile()||before.isSymbolicLink()||before.nlink!==1||before.size<1||before.size>limit,'Invalid artifact');
 fail(realpathSync(path).toLowerCase()!==path.toLowerCase(),'Artifact redirected');
 const fd=openSync(path,'r');try{
   const st=fstatSync(fd);fail(st.ino!==before.ino||st.dev!==before.dev||st.size!==before.size||st.nlink!==1,'Artifact changed');
   const bytes=readFileSync(fd);const after=fstatSync(fd);
   fail(bytes.length!==st.size||after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==st.ctimeMs||after.nlink!==1,'Artifact changed during read');
   return {file,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};
 }finally{closeSync(fd);}
}
export function verifyReceipts(queue,taskId,artifacts){
 return artifacts.every(x=>{try{const actual=receipt(queue,taskId,x.file);return actual.sha256===x.sha256&&actual.bytes===x.bytes;}catch{return false;}});
}

export function invalidCompletedProofs(queue,state){
 return state.tasks.filter(t=>t.status==='done'&&t.operationsContract&&
  (!t.operationsContract.reviewArtifact||!verifyReceipts(queue,t.id,[...t.operationsContract.artifacts,t.operationsContract.reviewArtifact]))).map(t=>t.id);
}