import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {init,addTask} from '../src/core.mjs';
import {createOfficeServer} from '../src/office-server.mjs';

test('public standalone web: synthetic HQ state, two HTML entries and every referenced build bundle; no provider',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'hq-public-smoke-'));
  const stateFile=join(dir,'state.json'),observationFile=join(dir,'obs.json'),providerEventFile=join(dir,'events.json');
  const state=addTask(init(['agent-office']),{id:'portable-smoke',project:'agent-office',title:'Portable smoke fixture',role:'engineering',kind:'integration',priority:'P1'});
  for(const [path,data] of [[stateFile,state],[observationFile,{version:1,events:[]}],[providerEventFile,{version:1,events:[]}]])await writeFile(path,JSON.stringify(data));
  const app=createOfficeServer({stateFile,observationFile,providerEventFile,openbotDb:null,port:0});
  t.after(async()=>{await app.close();await rm(dir,{recursive:true,force:true})});
  const port=await app.start(),base='http://127.0.0.1:'+port,refs=new Set();
  for(const path of ['/shared-office/','/shared-office/character-lab.html']){
    const r=await fetch(base+path);assert.equal(r.status,200);
    for(const match of (await r.text()).matchAll(/\/shared-office\/assets\/([^"'\s]+\.(?:js|css))/g))refs.add(match[1]);
  }
  assert.ok(refs.size>=4);
  for(const name of refs){const r=await fetch(base+'/shared-office/assets/'+name);assert.equal(r.status,200);assert.ok((await r.arrayBuffer()).byteLength>0);}
  const queue=await fetch(base+'/api/portfolio');assert.equal(queue.status,200);assert.equal((await queue.json()).tasks.length,1);
  const presence=await fetch(base+'/api/openbot-presence');assert.equal(presence.status,200);const x=await presence.json();assert.equal(x.status,'not-configured');assert.equal((x.agents??[]).length,0);
  assert.equal((await fetch(base+'/agent-assignments.json')).status,404);
  assert.equal((await fetch(base+'/portfolio-state.json')).status,404);
  assert.equal((await fetch(base+'/src/office-server.mjs')).status,404);
});