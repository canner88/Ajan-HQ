import {WORKSTATION_CAPACITY} from './office-layout.mjs';
// Search only already-authorized OpenBot presence records. No provider calls.
const lower=v=>String(v??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i');
export function searchAgents(agents,query='',phase='all'){
 const tokens=lower(query).trim().split(/\s+/).filter(Boolean);
 return (agents??[]).filter(a=>{if(phase!=='all'&&a.phase!==phase)return false;const p=a.profile??{},hay=lower([a.name,p.role,p.task,...(p.skills??[]).map(s=>s.name),...(p.localSkills??[]).map(s=>s.name)].join(' '));return tokens.every(t=>hay.includes(t))});
}
export function agentPage(agents,id){const boss=agents.find(a=>a.name==='boss');if(boss?.id===id)return 0;const rest=agents.filter(a=>a.id!==boss?.id);const i=rest.findIndex(a=>a.id===id);return i<0?-1:Math.floor(i/WORKSTATION_CAPACITY);}
