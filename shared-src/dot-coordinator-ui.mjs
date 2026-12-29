// Explicit Dot lifecycle data is a separate read-only display source, never OpenBot.
export const DOT_SOURCE='dot-explicit-lifecycle';
export const DOT_TTL=180000,DOT_HISTORY_TTL=360000;
const ID=/^[a-f0-9]{24}$/i,MODEL=/^agent-model-(?:0[1-9]|1[0-9]|20)$/;
const BASE=/^(?:aisha_formal|andre_casual|arjun_smart|daniel_formal|emma_casual|kenji_formal|leo_smart|mei_casual|olivia_smart|sophia_formal)$/;
const phaseSet=new Set(['working','idle','completed','failed']);
const label=(v,n=70)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[a-f0-9]{24,}/gi,'[kimlik]').replace(/\s+/g,' ').trim().slice(0,n):'';
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')};
const localId=id=>'dot-ui-'+hash(id)+'-'+hash('office:'+id);
export const dotPhaseText=p=>({working:'Çalışıyor',idle:'Boşta',completed:'Tamamlandı',failed:'Başarısız'})[p]??'Doğrulanmadı';
export const isDotAgent=a=>a?.source===DOT_SOURCE;
const unavailable=()=>({source:DOT_SOURCE,status:'unavailable',observedAt:null,coordinator:null,agents:[],dispatch:false});
function historical(prev,now){
 const at=Date.parse(prev?.observedAt??'');
 return prev&&['connected','stale'].includes(prev.status)&&Number.isFinite(at)&&now-at<=DOT_HISTORY_TTL&&at<=now+5000?{...prev,status:'stale',dispatch:false}:unavailable();
}
export function dotSnapshot(previous,raw,now=Date.now()){
 if(!raw)return historical(previous,now);
 if(raw.source!==DOT_SOURCE||raw.dispatch!==false||!['connected','stale','unavailable'].includes(raw.status))return unavailable();
 if(raw.status==='unavailable')return unavailable();
 const ms=Date.parse(raw.observedAt??'');
 if(!Number.isFinite(ms)||ms>now+5000||now-ms>DOT_HISTORY_TTL)return unavailable();
 const c=raw.coordinator;
 if(c?.id!=='dot-elif'||c.name!=='Elif'||!['working','idle'].includes(c.phase)||!Array.isArray(raw.agents)||raw.agents.length>16)return unavailable();
 const coordinator={id:'dot-elif',source:DOT_SOURCE,name:'Elif',phase:c.phase,role:'Koordinatör',task:'Dot ekibi koordinasyonu',coordinator:true};
 const seen=new Set(),agents=[];
 for(const a of raw.agents){
  if(!ID.test(a?.id??'')||seen.has(a.id)||!phaseSet.has(a.phase))continue;
  seen.add(a.id);
  const name=label(a.name,44),role=label(a.role,45),task=label(a.task,100);
  if(!name||!role||!task)continue;
  agents.push({id:localId(a.id),source:DOT_SOURCE,name:name.toLowerCase()==='boss'?'Dot alt ajanı':name,phase:a.phase,role,task,modelId:MODEL.test(a.modelId??'')?a.modelId:null,coordinator:false});
 }
 return {source:DOT_SOURCE,status:raw.status==='connected'&&now-ms<=DOT_TTL?'connected':'stale',observedAt:new Date(ms).toISOString(),coordinator,agents,dispatch:false};
}
export function parseDotModelCatalog(raw){
 const out=new Map();if(raw?.version!==1||!Array.isArray(raw.models)||raw.models.length>20)return out;
 for(const m of raw.models){
  if(!MODEL.test(m?.id??'')||out.has(m.id)||!BASE.test(m.fallbackAvatar??''))continue;
  const fit=m.calibratedFit,height=Number(m.height),geometrySame=m.geometrySame===true;
  if(!geometrySame&&(!Number.isFinite(height)||height<.8||height>4||!fit||![fit.table,fit.keyboard,fit.chairBack,fit.seat,fit.accessories].every(v=>v===0)||!Number.isFinite(fit.seatY)||fit.seatY<.36||fit.seatY>.46||!Number.isFinite(fit.backZ)||fit.backZ<1.1||fit.backZ>1.18||!(fit.poses>=28)||!(fit.sampled>=10000)))continue;
  out.set(m.id,{modelId:m.id,modelFallback:m.fallbackAvatar,modelHeight:height,modelGeometrySame:geometrySame,modelCalibratedFit:geometrySame?null:{table:0,keyboard:0,chairBack:0,seat:0,accessories:0,seatY:fit.seatY,backZ:fit.backZ,poses:fit.poses,sampled:fit.sampled}});
 }
 return out;
}
export function dotRoster(snapshot,catalog=new Map()){
 if(snapshot?.status!=='connected'||!snapshot.coordinator)return [];
 const rows=[snapshot.coordinator,...snapshot.agents.filter(a=>a.phase==='working'||a.phase==='idle').sort((a,b)=>(a.phase==='working'?0:1)-(b.phase==='working'?0:1))];
 return rows.map(a=>({...a,profile:{role:a.role,task:a.task,avatar:a.coordinator?'sophia_formal':'daniel_formal',...(catalog.get(a.modelId)??{})}}));
}
export const mergedOfficeAgents=(openBot,dot,catalog)=>[...dotRoster(dot,catalog),...(Array.isArray(openBot)?openBot:[])];
export function dotFingerprint(snapshot,catalog){
 return JSON.stringify([snapshot?.status,snapshot?.coordinator?.phase,snapshot?.agents.map(a=>[a.id,a.name,a.phase,a.role,a.task,a.modelId])??[],[...(catalog??new Map()).keys()]]);
}
export function renderDotCoordination(doc,snapshot,{onLocate=()=>{}}={}){
 const $=id=>doc.getElementById(id),panel=$('dotTeam'),status=$('dotStatus'),summary=$('dotSummary'),badge=$('dotNavCount');
 if(!panel||!status||!summary)return;
 const connected=snapshot?.status==='connected',stale=snapshot?.status==='stale',rows=snapshot?.coordinator?[snapshot.coordinator,...snapshot.agents]:[],active=connected?rows.filter(a=>a.phase==='working'||a.phase==='idle').length:0;
 status.textContent=connected?'Dot bağlı · '+active:stale?'Dot son kayıt · güncel değil':'Dot bağlantısı yok';
 status.dataset.connected=String(connected);if(badge)badge.textContent=String(active);
 summary.textContent=connected?'Gerçek Dot ekip yaşam döngüsü · salt okunur. OpenBot Boss bağımsızdır.':stale?'Son kayıtlar bilgi amaçlı; Elif yönetim koltuğu ayrıldı, canlı durum doğrulanmadı.':'Dot yaşam döngüsü doğrulanmadı. Elif’in yönetim koltuğu ayrılmıştır; bu canlı çalışma değildir.';
 const create=(tag,text,klass='')=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(klass)n.className=klass;return n};
 panel.replaceChildren();
 if(!rows.length){panel.append(create('small','Aktif Dot ekibi doğrulanmadı.'));return}
 if(snapshot.observedAt)panel.append(create('small','Son gözlem: '+new Date(snapshot.observedAt).toLocaleTimeString('tr-TR')));
 for(const a of rows){
  const card=create('article','',a.coordinator?'dotTeamCard coordinator':'dotTeamCard'),heading=create('strong',a.name),phase=create('span',connected?dotPhaseText(a.phase):'Son kayıt: '+dotPhaseText(a.phase),'dotPhase');
  card.append(heading,phase,create('p',a.role+' · '+(a.coordinator?'Dot koordinatörü':'Dot alt ajanı')),create('small',a.task));
  if(connected&&(a.phase==='working'||a.phase==='idle')){const btn=create('button','3B konumunu göster','taskRow');btn.type='button';btn.onclick=()=>onLocate(a.id);card.append(btn)}
  panel.append(card);
 }
};
