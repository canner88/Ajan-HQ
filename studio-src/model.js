import {liveSummary} from './v9-live.mjs';
export const PROJECTS=[
{id:'agent-office',name:'Agent Office',code:'01',color:'#59c7eb',x:-11,z:-7.2},
{id:'elif-avatar',name:'Elif Avatar',code:'02',color:'#d2a3f7',x:0,z:-7.2},
{id:'pack-list',name:'Pack List',code:'03',color:'#7edcb3',x:11,z:-7.2},
{id:'avatar-pipeline',name:'3B Varlık Havuzu',code:'04',color:'#efb980',x:-11,z:7.2},
{id:'ebru-atlasi',name:'Ebru Atlası',code:'05',color:'#86b7fa',x:0,z:7.2},
{id:'personal-ops',name:'Kişisel Sistemler',code:'06',color:'#f1df85',x:11,z:7.2}
];
export const STATUS={queued:{name:'Sırada',color:'#a3b6ca'},blocked:{name:'Engelli',color:'#f48e80'},running:{name:'Aktif görev',color:'#73e1b2'},review:{name:'QA bekliyor',color:'#f3cd79'},done:{name:'Tamamlandı',color:'#80b9e9'},awaiting_owner:{name:'Karar bekliyor',color:'#c9a8f6'}};
export const projectName=id=>PROJECTS.find(p=>p.id===id)?.name??id;
export const ownerName=(p,role)=>p.team.find(r=>r.id===(role==='elif'?'director':role))?.name??role;
export const outstanding=t=>!['done'].includes(t.status);
export function roomData(p,id){const tasks=p.tasks.filter(t=>t.project===id);return {tasks,total:tasks.length,done:tasks.filter(t=>t.status==='done').length,blocked:tasks.filter(t=>t.status==='blocked').length,review:tasks.filter(t=>t.status==='review').length,running:tasks.filter(t=>t.status==='running').length,decision:tasks.filter(t=>t.status==='awaiting_owner').length}}
export function dependencies(p,t){return t.depends.map(id=>p.tasks.find(x=>x.id===id)).filter(Boolean)}
export function meetingData(p){return {blockers:p.tasks.filter(t=>t.status==='blocked'),review:p.tasks.filter(t=>t.status==='review'),decisions:p.tasks.filter(t=>t.status==='awaiting_owner'&&dependencies(p,t).every(x=>x.status==='done')),waitingDecisions:p.tasks.filter(t=>t.status==='awaiting_owner'&&dependencies(p,t).some(x=>x.status!=='done')),eligible:p.next,done:p.tasks.filter(t=>t.status==='done')}}
export function officeSlots(p){return PROJECTS.flatMap(room=>{const tasks=p.tasks.filter(t=>t.project===room.id);const capacity=room.id==='agent-office'?8:6;if(tasks.length>capacity){const live=new Set(liveSummary(p).activeTasks);const visible=[...tasks].sort((a,b)=>Number(live.has(b.id))-Number(live.has(a.id))||Number(b.status==='running')-Number(a.status==='running')||Number(a.status==='done')-Number(b.status==='done')||String(b.lastEvent??'').localeCompare(String(a.lastEvent??''))).slice(0,capacity);const ids=new Set(visible.map(t=>t.id));tasks.splice(0,tasks.length,...tasks.filter(t=>ids.has(t.id)));}const desks=tasks.slice(0,6).map((t,i)=>({task:t,room,x:room.x+((i%3)-1)*2.55,z:room.z+(room.z<0?-1:1)*(1.25+Math.floor(i/3)*2.9)}));if(room.id==='agent-office')for(const [i,t] of tasks.slice(6,8).entries())desks.push({task:t,room:{...room,x:20.5,z:-8.65,management:true},x:19.15+i*2.7,z:-9.4});return desks})}
