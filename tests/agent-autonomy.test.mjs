import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAgentAutonomy} from '../shared-src/agent-autonomy.mjs';
const adapter=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const agent=(id,role='research',phase='idle')=>({id,name:id,profile:{role},phase});
const zones=[{id:'archive',label:'Arşiv'},{id:'coffee',label:'Kahve köşesi'},{id:'design',label:'Tasarım'},{id:'full',capacity:2,occupancy:2},{id:'closed',closed:true}];
test('stable distinct personality, role-aware needs decay and deterministic read-only rank',()=>{
 let t=10000;const storage=adapter(),a=createAgentAutonomy({storage,clock:()=>t,seed:'test'}),x=agent('a'),y=agent('b','creative');
 assert.deepEqual(a.profile(x),a.profile(x));assert.notDeepEqual(a.profile(x).traits,a.profile(y).traits);assert.equal(a.profile(x).role,'research');
 const first=a.advance(x);t+=600000;const later=a.advance(x);
 assert.ok(later.needs.energy<first.needs.energy&&later.needs.social<first.needs.social);
 const rank=a.rankZones(x,zones,{connected:true,currentZone:'archive'});assert.deepEqual(rank.map(v=>v.id).sort(),['coffee','design']);
 assert.deepEqual(rank,a.rankZones(x,zones,{connected:true,currentZone:'archive'}));
 assert.equal(a.metrics().storageWrites,0);assert.equal(storage.map.size,0);
});
test('working/offline/meeting/speaking agents and full zones do not autonomously act',()=>{
 const a=createAgentAutonomy({storage:adapter(),clock:()=>5000}),x=agent('x'),busy=agent('busy','engineering','working'),idle=agent('idle'),off={...agent('off'),online:false};
 assert.deepEqual(a.rankZones(busy,zones),[]);assert.deepEqual(a.rankZones(x,zones,{connected:false}),[]);assert.deepEqual(a.rankZones(x,zones,{meeting:true}),[]);
 assert.deepEqual(a.rankAgents(x,[busy,off,idle],{connected:true}).map(v=>v.id),['idle']);
 assert.deepEqual(a.rankAgents(x,[idle],{speakingIds:['idle']}),[]);
 assert.equal(a.startDialogue(busy,idle),null);assert.equal(a.recordVisit(busy,'coffee'),false);
});
test('dialogue is short, local, two-sided, meaningful and cooldown prevents repeat even at time zero',()=>{
 let t=0;const a=createAgentAutonomy({storage:adapter(),clock:()=>t,limits:{dialogueMs:5000}}),x=agent('x'),y=agent('y'),z=agent('z');
 const d=a.startDialogue(x,y,{connected:true,zoneId:'archive'});
 assert.equal(d.kind,'simulated-dialogue');assert.equal(d.simulated,true);assert.equal(d.topic,'archive');assert.deepEqual(d.turns.slice(0,2).map(v=>v.agentId),['x','y']);assert.ok(d.turns.every(v=>v.simulated&&v.text.length>15&&v.text.length<120));
 assert.equal(a.startDialogue(x,y),null);assert.equal(a.startDialogue(x,z),null);
 assert.equal(a.inspect(x).stats.dialogues,1);assert.equal(a.inspect(y).stats.dialogues,1);
 assert.equal(a.inspect(x).memories[0].partnerId,'y');assert.equal(a.inspect(y).memories[0].partnerId,'x');
 t=10001;assert.ok(a.startDialogue(x,y,{connected:true}));assert.equal(a.inspect(x).stats.dialogues,2);
 assert.equal(a.metrics().providerCalls,0);assert.equal(a.metrics().networkCalls,0);
});
test('visits and memory caps, cooldown/repetition, bounded persistence and reload',()=>{
 let t=1000;const storage=adapter(),a=createAgentAutonomy({storage,clock:()=>t,limits:{memory:3,links:2,visitMs:1000,agents:3}}),x=agent('x');
 assert.equal(a.recordVisit(x,'coffee'),true);assert.equal(a.recordVisit(x,'coffee'),false);
 for(const z of ['archive','design','technical','meeting']){t+=1500;assert.equal(a.recordVisit(x,z),true)}
 const r=a.inspect(x);assert.equal(r.stats.visits,5);assert.equal(r.memories.length,3);assert.equal(r.growth.xp,5);assert.ok(r.growth.level>1);
 const b=createAgentAutonomy({storage,clock:()=>t,limits:{memory:3,links:2,agents:3}});
 assert.equal(b.inspect(x).stats.visits,5);assert.deepEqual(b.inspect(x).memories,r.memories);
 for(let i=0;i<12;i++){t+=2000;b.recordVisit(agent('a'+i),'coffee')}
 assert.ok(b.metrics().agents<=3);const persisted=JSON.parse([...storage.map.values()][0]);assert.ok(persisted.agents.length<=3);assert.ok(persisted.agents.every(([,s])=>s.memories.length<=3&&Object.keys(s.visits).length<=2));
});
test('verified outcomes hash raw event ID, ignore injected private text, replay dedupes and persists',async()=>{
 const storage=adapter(),x=agent('x'),a=createAgentAutonomy({storage,clock:()=>10000,limits:{seen:3,memory:3}});
 const e={id:'provider-private-id-abc',kind:'completed',verified:true,prompt:'TOP-SECRET-PROMPT',task:'PRIVATE-NAME',result:'SECRET-OUTPUT'};
 assert.equal(await a.observe(x,{...e,verified:false}),false);assert.equal(await a.observe(x,{...e,kind:'other'}),false);
 const result=await Promise.all([a.observe(x,e),a.observe(x,e)]);assert.equal(result.filter(Boolean).length,1);
 const v=a.inspect(x);assert.equal(v.stats.completions,1);assert.equal(v.memories[0].simulated,false);assert.match(v.memories[0].eventHash,/^[a-f0-9]{64}$/);
 const serialized=[...storage.map.values()].join('');for(const secret of [e.id,e.prompt,e.task,e.result])assert.ok(!serialized.includes(secret));
 const b=createAgentAutonomy({storage,clock:()=>10001,limits:{seen:3,memory:3}});
 assert.equal(await b.observe(x,e),false);assert.equal(await b.observe(x,{id:'failure-1',kind:'failed',verified:true}),true);
 assert.equal(b.inspect(x).stats.failures,1);assert.equal(b.inspect(x).stats.completions,1);
 assert.equal(b.inspect(x).growth.xp,4);assert.equal(b.metrics().providerCalls,0);
});
test('storage denied/corrupt fails safely; no real provider action',()=>{
 const a=createAgentAutonomy({storage:{getItem(){throw Error('denied')},setItem(){throw Error('denied')}},clock:()=>10000});
 assert.equal(a.recordVisit(agent('x'),'coffee'),true);assert.equal(a.inspect(agent('x')).storageHealthy,false);assert.equal(a.inspect(agent('x')).stats.visits,1);
 assert.equal(a.metrics().storageWrites,0);assert.equal(a.metrics().networkCalls,0);
});
