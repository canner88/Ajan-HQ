import {displayAgentName} from './agent-display-name.mjs';
// Only changes observed in two valid local snapshots, never model requests.
const phases={working:'Çalışıyor',waiting:'Bekliyor',idle:'Boşta'};
const statuses={running:'Aktif görev',queued:'Sırada',blocked:'Engelli',review:'QA bekliyor',done:'Tamam',awaiting_owner:'Onay bekliyor'};
export const phaseText=s=>phases[s]??'Durum bilinmiyor';
export const taskText=s=>statuses[s]??'Durum bilinmiyor';
function snapshot(items,field){return new Map(items.filter(x=>typeof x.id==='string'&&x.id&&typeof x[field]==='string').map(x=>[x.id,{id:x.id,name:field==='phase'?displayAgentName(x):(x.name??x.title??x.id),value:x[field]}]));}
export function createFeed(limit=40){
 let events=[],previous={agent:null,task:null},health={agent:null,task:null},sequence=0;
 const cap=Math.max(1,Math.min(100,Math.floor(limit)||40));
 return {observe(portfolio,presence,observedAt){
  const sources=[['agent',presence?.status==='connected'&&Array.isArray(presence.agents)?presence.agents:null,'phase'],['task',Array.isArray(portfolio?.tasks)?portfolio.tasks:null,'status']];
  const add=(kind,id,name,from,to)=>events.unshift({key:++sequence,kind,id,name,from,to,observedAt});
  for(const [kind,items,field] of sources){
   if(!items){if(health[kind]===true)add('connection',kind,kind==='agent'?'OpenBot':'HQ kuyruğu','connected','unavailable');health[kind]=false;previous[kind]=null;continue;}
   const current=snapshot(items,field);
   if(health[kind]===false)add('connection',kind,kind==='agent'?'OpenBot':'HQ kuyruğu','unavailable','connected');
   if(previous[kind])for(const [id,item] of current){const old=previous[kind].get(id);if(old&&old.value!==item.value)add(kind,id,item.name,old.value,item.value);}
   previous[kind]=current;health[kind]=true;
  }
  events=events.slice(0,cap);
  return events.slice();
 },list(filter='all',agentId=null,relatedTask=null){
  return events.filter(e=>filter==='all'||(filter==='selected'&&(e.kind==='agent'&&e.id===agentId||e.kind==='task'&&e.id===relatedTask))||e.kind===filter).slice();
 }};
}
export function eventText(e){
 if(e.kind==='connection')return e.to==='connected'?'Bağlantı yeniden doğrulandı':'Bağlantı doğrulanamadı';
 const label=e.kind==='agent'?phaseText:taskText;return label(e.from)+' → '+label(e.to);
}


