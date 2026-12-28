import {fileURLToPath} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,mkdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {Readable} from 'node:stream';
import {createCodexEventAdapter,codexRunId,parseCodexJsonl,MAX_LINE_BYTES} from '../src/v9-provider.mjs';
import {validateProviderEventFile,providerEventView} from '../src/v8-events.mjs';
const state=JSON.parse(await readFile(new URL('../portfolio-state.json',import.meta.url),'utf8'));
const taskId=state.tasks[0].id,otherTask=state.tasks[1].id;
const thread='0199a213-1234-7777-8abc-abcdef012345';
const hidden='PRIVATE-FIXTURE-STRING-DO-NOT-STORE';
const input=[
 {type:'thread.started',thread_id:thread},
 {type:'turn.started'},
 {type:'item.started',item:{id:hidden,type:'reasoning',text:hidden}},
 {type:'item.started',item:{id:hidden,type:'command_execution',command:hidden,status:'in_progress'}},
 {type:'item.updated',item:{id:hidden,type:'command_execution',aggregated_output:hidden,status:'in_progress'}},
 {type:'item.completed',item:{id:hidden,type:'command_execution',command:hidden,aggregated_output:hidden,status:'completed',exit_code:0}},
 {type:'item.completed',item:{id:hidden,type:'file_change',changes:[{path:hidden,kind:'update'}],status:'completed'}},
 {type:'item.started',item:{type:'mcp_tool_call',server:hidden,tool:hidden,arguments:{secret:hidden},status:'in_progress'}},
 {type:'item.completed',item:{type:'mcp_tool_call',server:hidden,tool:hidden,result:{content:[{type:'text',text:hidden}]},status:'completed'}},
 {type:'item.completed',item:{type:'agent_message',text:hidden}},
 {type:'turn.completed',usage:{input_tokens:1200,cached_input_tokens:300,output_tokens:100,reasoning_output_tokens:22,cache_write_input_tokens:19,price:999}}
];
const jsonl=events=>events.map(e=>JSON.stringify(e)).join('\n')+'\n';
const cli=fileURLToPath(new URL('../src/v9-provider-cli.mjs',import.meta.url));
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'elif-v9-provider-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const s=join(dir,'state.json'),e=join(dir,'v8-events.json');await writeFile(s,JSON.stringify(state));return {dir,s,e};
}
const invoke=(s,e,stream,args=[taskId,'--accept-codex-json'])=>spawnSync(process.execPath,[cli,s,e,...args],{input:stream,encoding:'utf8',maxBuffer:2_000_000});
const read=async e=>JSON.parse(await readFile(e,'utf8'));
test('official JSONL shape maps safe events and measures exactly one fresh turn, no text or IDs persisted',()=>{
 const adapter=createCodexEventAdapter(taskId,{clock:()=>Date.now()});const events=input.flatMap(x=>adapter.consume(x));
 const view=providerEventView(validateProviderEventFile({version:1,events},state));
 assert.equal(view.runs.length,1);assert.equal(view.runs[0].phase,'done');assert.equal(view.runs[0].runId,codexRunId(thread));
 assert.equal(view.usage.inputTokens,1200);assert.equal(view.usage.outputTokens,100);assert.equal(view.usage.cachedInputTokens,300);
 assert.deepEqual(view.usage.reportedCosts,{});
 assert.ok(events.some(e=>e.kind==='tool'&&e.category==='shell'));assert.ok(events.some(e=>e.category==='edit'));assert.ok(events.some(e=>e.category==='api'));
 assert.ok(events.every(e=>!JSON.stringify(e).includes(hidden)&&!JSON.stringify(e).includes(thread)));
 assert.equal(adapter.summary().terminal,'completed');
});
test('failed turns and bad counters never fabricated as completed measurement; shell failure not test result',()=>{
 const badTurn=createCodexEventAdapter(taskId),start=input.slice(0,2).flatMap(e=>badTurn.consume(e));
 const shell=badTurn.consume({type:'item.completed',item:{type:'command_execution',status:'failed',exit_code:1,command:'npm test',aggregated_output:hidden}});
 assert.equal(shell[0].kind,'failure');assert.equal(shell[0].severity,'minor');assert.equal(shell[0].errorCode,'failed');
 const failed=badTurn.consume({type:'turn.failed',error:{message:hidden}});assert.equal(failed[0].severity,'major');
 assert.equal(badTurn.summary().terminal,'failed');assert.ok(!JSON.stringify(failed).includes(hidden));
 const invalid=createCodexEventAdapter(taskId);input.slice(0,2).forEach(e=>invalid.consume(e));
 const finish=invalid.consume({type:'turn.completed',usage:{input_tokens:5,cached_input_tokens:8,output_tokens:1}});
 assert.equal(finish[0].kind,'finish');assert.equal(finish[0].usage,undefined);assert.equal(invalid.summary().invalidUsage,1);
 assert.throws(()=>badTurn.consume({type:'turn.started'}),/post-terminal/);
});
test('byte parser supports split UTF8, BOM, CRLF, final line and rejects invalid/oversized input',async()=>{
 const unicode=Buffer.from('\ufeff'+jsonl([{type:'thread.started',thread_id:'example'},{type:'agent_message',text:'Türkçe'}]).replaceAll('\n','\r\n').trimEnd());
 const chunks=Array.from(unicode,byte=>Buffer.from([byte]));const got=[];
 for await(const e of parseCodexJsonl(Readable.from(chunks)))got.push(e);
 assert.equal(got.length,2);assert.equal(got[1].text,'Türkçe');
 await assert.rejects(async()=>{for await(const e of parseCodexJsonl(Readable.from(['bad-json\n'])))void e},/Invalid JSONL/);
 await assert.rejects(async()=>{for await(const e of parseCodexJsonl(Readable.from([Buffer.alloc(MAX_LINE_BYTES+1,65)])))void e},/exceeds limit/);
 const a=createCodexEventAdapter(taskId);assert.throws(()=>a.consume(null));assert.throws(()=>a.consume({type:'turn.started'}));
});
test('entrypoint imports fresh stream and exact replay preserves observed time and rejects altered/mismatched/resumed input',async t=>{
 const {s,e}=await fixture(t);const first=invoke(s,e,jsonl(input));assert.equal(first.status,0,first.stderr);
 const result=JSON.parse(first.stdout);assert.equal(result.complete,true);assert.equal(result.executed,false);assert.ok(result.added>0);assert.equal(result.terminal,'completed');
 const saved=await readFile(e,'utf8');assert.ok(!saved.includes(hidden)&&!saved.includes(thread));
 const replay=invoke(s,e,jsonl(input));assert.equal(replay.status,0,replay.stderr);assert.equal(JSON.parse(replay.stdout).added,0);assert.equal(JSON.parse(replay.stdout).duplicates,result.added);assert.equal(await readFile(e,'utf8'),saved);
 const conflict=invoke(s,e,jsonl([...input.slice(0,-1),{type:'turn.completed',usage:{input_tokens:1300,cached_input_tokens:300,output_tokens:100}}]));assert.notEqual(conflict.status,0);
 assert.ok(!conflict.stderr.includes(hidden));
 const moved=invoke(s,e,jsonl(input),[otherTask,'--accept-codex-json']);assert.notEqual(moved.status,0);
 const resumed=invoke(s,e,jsonl([input[0],input[1],{type:'item.started',item:{type:'web_search',query:hidden}},input.at(-1)]));assert.notEqual(resumed.status,0);
 assert.equal(await readFile(e,'utf8'),saved);
});
test('historical import is stale; live record remains incomplete if stream terminates without turn result',async t=>{
 const {dir,s,e}=await fixture(t);const at=new Date(Date.now()-600_000).toISOString();
 const h=invoke(s,e,jsonl(input),[taskId,'--accept-codex-json','--recorded-at',at]);assert.equal(h.status,0,h.stderr);const events=validateProviderEventFile(await read(e),state);
 assert.equal(providerEventView(events).freshRuns,0);assert.ok(events.every(e=>e.observedAt===at));
 const sub=join(dir,'partial');await mkdir(sub);const p=join(sub,'v8-events.json');
 const partial=invoke(s,p,jsonl(input.slice(0,4)));assert.notEqual(partial.status,0);assert.equal(JSON.parse(partial.stdout).complete,false);
 assert.equal(providerEventView(validateProviderEventFile(await read(p),state)).runs[0].phase,'working');
 // Same partial prefix cannot be combined with a later/resumed stream.
 const replay=invoke(s,p,jsonl(input));assert.notEqual(replay.status,0);assert.equal(providerEventView(validateProviderEventFile(await read(p),state)).runs[0].phase,'working');
 const freshHist=invoke(s,p,jsonl(input),[taskId,'--accept-codex-json','--recorded-at',new Date().toISOString()]);assert.notEqual(freshHist.status,0);
});
test('entrypoint validates permission flag, task, regular files and non-destructiveness',async t=>{
 const {dir,s,e}=await fixture(t);const before=await readFile(s,'utf8');
 assert.notEqual(invoke(s,e,jsonl(input),[taskId]).status,0);
 assert.notEqual(invoke(s,e,jsonl(input),['unknown-task','--accept-codex-json']).status,0);
 assert.notEqual(invoke(s,s,jsonl(input)).status,0);assert.equal(await readFile(s,'utf8'),before);
 await writeFile(e,'null');assert.notEqual(invoke(s,e,jsonl(input)).status,0);assert.equal(await readFile(e,'utf8'),'null');
 const sub=join(dir,'link');await mkdir(sub);const link=join(sub,'v8-events.json');await symlink(s,link);assert.notEqual(invoke(s,link,jsonl(input)).status,0);
 assert.equal(await readFile(s,'utf8'),before);
});
test('entrypoint stores accepted events while stdin stream is still open',async t=>{
 const {s,e}=await fixture(t);const child=spawn(process.execPath,[cli,s,e,taskId,'--accept-codex-json'],{stdio:['pipe','pipe','pipe']});
 t.after(()=>{if(child.exitCode===null)child.kill()});
 let output='',errors='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>errors+=x);
 const closed=once(child,'close');
 child.stdin.write(jsonl(input.slice(0,4)));
 let view;
 for(let i=0;i<80;i++){await new Promise(r=>setTimeout(r,30));try{view=providerEventView(validateProviderEventFile(await read(e),state));if(view.runs[0]?.phase==='working'&&view.runs[0]?.category==='shell')break}catch{}}
 assert.equal(child.exitCode,null);assert.equal(view.runs[0].phase,'working');assert.equal(view.runs[0].category,'shell');
 child.stdin.end(jsonl(input.slice(4)));const [code]=await closed;assert.equal(code,0,errors);assert.equal(JSON.parse(output).complete,true);
 view=providerEventView(validateProviderEventFile(await read(e),state));assert.equal(view.runs[0].phase,'done');assert.equal(view.usage.inputTokens,1200);
});
