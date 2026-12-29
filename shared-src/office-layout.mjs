import {organizationAssignment} from './office-organization.mjs';
// Single source of truth for seating, placement, navigation and pagination.
// Three four-seat islands, plus a reserved management desk.
export const DESK_W=1.9, DESK_D=.98, CHAIR_W=.72, CHAIR_D=.88, CHAIR_Z=.96;
export const ISLANDS=Object.freeze([-4.40,.55,5.50].map((x,i)=>Object.freeze({id:'island-'+(i+1),label:'ADA '+String(i+1).padStart(2,'0'),x,z:-.40})));
const slotIds=['elif','product','research','engineering','creative','qa','knowledge','operations','growth','finance','planning','support'];
export const WORKSTATIONS=Object.freeze(ISLANDS.flatMap((a,i)=>[-1,1].flatMap(row=>[-1,1].map(col=>{
 const index=i*4+(row===1?2:0)+(col===1?1:0);
 return Object.freeze({role:slotIds[index],index,island:a.id,x:a.x+col*.965,z:a.z+row*.54,rotation:row<0?Math.PI:0});
}))));
export const BOSS_STATION=Object.freeze({role:'boss',index:WORKSTATIONS.length,island:null,x:-5.25,z:3.86,rotation:0});
export const OFFICE_STATIONS=Object.freeze([...WORKSTATIONS,BOSS_STATION]);
export const ISLAND_SPINE_WIDTH=3.73;
export const WORKSTATION_CAPACITY=WORKSTATIONS.length;
export function stationFootprint(s,shift=0){
 return {desk:{x:s.x,z:s.z,w:s.island?DESK_W:2.1,d:DESK_D},chair:{x:s.x+Math.sin(s.rotation)*(CHAIR_Z+shift),z:s.z+Math.cos(s.rotation)*(CHAIR_Z+shift),w:CHAIR_W,d:CHAIR_D}};
}
const DEPT_ORDER=['operations','engineering','creative','knowledge-quality','integrations'];
const DOT='dot-explicit-lifecycle';
const validElif=a=>a?.id==='dot-elif'&&a.source===DOT&&a.name==='Elif'&&a.coordinator===true&&(['working','idle'].includes(a.phase)||a.phase==='unknown'&&a.seatReserved===true);
const departmentOf=a=>organizationAssignment(a)?.department??'unassigned';
const deptIndex=a=>{const i=DEPT_ORDER.indexOf(departmentOf(a));return i<0?DEPT_ORDER.length:i};
function seatingRoster(agents){
 const seen=new Set(),rows=(Array.isArray(agents)?agents:[]).filter(a=>typeof a?.id==='string'&&a.id&&!seen.has(a.id)&&seen.add(a.id));
 // Reserve authoritative coordinator ahead of duplicate/legacy names without changing provider identity.
 const boss=(Array.isArray(agents)?agents:[]).find(validElif)??rows.find(a=>a.source!==DOT&&a.name==='boss')??null;
 const others=rows.filter(a=>a.id!==boss?.id&&a.id!=='dot-elif'&&!(a.source===DOT&&['completed','failed'].includes(a.phase)));
 const ranked=others.map((a,i)=>({a,i,dept:deptIndex(a),rank:Number.isFinite(organizationAssignment(a)?.rank)?organizationAssignment(a).rank:999}));
 ranked.sort((a,b)=>a.dept-b.dept||a.rank-b.rank||a.i-b.i);
 return {boss,others:ranked.map(x=>x.a)};
}
export function officeAgentPage(agents,id){
 const {boss,others}=seatingRoster(agents);if(boss?.id===id)return 0;
 const i=others.findIndex(a=>a.id===id);return i<0?-1:Math.floor(i/WORKSTATION_CAPACITY);
}
export function officePage(agents=[],page=0){
 const {boss,others}=seatingRoster(agents);
 const total=Math.max(1,Math.ceil(others.length/WORKSTATION_CAPACITY));
 const index=Math.max(0,Math.min(total-1,Number.isFinite(page)?Math.floor(page):0));
 const assignments=new Map([...WORKSTATIONS.map((s,i)=>[s.role,others[index*WORKSTATION_CAPACITY+i]??null]),[BOSS_STATION.role,boss]]);
 const islandDepartments=ISLANDS.map(({id})=>({island:id,departments:[...new Set(WORKSTATIONS.filter(s=>s.island===id).map(s=>assignments.get(s.role)).filter(Boolean).map(departmentOf))]}));
 return {index,total,boss,assignments,islandDepartments};
}