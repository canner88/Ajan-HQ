import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readSnapshot,nextEvents,validateConfig,connectOnce} from '../integrations/openbot-readonly/bridge.mjs';

import {init,addTask} from '../src/core.mjs';
import {createOfficeServer} from '../src/office-server.mjs';
const q=()=>addTask(init(['test-project']),{id:'test-task',project:'test-project',title:'Test',role:'engineering',kind:'integration',priority:'P1'});
const fixture=()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'elif-openbot-fixture-')),f=path.join(dir,'test.db'),db=new DatabaseSync(f);
 db.exec("CREATE TABLE projection_agents(agent_id TEXT, agent_json TEXT); CREATE TABLE projection_threads(thread_id TEXT,agent_id TEXT,title TEXT); CREATE TABLE projection_turns(thread_id TEXT,status TEXT,started_at TEXT); CREATE TABLE agent_waits(agent_id TEXT,woken_at TEXT,request_text TEXT);");
 const now=Date.now(),startedAt=new Date(now-1000).toISOString();
 db.prepare('INSERT INTO projection_agents VALUES (?,?)').run('agent-fixture','PRIVATE_PROFILE_MARKER');
 db.prepare('INSERT INTO projection_threads VALUES (?,?,?)').run('raw-private-thread','agent-fixture','PRIVATE_TITLE_MARKER');
 db.prepare('INSERT INTO projection_turns VALUES (?,?,?)').run('raw-private-thread','running',startedAt);db.close();
 const mappings=[{agentId:'agent-fixture',taskId:'test-task',notBefore:new Date(now-10000).toISOString()}];return {dir,f,now,mappings,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})}}
test('metadata-only snapshot, mapped task, anonymous run id; never return title/thread/profile',()=>{const x=fixture();try{const rows=readSnapshot(x.f,x.mappings,x.now);assert.equal(rows.length,1);assert.equal(rows[0].phase,'working');assert.doesNotMatch(JSON.stringify(rows),/PRIVATE|raw-private-thread|agent-fixture/);assert.equal(readSnapshot(x.f,[{...x.mappings[0],notBefore:new Date(x.now+1).toISOString()}]).length,0)}finally{x.cleanup()}});
test('phase changes, heartbeats bounded, completed history not reactivated',()=>{const x=fixture();try{const s=readSnapshot(x.f,x.mappings,x.now),a=nextEvents(s,{events:[]},x.now);assert.equal(a[0].kind,'start');const ledger={events:[{...a[0],phase:'working'}]};assert.equal(nextEvents(s,ledger,x.now+2000).length,0);assert.equal(nextEvents(s,ledger,x.now+61000).length,1);const wait={...s[0],phase:'waiting'};assert.equal(nextEvents([wait],ledger,x.now+2000)[0].kind,'wait');const done={...s[0],phase:'done'};assert.equal(nextEvents([done],{events:[]},x.now).length,0);assert.equal(nextEvents([done],ledger,x.now+3000)[0].kind,'finish');assert.equal(nextEvents(s,{events:[{...a[0],phase:'done'}]},x.now+60000).length,0)}finally{x.cleanup()}});
test('invalid mapping, duplicate agent or task and unknown task rejected',()=>{const x=fixture();try{assert.equal(validateConfig({version:1,mappings:x.mappings},q()).length,1);assert.throws(()=>validateConfig({version:1,mappings:[...x.mappings,...x.mappings]},q()));assert.throws(()=>validateConfig({version:1,mappings:[{...x.mappings[0],taskId:'else-task'}]},q()));assert.throws(()=>validateConfig({version:1,mappings:[{...x.mappings[0],agentId:"agent-' OR 1=1"}]},q()))}finally{x.cleanup()}});
test('actual V10 ledger and HTTP see synthetic SQLite phase transitions; state unchanged',async()=>{const x=fixture();let server;try{
 const office=path.join(x.dir,'office');fs.mkdirSync(office);fs.cpSync(new URL('../src',import.meta.url),path.join(office,'src'),{recursive:true});
 const st=path.join(office,'portfolio-state.json'),ev=path.join(office,'v8-events.json'),obs=path.join(office,'observations.json'),cf=path.join(x.dir,'config.json');const initial=JSON.stringify(q());
 fs.writeFileSync(st,initial);fs.writeFileSync(ev,'{"version":1,"events":[]}');fs.writeFileSync(obs,'{"version":1,"events":[]}');fs.writeFileSync(cf,JSON.stringify({version:1,mappings:x.mappings}));
 const params={office,db:x.f,config:cf};
 assert.equal((await connectOnce(params)).added,1);assert.equal((await connectOnce(params)).added,0);
 server=createOfficeServer({stateFile:st,observationFile:obs,providerEventFile:ev,port:0,interval:40});
 const port=await server.start();const state=await(await fetch('http://127.0.0.1:'+port+'/api/portfolio')).json();assert.equal(state.providerEvents.runs[0].phase,'working');assert.equal(state.providerEvents.runs[0].source,'openbot');
 const db=new DatabaseSync(x.f);db.prepare('INSERT INTO agent_waits VALUES (?,?,?)').run('agent-fixture',null,'PRIVATE_WAIT');db.close();
 assert.equal((await connectOnce(params)).added,1);await new Promise(r=>setTimeout(r,150));const waiting=await(await fetch('http://127.0.0.1:'+port+'/api/portfolio')).json();assert.equal(waiting.providerEvents.runs[0].phase,'waiting');
 assert.equal(fs.readFileSync(st,'utf8'),initial);assert.doesNotMatch(fs.readFileSync(ev,'utf8'),/PRIVATE|raw-private-thread|agent-fixture/);
 }finally{if(server)await server.close();x.cleanup()}});
