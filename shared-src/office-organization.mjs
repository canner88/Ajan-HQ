import {displayAgentName} from './agent-display-name.mjs';
import {HQ_PROJECT,scopePortfolio} from './hq-workflow.mjs';
// Company organization is an HQ presentation and planning policy. It does
// not update provider profile names, capabilities, permissions or actual jobs.
export const OFFICE_DEPARTMENTS=Object.freeze([
 Object.freeze({id:'operations',title:'Yönetim ve operasyon',short:'Operasyon',mission:'Öncelikler, planlama, iş akışı ve sistem düzeni',leadKey:'boss',accent:'#b59c68'}),
 Object.freeze({id:'engineering',title:'Ürün ve yazılım mühendisliği',short:'Mühendislik',mission:'Ürün prototipi, mimari, hata düzeltme ve kod inceleme',leadKey:'ultron',accent:'#83a9bc'}),
 Object.freeze({id:'creative',title:'Tasarım, 3B ve ses',short:'Yaratıcı stüdyo',mission:'Görsel kalite, 3B varlık, animasyon ve ses',leadKey:'Blender Artist',accent:'#ba8f9c'}),
 Object.freeze({id:'knowledge-quality',title:'Araştırma, bilgi ve kalite',short:'Bilgi ve kalite',mission:'Kaynak doğrulama, dokümantasyon, beceriler ve bağımsız QA',leadKey:'Dr. Eggbot',accent:'#91af8f'}),
 Object.freeze({id:'integrations',title:'İletişim ve entegrasyon',short:'Entegrasyon',mission:'Bağlantılar, izinli iletişim, MCP ve kanal güvenilirliği',leadKey:'Slack Orchestrator',accent:'#8bb8ab'})
]);
const raw=[
 ['boss','operations','Operasyon direktörü',true,['operations','elif']],
 ['Görev Masası','operations','Görev ve teslimat planlayıcısı',false,['operations','product']],
 ['Workflow builder','operations','İş akışı ve otomasyon uzmanı',false,['operations']],
 ['jarvis','operations','Sistem operasyon ve altyapı uzmanı',false,['operations','support']],
 ['ultron','engineering','Teknik mimari lideri',true,['engineering']],
 ['Oyun Geliştirici','engineering','Ürün prototip ve yazılım mühendisi',false,['product','engineering']],
 ['Bug Fixer','engineering','Hata düzeltme ve bakım mühendisi',false,['engineering','qa']],
 ['claude','engineering','Kod inceleme mühendisi',false,['qa','engineering']],
 ['Blender Artist','creative','Görsel tasarım lideri',true,['creative']],
 ['3D Printer','creative','3B varlık ve üretim uzmanı',false,['creative']],
 ['Blender Motion Artist','creative','Karakter hareket ve animasyon uzmanı',false,['creative']],
 ['Ses Mühendisi','creative','Ses ve konuşma deneyimi uzmanı',false,['creative']],
 ['Dr. Eggbot','knowledge-quality','Bağımsız kalite ve doğrulama lideri',true,['qa']],
 ['dr eggbot v2','knowledge-quality','Teknik araştırma ve değerlendirme analisti',false,['research','qa']],
 ['rea','knowledge-quality','Kaynak ve bilgi araştırmacısı',false,['research','knowledge']],
 ['Copy Editor','knowledge-quality','Dokümantasyon ve editörlük uzmanı',false,['knowledge']],
 ['Skill Smith','knowledge-quality','Beceri ve bilgi altyapısı mühendisi',false,['knowledge','operations']],
 ['Slack Orchestrator','integrations','Entegrasyon ve iletişim lideri',true,['operations','support']],
 ['Telegram Orchestrator','integrations','Telegram ve araç entegrasyon uzmanı',false,['operations','support']],
 ['WhatsApp Orchestrator','integrations','WhatsApp ve güvenli iletişim uzmanı',false,['operations','support']]
];
export const OFFICE_ORG_ASSIGNMENTS=Object.freeze(raw.map(([canonicalKey,department,orgRole,lead,queueRoles],rank)=>Object.freeze({canonicalKey,department,orgRole,lead,queueRoles:Object.freeze(queueRoles),rank})));
const byKey=new Map(OFFICE_ORG_ASSIGNMENTS.map(a=>[a.canonicalKey,a])),deptById=new Map(OFFICE_DEPARTMENTS.map(a=>[a.id,a]));
const ID=/^[a-f0-9]{24}$/,TASK=/^[a-z0-9][a-z0-9_-]{0,99}$/,PHASES=new Set(['working','waiting','idle','unknown']),TSTATUS=new Set(['running','queued','review','blocked','awaiting_owner','done']);
const txt=(v,n=150)=>typeof v==='string'?v.replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,n):'';
/** Require actual named canonical profile, not identity guessed from visible
 * alias, current phase, arbitrary array order, or a provider/model name. */
