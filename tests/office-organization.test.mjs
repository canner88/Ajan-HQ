import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {OFFICE_DEPARTMENTS,OFFICE_ORG_ASSIGNMENTS,organizationAssignment,organizationDepartment,orderedOrganizationRoster,buildOfficeOrganization,organizationCandidatesForTask,mountOfficeOrganization} from '../shared-src/office-organization.mjs';
const id=n=>n.toString(16).padStart(24,'0');
const profile=(a,n)=>({id:id(n+1),name:a.canonicalKey,phase:'idle',profile:{name:a.canonicalKey,displayName:'Ajan',role:'Gerçek rol',skills:[{name:'Test skill'}],providerAssignment:'applied',dispatch:false}});
const roster=OFFICE_ORG_ASSIGNMENTS.map(profile);
test('20 exact canonical primary roles in five departments, each has one lead, no role/skill inference or Dot identity collision',()=>{
 assert.equal(OFFICE_ORG_ASSIGNMENTS.length,20);assert.equal(new Set(OFFICE_ORG_ASSIGNMENTS.map(a=>a.canonicalKey)).size,20);
 assert.equal(OFFICE_DEPARTMENTS.length,5);for(const d of OFFICE_DEPARTMENTS){const m=OFFICE_ORG_ASSIGNMENTS.filter(a=>a.department===d.id);assert.equal(m.filter(a=>a.lead).length,1);assert.equal(m.find(a=>a.lead).canonicalKey,d.leadKey);}
 for(let i=0;i<roster.length;i++){assert.equal(organizationAssignment(roster[i]),OFFICE_ORG_ASSIGNMENTS[i]);assert.equal(organizationDepartment(roster[i]),OFFICE_ORG_ASSIGNMENTS[i].department);}
 assert.equal(organizationAssignment({id:id(100),name:'boss',profile:{role:'Operasyon yöneticisi'}}),null);
 assert.equal(organizationAssignment({id:'dot-elif',profile:{name:'boss'}}),null);
 assert.equal(orderedOrganizationRoster([...roster.slice().reverse(),{id:'dot-elif',name:'Elif'}])[0].id,'dot-elif');
 assert.equal(organizationAssignment(roster[0]).orgRole,'Operasyon direktörü');
 assert.ok(!OFFICE_ORG_ASSIGNMENTS.flatMap(a=>a.queueRoles).includes('finance'));
});
test('real phases, exact scoped task links, unmet dependency gate, separate executive and no invented assignments',()=>{
 const agents=roster.map(a=>({...a,profile:{...a.profile}}));agents[0].phase='working';agents[0].profile.relatedTask='hq-task';agents[1].profile.relatedTask='external';agents[2].profile.relatedTask='missing';agents[3].phase='waiting';
 const portfolio={tasks:[{id:'hq-task',project:'agent-office',title:'HQ',status:'queued',depends:['dep']},{id:'dep',project:'agent-office',title:'Gate',status:'queued',depends:[]},{id:'external',project:'ebru-atlasi',title:'Excluded title',status:'running'}]};
 const p={status:'connected',agents};const q=buildOfficeOrganization({presence:p,portfolio,dotPresence:{status:'connected',coordinator:{id:'dot-elif',name:'Elif',phase:'idle'}}});
 assert.equal(q.counts.mapped,20);assert.equal(q.counts.planned,20);assert.equal(q.counts.working,1);assert.equal(q.counts.waiting,1);assert.equal(q.counts.linked,1);assert.equal(q.counts.readyLinks,0);assert.equal(q.executive.name,'Elif');assert.equal(q.executive.live,true);assert.equal(q.manager.id,agents[0].id);
 const [boss,zeynep,yagmur]=q.departments[0].members;assert.equal(boss.taskLink.unmet,1);assert.equal(boss.taskLink.ready,false);assert.equal(zeynep.taskLink.state,'out-of-scope');assert.equal(zeynep.taskLink.task,null);assert.equal(yagmur.taskLink.state,'unverified');assert.ok(!JSON.stringify(q).includes('Excluded title'));assert.equal(q.dispatch,false);
 const stale=buildOfficeOrganization({presence:{status:'unavailable',agents},portfolio,dotPresence:{status:'stale',coordinator:{id:'dot-elif',name:'Elif',phase:'working'}}});assert.equal(stale.counts.working,0);assert.equal(stale.counts.unknown,20);assert.equal(stale.executive.phase,'unknown');
});
test('duplicate canonical profile is flagged, not assigned twice; future profiles remain unmapped',()=>{
 const d=buildOfficeOrganization({presence:{status:'connected',agents:[...roster,{id:id(99),name:'Duplicate',profile:{name:'boss'},phase:'idle'},{id:id(100),name:'Unknown',profile:{name:'new-agent',role:'Finance'},phase:'idle'}]}});
 assert.equal(d.counts.mapped,20);assert.equal(d.unmapped.length,2);assert.equal(d.departments.reduce((n,d)=>n+d.members.length,0),20);
});
test('role recommendations are draft-only, exact role matches and real linkage; busy or external agents not repurposed',()=>{
 const agents=roster.map(a=>({...a,profile:{...a.profile}})),task={id:'q1',project:'agent-office',title:'Code',status:'queued',role:'engineering',depends:[]};
 const engineers=agents.filter(a=>organizationAssignment(a).department==='engineering');engineers[0].profile.relatedTask='q1';engineers[0].phase='working';engineers[1].phase='working';engineers[2].profile.relatedTask='external';engineers[3].profile.providerAssignment='not-applied';
 const organization=buildOfficeOrganization({presence:{status:'connected',agents},portfolio:{tasks:[task,{id:'external',project:'ebru-atlasi',title:'Excluded',status:'running'}]}});
 const picks=organizationCandidatesForTask(task,organization);assert.equal(picks.length,1);assert.equal(picks[0].id,engineers[0].id);assert.equal(picks[0].linked,true);assert.equal(picks[0].recommendationOnly,true);assert.deepEqual(organizationCandidatesForTask({...task,project:'pack-list'},organization),[]);assert.deepEqual(organizationCandidatesForTask({...task,status:'done'},organization),[]);
});
test('organization mount renders executive and routes inspection to actual stable IDs, task callback never sends',()=>{
 class E{constructor(tag){this.tagName=tag;this.children=[];this.textContent='';this.style={setProperty(){}};this.classList={add(){}};}append(...v){this.children.push(...v)}replaceChildren(...v){this.children=[...v]}}
 globalThis.document={createElement:t=>new E(t)};const root=new E('root'),inspected=[],tasks=[],co=[];const org=mountOfficeOrganization({container:root,onInspect:id=>inspected.push(id),onTask:id=>tasks.push(id),onCoordination:()=>co.push(true)});
 const agents=roster.map(a=>({...a,profile:{...a.profile}}));agents[0].profile.relatedTask='q';org.update({presence:{status:'connected',agents},portfolio:{tasks:[{id:'q',project:'agent-office',title:'Plan',status:'queued',depends:[]}]},dotPresence:null});
 const all=e=>[e,...e.children.flatMap(all)];const els=all(root);assert.ok(els.some(e=>e.textContent==='Elif'));els.find(e=>e.textContent==='Yönetimi incele').onclick();assert.equal(inspected[0],agents[0].id);els.find(e=>e.textContent==='Görev').onclick();assert.equal(tasks[0],'q');els.find(e=>e.textContent==='Elif koordinasyonu').onclick();assert.equal(co.length,1);
});
test('actual 20 private canonical profile roster if supplied', {skip:!process.env.HQ_ORG_PROFILE_FILE},async()=>{
 const p=JSON.parse((await readFile(process.env.HQ_ORG_PROFILE_FILE,'utf8')).replace(/^\uFEFF/,''));const actual=p.profiles.map(x=>({id:x.id,name:x.name,phase:'idle',profile:x}));const model=buildOfficeOrganization({presence:{status:'connected',agents:actual},portfolio:null});assert.equal(model.counts.mapped,20);assert.equal(model.unmapped.length,0);assert.equal(new Set(model.departments.flatMap(d=>d.members).map(a=>a.name)).size,20);assert.equal(model.manager.name,'Murat');console.log('Actual org profile counts '+JSON.stringify(model.departments.map(d=>[d.id,d.members.length])));
});
