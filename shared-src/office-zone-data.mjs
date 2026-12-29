import {LIVING_ZONES} from './office-living-data.mjs';
import {EXTENSION_ZONES} from './office-extension-data.mjs';
export const ZONES=Object.freeze([
{id:'office',title:'Ortak çalışma alanı',description:'Üç çalışma adasında 12 ajan istasyonu ve birebir görüşme',camera:[7.1,2.12,2.65],target:[-1,1.05,-.40],waypoint:[0,3.7]},
{id:'boss',title:'Yönetim',description:'Öncelikler, onaylar ve engeller',camera:[-3.3,1.85,2.45],target:[-5.25,1.1,3.86],waypoint:[-4.6,2.55]},
{id:'meeting',title:'Toplantı',description:'Canlı durum, toplantı ve görevler',camera:[6.6,1.85,2.45],target:[4.5,1.2,4.4],waypoint:[4.65,2.5]},
{id:'qa',title:'Kalite ve sunum',description:'Gerçek test ve sürüm kanıtları',camera:[1.5,1.85,-2.8],target:[.2,1.45,-4.85],waypoint:[.2,-3.3]},
{id:'lounge',title:'Dinlenme',description:'Sessiz oturma ve kısa mola',camera:[-1.3,1.75,3.5],target:[-1.95,.8,4.85],waypoint:[-.4,3.75]},
{id:'coffee',title:'Kahve köşesi',description:'Ortak mutfak ve ikram',camera:[4.3,1.8,-3.0],target:[3,1.05,-4.75],waypoint:[3,-3.6]},
...EXTENSION_ZONES,...LIVING_ZONES
]);
export const NEW_FOOTPRINTS=Object.freeze([
{id:'qa-console',x:.2,z:-5.02,w:1.9,d:.55},
{id:'lounge-sofa',x:-1.95,z:4.86,w:2.1,d:.72},
{id:'lounge-side',x:1.7,z:4.82,w:.48,d:.48},
{id:'lounge-lamp',x:-2.75,z:3.85,w:.32,d:.32},
{id:'coffee-counter',x:3.15,z:-4.93,w:1.8,d:.68},
{id:'meeting-back-left',x:3.6,z:5.07,w:.57,d:.57},
{id:'meeting-back-right',x:5.15,z:5.07,w:.57,d:.57},
{id:'meeting-end',x:6.28,z:4.4,w:.57,d:.57}
]);
export function zoneSummary(id,state,presence){
 const tasks=Array.isArray(state?.tasks)?state.tasks:null,agents=presence?.status==='connected'&&Array.isArray(presence.agents)?presence.agents:null;
 const count=(status)=>tasks?tasks.filter(t=>t.status===status).length:null;
 const active=agents?agents.filter(a=>a.phase==='working').length:null;
 if(id==='office')return [['Canlı ajan',agents?.length??null],['Çalışıyor',active],['HQ görevleri',tasks?.length??null]];
 if(id==='boss')return [['Onay bekliyor',count('awaiting_owner')],['Engelli görev',count('blocked')],['Sırada',count('queued')]];
 if(id==='meeting')return [['Çalışan ajan',active],['Bekleyen ajan',agents?agents.filter(a=>a.phase==='waiting').length:null],['İnceleme',count('review')]];
 if(id==='qa')return [['İnceleme',count('review')],['Tamamlanan',count('done')],['Engelli',count('blocked')]];
 if(id==='archive')return [['Kanıtlı görev',tasks?tasks.filter(t=>(t.evidenceCount??0)>0).length:null],['Tamamlanan',count('done')]];
 if(id==='design')return [['İnceleme',count('review')],['Canlı ajan',agents?.length??null]];
 if(id==='tech')return [['OpenBot ajanı',agents?.length??null],['Çalışıyor',active],['Engelli görev',count('blocked')]];
 return [];
}
export const metricText=v=>v===null||v===undefined?'Doğrulanmadı':String(v);
