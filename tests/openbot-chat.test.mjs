import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createHash,randomUUID} from 'node:crypto';import {chatGateway} from '../src/openbot-chat.mjs';
test('official contract, permission, idempotency, delivery result, no token or message exposed in receipts',async()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'hq-chat-')),id='agent-fixture',alias=createHash('sha256').update(id).digest('hex').slice(0,24);let posts=0;const fetchFn=async(url,o)=>{assert.equal(o.headers.authorization,'Bearer secretfixture');if(url.endsWith('/v1/agents'))return Response.json([{id,status:'ready'}]);if(url.endsWith('/messages')){posts++;return Response.json({deliveries:[{id:'delivery-1',recipientAgentId:id}]},{status:202})}return Response.json({id:'delivery-1',status:'completed',answer:'Gercek cevap'})};const g=chatGateway({credentials:()=>({origin:'http://127.0.0.1:1',token:'secretfixture'}),receiptDir:d,fetchFn});try{assert.equal((await g.capabilities([alias])).agents.length,1);const key=randomUUID();await assert.rejects(()=>g.send({agent:'bad',key,text:'abc'},[alias]));assert.equal((await g.send({agent:alias,key,text:'test private'},[alias])).phase,'accepted');await g.send({agent:alias,key,text:'test private'},[alias]);assert.equal(posts,1);assert.equal((await g.status(key,[alias])).answer,'Gercek cevap');assert.doesNotMatch(fs.readFileSync(path.join(d,key+'.json'),'utf8'),/secretfixture|test private|Gercek cevap/)}finally{for(const f of fs.readdirSync(d))fs.unlinkSync(path.join(d,f));fs.rmdirSync(d)}});

test('unresolved receipt is safely restored across gateway restart and prevents duplicated provider sends',async()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'hq-recover-')),id='fixture-recovery',alias=createHash('sha256').update(id).digest('hex').slice(0,24),key=randomUUID();let posts=0;
 const fetchFn=async(url,o)=>{if(url.endsWith('/v1/agents'))return Response.json([{id,status:'ready'}]);if(url.endsWith('/messages')){posts++;return Response.json({deliveries:[{id:'delivery-recover',recipientAgentId:id}]})}return Response.json({id:'delivery-recover',status:'completed',answer:'ok'})};
 const opts={credentials:()=>({origin:'http://127.0.0.1:1',token:'testfixture'}),receiptDir:d,fetchFn};
 try{let g=chatGateway(opts);assert.equal((await g.capabilities([alias])).blocked,false);await g.send({agent:alias,key,text:'private'},[alias]);g=chatGateway(opts);
  const cap=await g.capabilities([alias]);assert.equal(cap.blocked,true);assert.equal(cap.pending.key,key);assert.equal(cap.pending.agent,alias);assert.doesNotMatch(JSON.stringify(cap),/delivery-recover|fixture-recovery|private|testfixture/);
  assert.equal((await g.capabilities([])).pending,null);
  await assert.rejects(()=>g.send({agent:alias,key:randomUUID(),text:'repeat'},[alias]));
  assert.equal(posts,1);assert.equal((await g.status(key,[alias])).phase,'completed');assert.equal((await g.capabilities([alias])).blocked,false);
 }finally{for(const f of fs.readdirSync(d))fs.unlinkSync(path.join(d,f));fs.rmdirSync(d)}
});
test('ambiguous provider delivery blocks a second send and persists across restart',async()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'hq-unknown-')),id='fixture-unknown',alias=createHash('sha256').update(id).digest('hex').slice(0,24),key=randomUUID();let posts=0;
 const opts={credentials:()=>({origin:'http://127.0.0.1:1',token:'testfixture'}),receiptDir:d,fetchFn:async(url)=>{if(url.endsWith('/v1/agents'))return Response.json([{id,status:'ready'}]);posts++;throw Error('timeout')}};
 try{let g=chatGateway(opts);assert.equal((await g.send({agent:alias,key,text:'one'},[alias])).phase,'unknown');g=chatGateway(opts);const cap=await g.capabilities([alias]);assert.equal(cap.blocked,true);assert.equal(cap.pending.phase,'unknown');assert.equal((await g.status(key,[alias])).phase,'unknown');await assert.rejects(()=>g.send({agent:alias,key:randomUUID(),text:'two'},[alias]));assert.equal(posts,1)}
 finally{for(const f of fs.readdirSync(d))fs.unlinkSync(path.join(d,f));fs.rmdirSync(d)}
});

test('absent receipt is distinct from an unresolved delivery and does not authorize another send',async()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'hq-no-receipt-'));try{const g=chatGateway({receiptDir:d,credentials:()=>{throw Error('not configured')}});await assert.rejects(()=>g.status(randomUUID(),[]),e=>e.code==='NO_RECEIPT');assert.equal((await g.capabilities([])).connected,false)}finally{fs.rmdirSync(d)}
});