export function organizationAssignment(agent){
 if(!ID.test(agent?.id??''))return null;
 const key=agent?.profile?.name;
 if(typeof key!=='string')return null;
 return byKey.get(key)??null;
}
export function organizationDepartment(agent){return organizationAssignment(agent)?.department??null;}
export function orderedOrganizationRoster(agents=[]){
 return [...agents].sort((a,b)=>(a?.id==='dot-elif'?-1:organizationAssignment(a)?.rank??1000)-(b?.id==='dot-elif'?-1:organizationAssignment(b)?.rank??1000));
}
function taskLink(agent,portfolio,rawPortfolio){
 const link=agent?.profile?.relatedTask;if(!TASK.test(link??''))return {state:'unlinked',ready:null,task:null,unmet:0,gate:'Kaydedilmiş görev bağlantısı yok.'};
 const task=portfolio?.tasks?.find(t=>t.id===link);
 if(!task){const external=rawPortfolio?.tasks?.some(t=>t.id===link&&t.project!==HQ_PROJECT);return {state:external?'out-of-scope':'unverified',ready:null,task:null,unmet:0,gate:external?'Bu proje ortak HQ kapsamı dışında.':'HQ görev bağlantısı doğrulanmadı.'};}
 const ds=Array.isArray(task.depends)?task.depends:[],unmet=ds.filter(id=>!portfolio.tasks.some(t=>t.id===id&&t.status==='done')).length,status=TSTATUS.has(task.status)?task.status:'unknown';
 const ready=status==='queued'&&unmet===0;
 const gates={queued:ready?'Önkoşullar tamam; başlatmak ayrı yetki ister.':'Önkoşul kabulü bekleniyor.',running:'Kuyruk aktif; sağlayıcı durumu ayrıca gösterilir.',review:'Bağımsız kalite kabulü bekleniyor.',blocked:'Engel çözülmeli.',awaiting_owner:'Kullanıcı kararı bekleniyor.',done:'Kuyrukta tamamlandı.',unknown:'Görev durumu doğrulanmadı.'};
 return {state:'linked',ready,unmet,task:{id:task.id,title:txt(task.title)||task.id,status},gate:gates[status]};
}
const skillNames=p=>[...new Set((Array.isArray(p?.skills)?p.skills:[]).map(x=>txt(typeof x==='string'?x:x?.name,85)).filter(Boolean))].slice(0,12);
const countPhase=(members,p)=>members.filter(a=>a.phase===p).length;
/** Organizational lead = local company convention, not provider privilege or
 * a verified parent-child agent relation. Actual status is always from presence. */
