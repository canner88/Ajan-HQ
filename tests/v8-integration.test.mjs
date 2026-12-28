import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createOfficeServer} from '../src/office-server.mjs';
const queue=JSON.parse(await readFile(new URL('../portfolio-state.json',import.meta.url),'utf8'));
test('v8 HTTP routes, provider ledger isolated, diagnostics, stale/invalid recovery, no mutation or cross-origin',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'elif-v8-')),s=join(dir,'state.json'),o=join(dir,'observations.json'),p=join(dir,'v8-events.json');
 await writeFile(s,JSON.stringify(queue));await writeFile(o,'{"version":1,"events":[]}');await writeFile(p,'{"version":1,"events":[]}');
 const a=createOfficeServer({stateFile:s,observationFile:o,providerEventFile:p,port:0,interval:30});const port=await a.start(); t.after(async()=>{await a.close();await rm(dir,{recursive:true,force:true})});
 const base='http://127.0.0.1:'+port, get=async()=>(await fetch(base+'/api/portfolio')).json(),wait=()=>new Promise(r=>setTimeout(r,120));
 let d=await get();assert.equal(d.providerEvents.status,'not-connected');assert.equal(d.diagnostics.providerUsage.inputTokens,null);assert.equal(d.diagnostics.observationUsage.inputTokens,null);
 for(const path of ['/lite','/lite/','/lite.js','/lite.css','/studio/'])assert.equal((await fetch(base+path)).status,200);
 for(const path of ['/v8-events.json','/portfolio-state.json','/docs/v8-events.md'])assert.equal((await fetch(base+path)).status,404);
 assert.equal((await fetch(base+'/api/portfolio',{method:'POST'})).status,405);assert.equal((await fetch(base+'/lite.js',{headers:{Origin:'https://example.test'}})).status,403);
 const taskId=queue.tasks[0].id,observedAt=new Date().toISOString();
 const event={eventId:'fixture-event',source:'manual-test',runId:'fixture-run',taskId,observedAt,kind:'start',usage:{basis:'provider-cumulative',inputTokens:250,outputTokens:80,cachedInputTokens:100},rawPrompt:'private-test-string'};
 const file=fileURLToPath(new URL('../src/v8-events-cli.mjs',import.meta.url));
 const r=execFileSync(process.execPath,[file,s,p,'import'],{input:JSON.stringify(event),encoding:'utf8'});assert.equal(JSON.parse(r).added,1);
 const dup=execFileSync(process.execPath,[file,s,p,'import'],{input:JSON.stringify(event),encoding:'utf8'});assert.equal(JSON.parse(dup).duplicates,1);
 await wait();d=await get();assert.equal(d.providerEvents.runs[0].phase,'working');assert.equal(d.providerEvents.usage.inputTokens,250);assert.equal(d.diagnostics.providerUsage.inputTokens,250);assert.equal(d.diagnostics.observationUsage.inputTokens,null);assert.ok(!JSON.stringify(d).includes('private-test-string'));assert.equal(d.tasks.length,queue.tasks.length);
 await writeFile(p,'malformed');await wait();d=await get();assert.equal(d.providerEvents.status,'invalid-events');assert.equal(d.diagnostics.providerUsage.inputTokens,null);assert.equal(d.tasks.length,queue.tasks.length);
 await writeFile(p,'{"version":1,"events":[]}');await wait();d=await get();assert.equal(d.providerEvents.status,'not-connected');assert.equal(d.diagnostics.providerUsage.inputTokens,null);assert.equal(JSON.stringify(queue),await readFile(s,'utf8'))
});
