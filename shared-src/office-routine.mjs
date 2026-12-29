// Daily office rhythm is local visual behavior, never a provider work signal.
const safe=/^[\p{L}\p{N}_.:-]{1,128}$/u;
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')};
const int=(v,d)=>Number.isFinite(v)?Math.floor(v):d;
const defs=Object.freeze({
 coffee:{label:'Kahve molası',zones:['coffee','bistro'],solo:true},
 meal:{label:'Öğle molası',zones:['bistro','coffee','lounge'],solo:true},
 book:{label:'Kitaplık ziyareti',zones:['library','archive'],solo:true},
 plant:{label:'Bitkilere göz atma',zones:['winter-garden','living','lounge'],solo:true},
 meeting:{label:'Görsel toplantı çağrısı',zones:['meeting'],solo:false},
 rest:{label:'Sakin dinlenme',zones:['living','lounge','winter-garden','coffee'],solo:true}
});
const aliases={bistro:'meal',library:'book',read:'book',garden:'plant',water:'plant',bell:'meeting',lunch:'meal'};
const periods=[
 {id:'morning',start:420,end:630,label:'Sabah ritmi',types:['coffee','plant']},
 {id:'midday',start:690,end:870,label:'Öğle ritmi',types:['meal','rest']},
 {id:'afternoon',start:870,end:1080,label:'Öğleden sonra ritmi',types:['book','plant','coffee']},
 {id:'evening',start:1080,end:1320,label:'Günün sonu ritmi',types:['rest','book','plant']}
];
const idOf=a=>typeof a?.id==='string'&&safe.test(a.id)?a.id:null;
const defaultStorage=()=>{try{return globalThis.localStorage??null}catch{return null}};
const eligible=(agent,c={})=>!!idOf(agent)&&agent.phase==='idle'&&agent.source!=='dot-explicit-lifecycle'&&agent.name!=='boss'&&c.connected!==false&&!c.busy&&!c.speaking&&!c.meeting;
const zoneIds=zones=>new Set((zones??[]).map(z=>typeof z==='string'?z:z?.id).filter(Boolean));
export function officeIntent(type,options={}){
 const agentId=options?.agentId??null;
 const key=Object.hasOwn(aliases,type)?aliases[type]:type,d=Object.hasOwn(defs,key)?defs[key]:null;
 if(!d||agentId!==null&&(typeof agentId!=='string'||!safe.test(agentId)))return null;
 return {type:key,label:d.label,zoneIds:[...d.zones],solo:d.solo,agentId,source:'interactive',simulated:true};
}
// Only the actual connected provider phase supports a generic work visual.
// The current OpenBot source carries no verified tool/task-kind event.
export function verifiedWorkVisual(agent,{connected=false}={}){
 if(!connected||agent?.source==='dot-explicit-lifecycle'||agent?.phase!=='working')return null;
 return {pose:'running',label:'Doğrulanmış çalışma durumu',evidence:'openbot-working-phase',specificTask:null,taskKindVerified:false};
}
export function createOfficeRoutine({clock=()=>Date.now(),offsetMinutes=180,storage=defaultStorage(),key='hq-office-routine-v1',seed='office-rhythm',limit=128}={}){
 const cap=Math.max(8,Math.min(256,int(limit,128))),offset=Math.max(-720,Math.min(840,int(offsetMinutes,180))),marks=new Map();
 const states=new Set(['started','arrived','completed','preempted']),tokenPattern=/^\d{4}-\d{2}-\d{2}\|(?:morning|midday|afternoon|evening)\|[a-f0-9]{8}$/;
 let writes=0,storageHealthy=!!storage;
 try{const raw=JSON.parse(storage?.getItem(key)??'null');if(raw?.version===1&&Array.isArray(raw.marks))for(const row of raw.marks.slice(-cap)){if(Array.isArray(row)&&tokenPattern.test(row[0])&&states.has(row[1]?.state)&&Number.isFinite(row[1]?.at))marks.set(row[0],{state:row[1].state,at:row[1].at})}}catch{storageHealthy=false}
 const save=()=>{try{if(storage){storage.setItem(key,JSON.stringify({version:1,marks:[...marks]}));writes++}}catch{storageHealthy=false}};
 function time(){const at=Number(clock()),d=new Date((Number.isFinite(at)?at:0)+offset*60000);return {at:Number.isFinite(at)?at:0,day:d.toISOString().slice(0,10),minute:d.getUTCHours()*60+d.getUTCMinutes()}}
 function current(){const t=time(),period=periods.find(p=>t.minute>=p.start&&t.minute<p.end);return {...t,daypart:period?.id??'quiet',label:period?.label??'Sakin zaman'}}
 function plan(agent,zones,context={}){
  if(!eligible(agent,context))return null;const t=time(),p=periods.find(p=>t.minute>=p.start&&t.minute<p.end);if(!p)return null;
  const agentId=idOf(agent),finger=hash(seed+'|'+agentId),token=t.day+'|'+p.id+'|'+finger;
  if(marks.has(token))return null;
  const jitter=parseInt(hash(token+'|due'),16)%46;
  if(t.minute<p.start+jitter)return null;
  const choices=zoneIds(zones),start=parseInt(hash(token+'|intent'),16)%p.types.length;
  for(let i=0;i<p.types.length;i++){
   const type=p.types[(start+i)%p.types.length],intent=officeIntent(type,{agentId});
   const available=intent.zoneIds.filter(x=>choices.has(x));if(!available.length)continue;
   return {...intent,zoneIds:available,source:'routine',daypart:p.id,daypartLabel:p.label,token,simulated:true};
  }
  return null;
 }
 function mark(intent,state){
  if(intent?.source!=='routine'||intent.simulated!==true||!tokenPattern.test(intent.token??'')||!states.has(state))return false;
  const old=marks.get(intent.token),t=time();
  if(state==='started'){
   if(old||intent.token!==t.day+'|'+intent.daypart+'|'+hash(seed+'|'+intent.agentId))return false;
  }else if(!old||old.state==='completed'||old.state==='preempted'||old.state===state||(state==='completed'&&old.state!=='arrived'))return false;
  marks.delete(intent.token);marks.set(intent.token,{state,at:t.at});while(marks.size>cap)marks.delete(marks.keys().next().value);save();return true;
 }
 function inspect(agent){
  const id=idOf(agent);if(!id)return null;const t=current(),finger=hash(seed+'|'+id);
  return {day:t.day,daypart:t.daypart,label:t.label,marks:periods.map(p=>({daypart:p.id,state:marks.get(t.day+'|'+p.id+'|'+finger)?.state??'not-started'})),simulated:true};
 }
 return {plan,current,mark,inspect,metrics:()=>({marks:marks.size,writes,storageHealthy,networkCalls:0,providerCalls:0})};
}
