import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {QUALITY,frameDue,advanceFrame,motionDue,statusFingerprint,presenceSnapshot,validPortfolio} from '../shared-src/performance.mjs';
test('economy caps frame, motion, polling and shadow costs',()=>{const q=QUALITY.eco;assert.equal(q.fps,24);assert.equal(q.dpr,1);assert.equal(q.shadow,1024);assert.equal(frameDue(15,0,q.fps),false);assert.equal(frameDue(42,0,q.fps),true);assert.equal(motionDue(90,0,false,false,false,q),false);assert.equal(motionDue(90,0,true,true,false,q),true);assert.ok(q.pollMs>QUALITY.high.pollMs)});
test('identical state ignores observation timestamp, changed phase updates screens',()=>{const d={revision:44},p={status:'connected',observedAt:'a',agents:[{id:'x',name:'X',phase:'idle'}]};const a=statusFingerprint(d,p);assert.equal(a,statusFingerprint(d,{...p,observedAt:'b'}));assert.notEqual(a,statusFingerprint(d,{...p,agents:[{...p.agents[0],phase:'working'}]}))});
test('cache matches production source and exact 10 GLBs, contacts zero',async()=>{const c=JSON.parse(await readFile(new URL('../shared-src/fit-cache.json',import.meta.url),'utf8'));const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(Object.keys(c.entries).length,10);for(const [name,hash] of Object.entries(c.sourceFiles))assert.equal(sha(await readFile(new URL('../shared-src/'+name,import.meta.url))),hash);for(const [name,r] of Object.entries(c.entries)){assert.equal(sha(await readFile(new URL('../humans/'+name+'.glb',import.meta.url))),r.assetHash);assert.equal(r.table+r.keyboard+r.chairBack+r.seat+r.accessories,0);assert.ok(r.poses>20);assert.ok(r.seatY>=.36&&r.seatY<=.46)}});

test('24 fps quota retains cadence on a 60 Hz display',()=>{let last=-Infinity,n=0;for(let i=0;i<600;i++){const t=i*1000/60;if(frameDue(t,last,24)){last=advanceFrame(t,last,24);n++}}assert.ok(n>=235&&n<=245,n+' frames in 10 sec')});

test('light profile reduces render work without disabling live status',()=>{const q=QUALITY.light;assert.equal(q.shadows,false);assert.ok(q.dpr<QUALITY.eco.dpr);assert.ok(q.fps<QUALITY.eco.fps);assert.ok(q.nearHz<QUALITY.eco.nearHz);assert.ok(q.farHz>0&&q.pollMs<=15000);assert.equal(motionDue(0,-Infinity,true,true,false,q),true);});

test('connection loss keeps visual identities but marks every displayed phase unknown and reconnect replaces roster',()=>{
 const initial={status:'connected',observedAt:'2026-01-01',agents:[{id:'a',name:'A',phase:'working',profile:{avatar:'demo'}}]};
 const outage=presenceSnapshot(initial,{status:'unavailable',agents:[]});
 assert.equal(outage.status,'unavailable');assert.equal(outage.stale,true);assert.equal(outage.agents[0].phase,'unknown');assert.equal(outage.agents[0].profile.avatar,'demo');assert.equal(initial.agents[0].phase,'working');
 assert.deepEqual(presenceSnapshot(outage,{status:'connected',agents:[]}).agents,[]);
 assert.equal(presenceSnapshot(null,null).agents.length,0);
 assert.ok(!validPortfolio({error:'offline'}));assert.ok(validPortfolio({revision:0,tasks:[]}));
});
test('same task revision still refreshes archive, telemetry, assigned skill and role metadata',()=>{
 const d={revision:1,providerEvents:{status:'local-records'},proofRegistry:{proofs:[{taskId:'a',url:'/proof/one',title:'A'}]}},p={status:'connected',agents:[{id:'a',name:'A',phase:'idle',profile:{relatedTask:'one'}}]};
 assert.notEqual(statusFingerprint(d,p),statusFingerprint({...d,providerEvents:{status:'invalid-events'}},p));
 assert.notEqual(statusFingerprint(d,p),statusFingerprint({...d,proofRegistry:{proofs:[]}},p));
 assert.notEqual(statusFingerprint(d,p),statusFingerprint(d,{...p,agents:[{...p.agents[0],profile:{relatedTask:'two'}}]}));
});
test('a new real terminal event refreshes roster animation even if phase remains idle',()=>{const p={status:'connected',agents:[{id:'a',name:'A',phase:'idle'}]},data={revision:1};const x=statusFingerprint(data,p);p.agents[0].terminalEvent={id:'1',kind:'completed',at:123};assert.notEqual(statusFingerprint(data,p),x);const y=statusFingerprint(data,p);p.observedAt='new read';assert.equal(statusFingerprint(data,p),y);});
