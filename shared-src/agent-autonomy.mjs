import {displayAgentName} from './agent-display-name.mjs';
// Local office simulation only. Never schedules provider work, sends messages,
// calls external services or claims that a simulated event is an OpenBot action.
const VERSION=1;
const DEFAULT_KEY='ajan-hq-agent-autonomy-v1';
const safeId=/^[\p{L}\p{N}_.:-]{1,128}$/u;
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const num=(n,d=0)=>Number.isFinite(n)?n:d;
const counter=n=>Math.floor(clamp(num(n),0,1e6));
const cleanId=v=>typeof v==='string'&&safeId.test(v)?v:null;
const hash32=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const random=s=>hash32(s)/4294967296;
const safeLabel=v=>String(v??'').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,35);
const zoneType=z=>String(typeof z==='string'?z:z?.type??z?.kind??z?.category??[z?.id,z?.label??z?.title].filter(Boolean).join(' ')).toLowerCase();
const roleType=r=>String(r??'').toLowerCase().slice(0,32);
const agentOf=(a,role)=>{const x=typeof a==='string'?{id:a,role}:a;const id=cleanId(x?.id??x?.agentId);return id?{...x,id,role:roleType(x?.profile?.role??x?.role??role),name:safeLabel(displayAgentName(x))||'Ajan'}:null};
const zoneOf=z=>{const x=typeof z==='string'?{id:z}:z;const id=cleanId(x?.id??x?.zoneId);return id?{...x,id,type:zoneType(x)}:null};
const busyPattern=/^(running|working|active|in[_ -]?progress|review|executing|speaking|busy|processing|thinking)$/i;
const inactivePattern=/^(offline|disconnected|paused|stopped|disabled|unavailable)$/i;
const setHas=(s,id)=>s instanceof Set?s.has(id):Array.isArray(s)?s.includes(id):false;
function eligible(a,c={}){
 if(!a||c.enabled===false||c.connected===false||c.meeting===true||c.paused||c.offline||c.speaking||c.busy||a.online===false||a.offline||a.speaking||a.busy||a.isWorking)return false;
 const state=String(a.actualStatus??a.providerStatus??a.phase??a.status??'');
 if(busyPattern.test(state)||inactivePattern.test(state))return false;
 return !['busyIds','offlineIds','speakingIds','blockedIds','runningIds'].some(k=>setHas(c[k],a.id));
}
const preferenceTypes=['coffee','lounge','archive','design','technical','meeting','boss','work','walk'];
const category=z=>{
 const s=zoneType(z);
 if(/coffee|cafe|kitchen|mola|kahve/.test(s))return 'coffee';
 if(/lounge|rest|relax|dinlen/.test(s))return 'lounge';
 if(/archive|library|quiet|research|arşiv|kutup/.test(s))return 'archive';
 if(/design|studio|creative|tasar/.test(s))return 'design';
 if(/tech|control|engineering|quality|teknik/.test(s))return 'technical';
 if(/meeting|conference|toplant/.test(s))return 'meeting';
 if(/boss|manager|management|yonet/.test(s))return 'boss';
 if(/work|desk|station|masa/.test(s))return 'work';
 return 'walk';
};
const roleLikes=r=>/research|knowledge|archive/.test(r)?['archive','technical']:/creative|design|product/.test(r)?['design','lounge']:/engineering|qa|tech/.test(r)?['technical','work']:/boss|lead|manager|ops|finance/.test(r)?['boss','meeting']:['walk','coffee'];
const topics=Object.freeze({
 coffee:[['Kısa bir mola iyi geliyor.','Evet, dinlenip daha sakin düşünebiliriz.'],['Kahve köşesinde biraz soluklanalım mı?','Olur, kısa bir sohbet iyi olur.']],
 archive:[['Sessiz bir köşe bazen en iyi fikirleri getiriyor.','Katılıyorum, not almak düşüncelerimizi toparlar.'],['Bilgiyi düzenlemek gerçekten işe yarıyor.','Bir fikri küçük parçalara ayırınca daha anlaşılır oluyor.']],
 design:[['Basit ve anlaşılır tasarımlar bana daha iyi geliyor.','Detaylar yerinde olduğunda sadelik çok daha etkili.'],['Bir fikre farklı açıdan bakmayı seviyorum.','Ben de; bazen küçük bir değişiklik büyük fark yaratır.']],
 technical:[['Önce küçük bir deneme yapmak mantıklı.','Kesinlikle, sonucu gözlemleyip sonra iyileştirmek daha iyi.'],['Düzenli ve ölçülebilir ilerlemeyi seviyorum.','Acele etmeden bir adımı tamamlayıp diğerine geçebiliriz.']],
 meeting:[['Farklı bakış açıları güzel fikirler getiriyor.','Birbirimizi dinlemek iyi bir başlangıç.'],['Görevleri açık ve küçük parçalarda düşünmek faydalı.','Evet, herkesin katkısı daha anlaşılır olur.']],
 lounge:[['Biraz dinlenmeye ihtiyacımız olabilir.','Kısa molalar günün ritmini dengeler.'],['Bugün ofisin sakin köşeleri güzel.','Böyle aralar fikirlerimizi toplamaya yardımcı olur.']],
 walk:[['Ofiste biraz dolaşmak iyi geliyor.','Evet, yer değiştirmek düşünceleri tazeleyebilir.'],['Birbirimizin bakış açısından öğrenebiliriz.','Katılıyorum, kısa bir sohbet bile yeni fikir verebilir.']]
});
const defaultStorage=()=>{try{return globalThis.localStorage??null}catch{return null}};
const memoryKinds=new Set(['simulated-visit','simulated-dialogue','verified-outcome']);
const numAt=n=>Math.max(0,Math.floor(num(n)));
function safeMemory(entry){
 if(!entry||!memoryKinds.has(entry.kind))return null;
 const at=numAt(entry.at);
 if(entry.kind==='simulated-visit'){const zoneId=cleanId(entry.zoneId);return zoneId?{kind:entry.kind,at,zoneId,simulated:true}:null}
 if(entry.kind==='simulated-dialogue'){const partnerId=cleanId(entry.partnerId);return partnerId?{kind:entry.kind,at,partnerId,topic:preferenceTypes.includes(entry.topic)?entry.topic:'walk',simulated:true}:null}
 return ['completion','failure'].includes(entry.outcome)&&/^[a-f0-9]{64}$/.test(entry.eventHash??'')?{kind:entry.kind,at,outcome:entry.outcome,eventHash:entry.eventHash,simulated:false}:null;
}
const safeStats=s=>({visits:counter(s?.visits),dialogues:counter(s?.dialogues),completions:counter(s?.completions),failures:counter(s?.failures)});
function sanitizeMap(m,limit){
 const out=Object.create(null);
 for(const [k,v] of Object.entries(m&&typeof m==='object'?m:{}).filter(([k])=>cleanId(k)).sort((a,b)=>num(b[1]?.at)-num(a[1]?.at)).slice(0,limit)){out[k]={count:counter(v?.count),at:numAt(v?.at)}}
 return out;
}
export function createAgentAutonomy({storage=defaultStorage(),clock=()=>Date.now(),seed='aja-hq',limits={},storageKey=DEFAULT_KEY}={}){
 const cap={agents:Math.floor(clamp(num(limits.agents,64),2,128)),memory:Math.floor(clamp(num(limits.memory,24),1,64)),seen:Math.floor(clamp(num(limits.seen,64),1,256)),links:Math.floor(clamp(num(limits.links,24),1,64)),dialogueMs:Math.floor(clamp(num(limits.dialogueMs,90000),1000,900000)),visitMs:Math.floor(clamp(num(limits.visitMs,20000),1000,600000))};
 const states=new Map();let lastClock=0,writeCount=0,storeHealthy=!!storage;
 const now=()=>lastClock=Math.max(lastClock,numAt(clock()));
 const fresh=at=>({at,ephemeral:true,stats:safeStats(),memories:[],seenEvents:[],visits:Object.create(null),partners:Object.create(null),lastVisit:0,lastDialogue:0,energy:.8,social:.55,focus:.7});
 function parseState(raw){
  const s=fresh(numAt(raw?.at));s.ephemeral=false;s.stats=safeStats(raw?.stats);s.memories=(Array.isArray(raw?.memories)?raw.memories:[]).map(safeMemory).filter(Boolean).slice(-cap.memory);
  s.seenEvents=(Array.isArray(raw?.seenEvents)?raw.seenEvents:[]).filter(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)).slice(-cap.seen);
  s.visits=sanitizeMap(raw?.visits,cap.links);s.partners=sanitizeMap(raw?.partners,cap.links);
  s.lastVisit=numAt(raw?.lastVisit);s.lastDialogue=numAt(raw?.lastDialogue);
  s.energy=clamp(num(raw?.energy,.8));s.social=clamp(num(raw?.social,.55));s.focus=clamp(num(raw?.focus,.7));return s;
 }
 try{const raw=JSON.parse(storage?.getItem(storageKey)??'null');if(raw?.version===VERSION&&Array.isArray(raw.agents))for(const row of raw.agents.slice(-cap.agents))if(Array.isArray(row)&&cleanId(row[0])){const s=parseState(row[1]);states.set(row[0],s);lastClock=Math.max(lastClock,s.at)}}catch{storeHealthy=false}
 const save=()=>{if(!storage)return false;try{storage.setItem(storageKey,JSON.stringify({version:VERSION,agents:[...states.entries()].filter(([,s])=>!s.ephemeral)}));writeCount++;return true}catch{storeHealthy=false;return false}};
 function state(a,touch=false){let s=states.get(a.id);if(!s){s=fresh(now());if(states.size>=cap.agents){const ephemeral=[...states].find(([,v])=>v.ephemeral)?.[0];if(ephemeral)states.delete(ephemeral);else if(touch)states.delete(states.keys().next().value)}if(states.size<cap.agents)states.set(a.id,s)}if(touch){s.ephemeral=false;states.delete(a.id);states.set(a.id,s)}return s}
 const append=(s,m)=>{s.memories.push(m);if(s.memories.length>cap.memory)s.memories.splice(0,s.memories.length-cap.memory)};
 const relation=(map,id,t)=>{map[id]={count:counter((map[id]?.count??0)+1),at:t};const keys=Object.keys(map);if(keys.length>cap.links){keys.sort((a,b)=>map[a].at-map[b].at);delete map[keys[0]]}};
 function profile(input,role){
  const a=agentOf(input,role);if(!a)return null;const r=key=>random(seed+'|'+a.id+'|'+a.role+'|'+key),traits={sociability:.2+.7*r('social'),curiosity:.25+.7*r('curiosity'),focus:.25+.7*r('focus'),warmth:.25+.7*r('warmth'),restlessness:.15+.75*r('restlessness')};
  const liked=roleLikes(a.role),preferences=Object.fromEntries(preferenceTypes.map(k=>[k,.15+.45*r('zone:'+k)+(liked.includes(k)?.3:0)]));
  return {id:a.id,role:a.role,traits,preferences,style:traits.sociability>.55?'konuşkan':traits.focus>.66?'ölçülü':'sakin'};
 }
 function needs(s,t=now()){
  const minutes=clamp((t-s.at)/60000,0,180);
  return {energy:clamp(s.energy-minutes*.003),social:clamp(s.social-minutes*.004),focus:clamp(s.focus-minutes*.0025)};
 }
 function commitNeeds(s,t,kind){const n=needs(s,t);s.energy=n.energy;s.social=n.social;s.focus=n.focus;s.at=t;if(kind==='dialogue'){s.social=clamp(s.social+.18);s.energy=clamp(s.energy-.03)}else if(kind==='coffee'||kind==='lounge'){s.energy=clamp(s.energy+.2);s.focus=clamp(s.focus+.08)}else if(kind==='archive'||kind==='technical'||kind==='design'){s.focus=clamp(s.focus+.14);s.energy=clamp(s.energy-.025)}else{s.energy=clamp(s.energy-.04);s.focus=clamp(s.focus+.02)}}
 function rankZones(input,zones=[],context={}){
  const a=agentOf(input);if(!eligible(a,context))return [];const p=profile(a),s=state(a),t=now(),n=needs(s,t),current=cleanId(context.currentZone??context.zoneId??a.zoneId);
  return zones.map(zoneOf).filter(z=>z&&z.id!==current&&!z.closed&&!z.disabled&&(num(z.capacity,Infinity)>num(z.occupancy,0))).map(z=>{
   const cat=category(z),recent=s.visits[z.id],repetition=recent?clamp(1-(t-recent.at)/300000)*.6:0;
   const need=cat==='coffee'||cat==='lounge'?(1-n.energy)*.6:cat==='meeting'?(1-n.social)*p.traits.sociability*.7:cat==='archive'||cat==='technical'||cat==='design'?(1-n.focus)*.35:cat==='walk'?p.traits.restlessness*.25:0;
   const score=p.preferences[cat]+need+random(seed+'|'+a.id+'|'+z.id+'|'+Math.floor(t/30000))*.09-repetition;
   return {id:z.id,zone:z,category:cat,score};
  }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 }
 function rankAgents(input,candidates=[],context={}){
  const a=agentOf(input);if(!eligible(a,context))return [];const s=state(a),p=profile(a),t=now(),n=needs(s,t);if(s.stats.dialogues>0&&t-s.lastDialogue<cap.dialogueMs)return [];
  return candidates.map(v=>agentOf(v)).filter(b=>b&&b.id!==a.id&&eligible(b,context)).map(b=>{
   const other=state(b),q=profile(b),link=s.partners[b.id];if((other.stats.dialogues>0&&t-other.lastDialogue<cap.dialogueMs)||(link&&t-link.at<cap.dialogueMs*2))return null;
   const affinity=1-Math.abs(p.traits.warmth-q.traits.warmth),novelty=link?1/(1+link.count):1;
   return {id:b.id,agent:b,score:affinity*.25+novelty*.25+p.traits.sociability*.2+(1-n.social)*.25+random(seed+'|'+a.id+'|'+b.id+'|'+Math.floor(t/30000))*.05};
  }).filter(Boolean).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 }
 function recordVisit(input,zone,meta={}){
  const a=agentOf(input),z=zoneOf(zone);if(!a||!z||!eligible(a,meta))return false;const s=state(a,true),t=now(),prior=s.visits[z.id];
  if(prior&&t-prior.at<cap.visitMs)return false;
  commitNeeds(s,t,category(z));s.lastVisit=t;s.stats.visits=counter(s.stats.visits+1);relation(s.visits,z.id,t);append(s,{kind:'simulated-visit',at:t,zoneId:z.id,simulated:true});save();return true;
 }
 function startDialogue(input,other,context={}){
  const a=agentOf(input),b=agentOf(other);if(!a||!b||a.id===b.id||!rankAgents(a,[b],context).length)return null;
  const t=now(),s=state(a,true),o=state(b,true),cat=category(context.zone??context.zoneId??'walk'),topic=topics[cat]?cat:'walk';
  const options=topics[topic],choice=options[Math.floor(random(seed+'|'+a.id+'|'+b.id+'|'+Math.floor(t/30000))*options.length)];
  const turns=[{agentId:a.id,text:choice[0],simulated:true},{agentId:b.id,text:choice[1],simulated:true}];
  if(profile(a).traits.sociability>.65&&profile(b).traits.warmth>.55)turns.push({agentId:a.id,text:'Kısa sohbet için teşekkürler.',simulated:true});
  for(const [self,partner] of [[s,b],[o,a]]){commitNeeds(self,t,'dialogue');self.lastDialogue=t;self.stats.dialogues=counter(self.stats.dialogues+1);relation(self.partners,partner.id,t);append(self,{kind:'simulated-dialogue',at:t,partnerId:partner.id,topic,simulated:true})}
  save();return {kind:'simulated-dialogue',simulated:true,at:t,topic,participants:[a.id,b.id],turns};
 }
 async function observe(input,event){
  const a=agentOf(input),raw=String(event?.outcome??event?.kind??event?.type??'').toLowerCase(),outcome=/^(completion|completed|success|succeeded|run_completed|run.completed)$/.test(raw)?'completion':/^(failure|failed|error|run_failed|run.failed)$/.test(raw)?'failure':null,eventId=event?.eventId??event?.id;
  if(!a||event?.verified!==true||!['completion','failure'].includes(outcome)||typeof eventId!=='string'||eventId.length<1||eventId.length>512||!globalThis.crypto?.subtle)return false;
  // Only a domain-separated digest is retained; no prompt, task name, text, raw
  // provider ID, output, tool arguments or transcript is persisted.
  const bytes=new TextEncoder().encode('HQ/agent-memory/v1|'+a.id+'|'+eventId);
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  const s=state(a,true);if(s.seenEvents.includes(h))return false;const t=now();
  s.seenEvents.push(h);if(s.seenEvents.length>cap.seen)s.seenEvents.shift();s.stats[outcome==='completion'?'completions':'failures']=counter(s.stats[outcome==='completion'?'completions':'failures']+1);
  append(s,{kind:'verified-outcome',at:t,outcome,eventHash:h,simulated:false});save();return true;
 }
 function inspect(input){const a=agentOf(input);if(!a)return null;const s=state(a),p=profile(a),n=needs(s),stats={...s.stats},xp=Math.min(1e6,stats.visits+2*stats.dialogues+3*stats.completions+stats.failures);
  return {profile:p,needs:n,growth:{xp,level:Math.min(100,1+Math.floor(Math.sqrt(xp/5))),simulationOnly:true},stats,memories:s.memories.map(m=>({...m})),eligible:eligible(a),storageHealthy:storeHealthy};
 }
 function clear(input){const a=agentOf(input);if(!a)return false;const removed=states.delete(a.id);if(removed)save();return removed}
 function advance(input,context={}){const a=agentOf(input);if(!a)return null;const t=now();return {at:t,needs:needs(state(a),t),eligible:eligible(a,context)}}
 return {profile,rankZones,rankAgents,recordVisit,startDialogue,observe,inspect,advance,clear,isEligible:(input,context)=>eligible(agentOf(input),context),metrics:()=>({agents:states.size,storageWrites:writeCount,limits:{...cap},providerCalls:0,networkCalls:0})};
}