export function buildOfficeOrganization({presence,portfolio,dotPresence}={}){
 const live=presence?.status==='connected'&&Array.isArray(presence.agents),input=Array.isArray(presence?.agents)?presence.agents:[],hq=scopePortfolio(portfolio),ids=new Set(),keys=new Set(),members=[],unmapped=[];
 for(const agent of input){if(!ID.test(agent?.id??'')||ids.has(agent.id))continue;ids.add(agent.id);const a=organizationAssignment(agent);
  if(!a||keys.has(a.canonicalKey)){unmapped.push({id:agent.id,name:displayAgentName(agent),role:txt(agent.profile?.role),phase:live&&PHASES.has(agent.phase)?agent.phase:'unknown'});continue;}
  keys.add(a.canonicalKey);
  members.push({id:agent.id,name:displayAgentName(agent),actualRole:txt(agent.profile?.role)||'OpenBot ajanı',orgRole:a.orgRole,department:a.department,lead:a.lead,rank:a.rank,queueRoles:[...a.queueRoles],skills:skillNames(agent.profile),profileApplied:agent.profile?.providerAssignment==='applied'&&agent.profile?.dispatch===false,phase:live&&PHASES.has(agent.phase)?agent.phase:'unknown',live,taskLink:taskLink(agent,hq,portfolio)});
 }
 const departments=OFFICE_DEPARTMENTS.map(d=>{const rows=members.filter(a=>a.department===d.id).sort((a,b)=>a.rank-b.rank),planned=OFFICE_ORG_ASSIGNMENTS.filter(a=>a.department===d.id).length;return {...d,members:rows,planned,lead:rows.find(a=>a.lead)??null,counts:{working:countPhase(rows,'working'),waiting:countPhase(rows,'waiting'),idle:countPhase(rows,'idle'),unknown:countPhase(rows,'unknown')}};});
 const coordinator=dotPresence?.status==='connected'&&dotPresence?.coordinator?.id==='dot-elif'&&dotPresence.coordinator.name==='Elif',executive={id:'dot-elif',name:'Elif',orgRole:'Genel müdür • koordinatör',role:'Yönetim, görev öncelikleri ve bağımsız kalite denetimi',phase:coordinator&&['working','idle'].includes(dotPresence.coordinator.phase)?dotPresence.coordinator.phase:'unknown',live:coordinator};
 const manager=members.find(a=>a.rank===0)??null,counts={planned:20,mapped:members.length,unmapped:unmapped.length,working:countPhase(members,'working'),waiting:countPhase(members,'waiting'),idle:countPhase(members,'idle'),unknown:countPhase(members,'unknown'),linked:members.filter(a=>a.taskLink.state==='linked').length,readyLinks:members.filter(a=>a.taskLink.ready===true).length,localQueueTasks:hq?.tasks.length??null};
 return {status:live?'connected':'unavailable',executive,manager,departments,unmapped,counts,dispatch:false,scope:HQ_PROJECT};
}
/** Role candidates are organizational recommendations, not assigned jobs.
 * Use exact role tags only and preserve actual task linkage as first priority. */
export function organizationCandidatesForTask(task,organization){
 if(task?.project!==HQ_PROJECT||!TASK.test(task.id??'')||typeof task.role!=='string'||task.status==='done')return [];
 return organization.departments.flatMap(d=>d.members).filter(m=>m.live&&(m.taskLink.task?.id===task.id||(m.phase==='idle'&&m.profileApplied===true&&m.queueRoles.includes(task.role)&&(m.taskLink.state==='unlinked'||m.taskLink.task?.status==='done')))).map(m=>({id:m.id,name:m.name,department:m.department,orgRole:m.orgRole,actualRole:m.actualRole,phase:m.phase,linked:m.taskLink.task?.id===task.id,queueRoleMatch:m.queueRoles.includes(task.role),recommendationOnly:true})).sort((a,b)=>Number(b.linked)-Number(a.linked)||Number(b.phase==='idle')-Number(a.phase==='idle')||a.name.localeCompare(b.name,'tr'));
}
const phases={working:'Çalışıyor',waiting:'Bekliyor',idle:'Boşta',unknown:'Doğrulanmadı'},taskLabels={running:'Kuyruk aktif',queued:'Sırada',review:'QA bekliyor',blocked:'Engelli',awaiting_owner:'Onay bekliyor',done:'Tamamlandı',unknown:'Bilinmiyor'};
const make=(tag,content,cls)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e;};
function button(label,click,disabled=false){const b=make('button',label,'hqOrgButton');b.disabled=disabled;b.onclick=click;return b;}
function pill(label,cls=''){return make('span',label,'hqOrgPill '+cls)}
/** Mount one company organization chart. The caller controls visibility and
 * refresh cadence; no network calls, no provider writes or dispatch. */
