import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {readOpenBotPresence} from '../src/openbot-presence.mjs';
import {createOfficeServer} from '../src/office-server.mjs';
test('presence is read-only, excludes hidden, never exposes transcript, tracks active turn and waits',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hq-presence-')),f=path.join(dir,'fixture.db'),db=new DatabaseSync(f);let server;
 try{
 db.exec('create table projection_agents(agent_id text,agent_json text,sort_order integer);create table projection_threads(thread_id text,agent_id text,active_turn_id text);create table projection_turns(turn_id text,thread_id text,status text);create table agent_waits(agent_id text,woken_at text);');
 const ins=db.prepare('insert into projection_agents values (?,?,?)');
 ins.run('a',JSON.stringify({name:'Real A',description:'SECRET'}),0);ins.run('b',JSON.stringify({name:'Real B'}),1);ins.run('c',JSON.stringify({name:'Hidden',hiddenAt:'yes'}),2);
 db.exec("insert into projection_threads values ('thread','a','turn');insert into projection_turns values ('turn','thread','running');");
 const x=readOpenBotPresence(f);assert.equal(x.status,'connected');assert.deepEqual(x.agents.map(a=>a.phase),['working','idle']);assert.doesNotMatch(JSON.stringify(x),/SECRET|Hidden|thread|turn/);
 db.exec("insert into agent_waits values ('a',NULL);");assert.equal(readOpenBotPresence(f).agents[0].phase,'waiting');
 db.exec("update agent_waits set woken_at='now';update projection_threads set active_turn_id=NULL;");assert.equal(readOpenBotPresence(f).agents[0].phase,'idle');
 assert.equal(readOpenBotPresence(null).status,'not-configured');assert.equal(readOpenBotPresence(f+'missing').status,'unavailable');
 server=createOfficeServer({openbotDb:f,port:0});const port=await server.start();const res=await fetch('http://127.0.0.1:'+port+'/api/openbot-presence');assert.equal(res.status,200);assert.equal((await res.json()).agents.length,2);
 }finally{if(server)await server.close();db.close();fs.rmSync(dir,{recursive:true,force:true})}
});

test('only fresh terminal events returned with hashed ID; no hidden event or raw content',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hq-terminal-')),f=path.join(dir,'fixture.db'),db=new DatabaseSync(f),now=Date.parse('2026-12-29T18:00:00Z');
 try{db.exec('create table projection_agents(agent_id text,agent_json text,sort_order integer);create table projection_threads(thread_id text,agent_id text,active_turn_id text);create table projection_turns(turn_id text,thread_id text,status text,completed_at text);create table agent_waits(agent_id text,woken_at text);');
 const ins=db.prepare('insert into projection_agents values (?,?,?)');ins.run('actualA',JSON.stringify({name:'A'}),0);ins.run('actualB',JSON.stringify({name:'B'}),1);ins.run('hidden',JSON.stringify({name:'SECRET',hiddenAt:'y'}),2);
 const th=db.prepare('insert into projection_threads values (?,?,?)');th.run('private-thread','actualA',null);th.run('old-thread','actualB',null);th.run('hidden-thread','hidden',null);
 const t=db.prepare('insert into projection_turns values (?,?,?,?)');t.run('private-done','private-thread','completed',new Date(now-3000).toISOString());t.run('old-failure','old-thread','failed',new Date(now-50000).toISOString());t.run('hidden-turn','hidden-thread','failed',new Date(now-1000).toISOString());
 const r=readOpenBotPresence(f,now);assert.equal(r.status,'connected');assert.equal(r.agents.length,2);assert.equal(r.agents[0].terminalEvent.kind,'completed');assert.equal(r.agents[0].terminalEvent.at,now-3000);assert.match(r.agents[0].terminalEvent.id,/^[a-f0-9]{24}$/);assert.equal(r.agents[1].terminalEvent,null);assert.doesNotMatch(JSON.stringify(r),/private-done|private-thread|old-failure|hidden-turn|SECRET/);
 }finally{db.close();fs.rmSync(dir,{recursive:true,force:true})}
});

