import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {listWorkspace,readWorkspacePreview,validateWorkspaceRegistry,MAX_PREVIEW} from '../src/agent-workspace.mjs';
const id='a'.repeat(24),other='b'.repeat(24);
const manifest=(root,files)=>({version:1,agents:[{agentId:id,root,files}]});
test('private files are explicitly allowed, not crawled; unauthorized identities cannot view them',async()=>{
 const d=await mkdtemp(join(tmpdir(),'hq-workspace-'));
 try{
  const root=join(d,'project');await mkdir(root);const registry=join(d,'registry.json');
  await writeFile(join(root,'report.md'),'Verified fixture');
  await writeFile(join(root,'private-not-approved.txt'),'PRIVATE');
  await writeFile(registry,JSON.stringify(manifest(root,[{id:'report',path:'report.md'}])));
  const l=await listWorkspace(registry,id,[id]);
  assert.equal(l.status,'ready');assert.equal(l.files.length,1);assert.equal(l.files[0].label,'report.md');assert.ok(!JSON.stringify(l).includes(root));
  assert.equal((await readWorkspacePreview(registry,id,'report',[id])).text,'Verified fixture');
  assert.equal(await readWorkspacePreview(registry,id,'private-not-approved',[id]),null);
  assert.equal(await readWorkspacePreview(registry,id,'report',[other]),null);
  assert.equal((await listWorkspace(registry,id,[other])).status,'unavailable');
 }finally{await rm(d,{recursive:true,force:true})}
});
test('reject traversal, hidden and credential paths, unsupported formats, and ambiguous IDs',()=>{
 for(const path of ['../outside.md','folder/../../outside.md','/outside.md','.env','folder/.git/config.txt','secret.json','auth-token.txt','C:/file.md','folder\\file.md','program.exe','file.svg']){
  assert.throws(()=>validateWorkspaceRegistry(manifest(tmpdir(),[{id:'report',path}])));
 }
 assert.throws(()=>validateWorkspaceRegistry(manifest(tmpdir(),[{id:'report',path:'a.md'},{id:'report',path:'b.md'}])));
});
test('large files and links outside the approved root are not served',async(t)=>{
 const d=await mkdtemp(join(tmpdir(),'hq-workspace-'));
 try{
  const root=join(d,'project');await mkdir(root);const registry=join(d,'registry.json'),outside=join(d,'outside.md');
  await writeFile(outside,'Outside');await writeFile(join(root,'big.txt'),Buffer.alloc(MAX_PREVIEW+1));
  const files=[{id:'big',path:'big.txt'}];let link=false;
  try{await symlink(outside,join(root,'linked.md'),'file');files.push({id:'linked',path:'linked.md'});link=true}catch{t.diagnostic('Platform did not permit creating a symbolic link; traversal checked separately.')}
  await writeFile(registry,JSON.stringify(manifest(root,files)));
  assert.equal(await readWorkspacePreview(registry,id,'big',[id]),null);
  if(link)assert.equal(await readWorkspacePreview(registry,id,'linked',[id]),null);
 }finally{await rm(d,{recursive:true,force:true})}
});