export function mountOfficeOrganization({container,onInspect=()=>{},onTask=()=>{},onCoordination=()=>{}}={}){
 if(!container)throw Error('Organization container required');
 container.classList?.add('hqOfficeOrganization');let current=buildOfficeOrganization();
 function memberCard(m){const c=make('article',undefined,'hqOrgMember');const top=make('div',undefined,'hqOrgMemberTop');top.append(make('strong',m.name),pill(phases[m.phase]??'Doğrulanmadı',m.phase));c.append(top,make('span',m.orgRole,'hqOrgRole'),make('small','Gerçek profil: '+m.actualRole,'hqOrgMuted'));
  if(m.lead)c.append(pill('Bölüm sorumlusu','lead'));const skills=make('div',undefined,'hqOrgSkills');for(const s of m.skills.slice(0,2))skills.append(make('span',s));if(m.skills.length)c.append(skills);
  const task=make('div',undefined,'hqOrgTask');if(m.taskLink.task){task.append(make('strong',m.taskLink.task.title),make('small',taskLabels[m.taskLink.task.status]??'Doğrulanmadı'),make('small',m.taskLink.gate));task.append(button('Görev',()=>onTask(m.taskLink.task.id)));}else task.append(make('small',m.taskLink.gate));c.append(task,button('Ajanı incele',()=>onInspect(m.id),!m.live));return c;
 }
 function render(){container.replaceChildren();const head=make('header',undefined,'hqOrgHeader');head.append(make('h2','Ajan HQ • Organizasyon'),make('p','Tek ortak şirket ofisi. Yönetim rolleri yerel organizasyon sözleşmesidir; gerçek OpenBot izinleri, görev atamaları ve alt ajan ilişkileri değiştirilmez.','hqOrgMuted'));container.append(head);
  const boss=make('section',undefined,'hqOrgExecutive');const name=make('div',undefined,'hqOrgExecutiveName');name.append(make('strong','Elif'),pill(phases[current.executive.phase]??'Doğrulanmadı',current.executive.phase));boss.append(name,make('h3',current.executive.orgRole),make('small',current.executive.role),button('Elif koordinasyonu',()=>onCoordination()));const manager=current.manager;if(manager){const row=make('div',undefined,'hqOrgManager');row.append(make('strong',manager.name+' • '+manager.orgRole),pill(phases[manager.phase]??'Doğrulanmadı',manager.phase));row.append(make('small','Operasyon direktörü • Elif ile organizasyonel koordinasyon'),button('Yönetimi incele',()=>onInspect(manager.id),!manager.live));boss.append(row);}else boss.append(make('small','Operasyon yöneticisinin profili doğrulanmadı.'));container.append(boss);
  const stats=make('section',undefined,'hqOrgStats');for(const [n,value] of [['Kayıtlı organizasyon',current.counts.planned],['Eşleşen profil',current.counts.mapped],['Çalışıyor',current.counts.working],['Bekliyor',current.counts.waiting],['Boşta',current.counts.idle],['HQ görev bağlantısı',current.counts.linked]]){const k=make('div');k.append(make('strong',String(value)),make('small',n));stats.append(k);}container.append(stats);
  if(current.status!=='connected')container.append(make('p','Canlı OpenBot bağlantısı doğrulanmadı; hiçbir ajan çalışıyor olarak tahmin edilmez.','hqOrgMuted'));
  const grid=make('section',undefined,'hqOrgGrid');for(const d of current.departments){const z=make('section',undefined,'hqOrgDepartment');z.style.setProperty('--department-accent',d.accent);const h=make('header');h.append(make('h3',d.title),make('small',d.mission),pill(d.members.length+'/'+d.planned+' profil'));z.append(h);if(!d.members.length)z.append(make('small','Bölüm profilleri henüz doğrulanmadı.'));for(const m of d.members)z.append(memberCard(m));grid.append(z);}container.append(grid);
  if(current.unmapped.length){const z=make('section',undefined,'hqOrgUnmapped');z.append(make('h3','Sınıflandırılmamış gerçek profiller'),make('small','Rol/isim tahminiyle bölüm verilmedi.'));for(const a of current.unmapped)z.append(make('p',a.name+' • '+a.role));container.append(z);}
 }
 return {update(arg,portfolio,dotPresence){current=buildOfficeOrganization(arg&&Object.hasOwn(arg,'presence')?arg:{presence:arg,portfolio,dotPresence});render();return current;},model:()=>current,render};
}

