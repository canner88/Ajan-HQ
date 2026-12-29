import test from 'node:test';import assert from 'node:assert/strict';
import {ISLANDS,OFFICE_STATIONS,WORKSTATIONS,WORKSTATION_CAPACITY,BOSS_STATION,stationFootprint,officePage,officeAgentPage,ISLAND_SPINE_WIDTH} from '../shared-src/office-layout.mjs';
import {boxRect,walkable} from '../shared-src/walk.mjs';
import {BODY_RADIUS,rectOverlap,findRoute} from '../shared-src/crowd-motion.mjs';
const rect=f=>boxRect(f.x,f.z,f.w,f.d);
test('three islands each have four separate desks and chairs, plus management',()=>{
 assert.equal(ISLANDS.length,3);assert.equal(WORKSTATION_CAPACITY,12);assert.equal(OFFICE_STATIONS.length,13);
 for(const a of ISLANDS){const s=WORKSTATIONS.filter(s=>s.island===a.id);assert.equal(s.length,4);assert.equal(s.filter(x=>x.rotation===0).length,2);assert.equal(s.filter(x=>x.rotation===Math.PI).length,2)}
 const parts=OFFICE_STATIONS.flatMap(s=>{const f=stationFootprint(s);return [rect(f.desk),rect(f.chair)]});
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++)assert.ok(!rectOverlap(parts[i],parts[j],0),'furniture intersect');
 for(const a of ISLANDS)parts.push(boxRect(a.x,a.z,ISLAND_SPINE_WIDTH,.10));
 for(const a of WORKSTATIONS){const p=stationFootprint(a);const ob=parts.filter(r=>!(r.xmin===p.chair.x-p.chair.w/2&&r.zmin===p.chair.z-p.chair.d/2));ob.push(rect(stationFootprint(a,.94).chair));const home={x:a.x,z:a.z+Math.cos(a.rotation)*1.0};
 assert.ok(walkable(home.x,home.z,ob,BODY_RADIUS),a.role+' cannot rise');assert.ok(findRoute(home,{x:-7.7,z:0},ob),a.role+' cannot exit island');}
});
test('real agent paging fills twelve seats, pins boss, never duplicates or fabricates occupants',()=>{
 const agents=Array.from({length:26},(_,i)=>({id:String(i),name:i===8?'boss':'agent-'+i}));
 const first=officePage(agents,0),second=officePage(agents,1),third=officePage(agents,99);
 assert.equal(first.total,3);assert.equal(third.index,2);
 for(const page of [first,second,third])assert.equal(page.assignments.get(BOSS_STATION.role),agents[8]);
 const ordinary=[...first.assignments,...second.assignments,...third.assignments].filter(([slot,a])=>slot!=='boss'&&a).map(([,a])=>a.id);
 assert.equal(ordinary.length,25);assert.equal(new Set(ordinary).size,25);
 const empty=officePage([],0);assert.ok([...empty.assignments.values()].every(a=>a===null));
 const noBoss=officePage(agents.filter(a=>a.name!=='boss'),0);assert.equal(noBoss.assignments.get('boss'),null);assert.equal([...noBoss.assignments.values()].filter(Boolean).length,12);
});
test('Elif is manager seat, OpenBot boss remains reachable and reservation is explicit',()=>{
 const dot={id:'dot-elif',source:'dot-explicit-lifecycle',name:'Elif',phase:'working',coordinator:true};
 const murat={id:'ob-murat',name:'boss',profile:{name:'boss'}};
 const worker={id:'dot-ui-worker',source:'dot-explicit-lifecycle',name:'Worker',phase:'working'};
 const roster=[dot,worker,murat,...Array.from({length:19},(_,i)=>({id:'ob-'+i,name:'Other '+i}))];
 const slots=[];for(let p=0;p<officePage(roster).total;p++){
  const result=officePage(roster,p);assert.equal(result.boss,dot);
  for(const [key,actor] of result.assignments)if(key!=='boss'&&actor)slots.push(actor.id);
 }
 assert.equal(new Set(slots).size,21);assert.ok(slots.includes(murat.id));assert.ok(slots.includes(worker.id));assert.ok(!slots.includes(dot.id));
 const reserved={...dot,phase:'unknown',seatReserved:true};assert.equal(officePage([murat,reserved]).boss,reserved);
 for(const invalid of [{...dot,name:'Someone'},{...dot,coordinator:false},{...dot,phase:'unknown'}])assert.equal(officePage([murat,invalid]).boss,murat);
});
test('actual canonical department profiles group as four-seat islands; directory follows seating',()=>{
 const actual=['Oyun Geliştirici','3D Printer','Ses Mühendisi','Blender Motion Artist','Blender Artist','Slack Orchestrator','dr eggbot v2','boss','rea','Copy Editor','ultron','Görev Masası','Telegram Orchestrator','Skill Smith','Dr. Eggbot','Bug Fixer','WhatsApp Orchestrator','claude','jarvis','Workflow builder'].map((name,i)=>({id:i.toString(16).padStart(24,'0'),name,profile:{name}}));
 const dot={id:'dot-elif',source:'dot-explicit-lifecycle',name:'Elif',phase:'unknown',coordinator:true,seatReserved:true};
 const roster=[dot,...actual],first=officePage(roster,0),second=officePage(roster,1);
 assert.deepEqual(first.islandDepartments.map(x=>x.departments),[['operations'],['engineering'],['creative']]);
 assert.equal(first.total,2);assert.equal(second.total,2);
 for(const p of [first,second])for(const [slot,a] of p.assignments)if(slot!=='boss'&&a)assert.equal(officeAgentPage(roster,a.id),p.index);
 assert.equal(officeAgentPage(roster,dot.id),0);
 assert.equal(new Set([...first.assignments,...second.assignments].filter(([slot,a])=>slot!=='boss'&&a).map(([,a])=>a.id)).size,20);
});
