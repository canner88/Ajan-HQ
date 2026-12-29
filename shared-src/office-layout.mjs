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
export function officePage(agents=[],page=0){
 const boss=agents.find(a=>a.name==='boss')??null,others=agents.filter(a=>a.id!==boss?.id);
 const total=Math.max(1,Math.ceil(others.length/WORKSTATION_CAPACITY));
 const index=Math.max(0,Math.min(total-1,Number.isFinite(page)?Math.floor(page):0));
 return {index,total,boss,assignments:new Map([...WORKSTATIONS.map((s,i)=>[s.role,others[index*WORKSTATION_CAPACITY+i]??null]),[BOSS_STATION.role,boss]])};
}
