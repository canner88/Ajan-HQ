import './v9-management.css';
import {projectName,STATUS} from './model.js';
import {buildDependencyGraph,buildRoleMatrix,budgetSources,MANAGEMENT_LEDGERS,makeBudgetDraft,evaluateBudget,buildEvidenceTimeline,taskProofs} from './v9-management.mjs';
const E=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=String(value);return e};
const button=(label,fn,cls='')=>{const b=E('button',cls,label);b.type='button';b.addEventListener('click',fn);return b};
const heading=(label,note)=>{const h=E('div','mg-title');h.append(E('h3','',label));if(note)h.append(E('p','mg-muted',note));return h};
const num=v=>v===null||v===undefined?'Ölçülmedi':Number(v).toLocaleString('tr-TR');
const dt=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('tr-TR'):'Zaman bilinmiyor';
const phaseNames={idle:'Boşta',thinking:'Düşünüyor',working:'Çalışıyor',running:'Çalışıyor',waiting:'Bekliyor',done:'Bitti',completed:'Bitti',error:'Hata',offline:'Çevrimdışı'};
const kindLabel={blocked:'Engelli',review:'QA bekliyor',awaiting_owner:'Karar bekliyor',running:'Kuyrukta çalışıyor',dependency:'Bağımlılık bekliyor',eligible:'Kuyrukta uygun',queued:'Sırada'};
const queueLabels={busy:'Kuyrukta iş almış',eligible:'Kuyrukta uygun görev var',waiting:'Bağımlılık / inceleme bekliyor','no-current-assignment':'Kuyrukta açık görev yok'};
const warningLabels={'repeat-qa-failure':'Tekrarlanan QA reddi','repeat-run-error':'Tekrarlanan ayrı hata koşuları','repeat-provider-error':'Tekrarlanan sağlayıcı hata bildirimi'};
const eventLabels={'queued':'Görev kaydı','run-start':'Görev alındı','handoff':'Kanıt teslimi','blocked':'Engel kaydı','unblocked':'Engel kaldırıldı','qa-pass':'QA kabulü','qa-fail':'QA reddi','provider-running':'Yerel çalışma kaydı','provider-waiting':'Yerel bekleme kaydı','provider-completed':'Yerel tamamlanma kaydı','provider-error':'Yerel hata kaydı','event-join':'Ajan katılımı','event-think':'Düşünme','event-start':'Ajan başlangıcı','event-tool':'Araç bildirimi','event-wait':'Bekleme','event-finish':'Tur tamamlandı','event-failure':'Tur hata bildirimi','event-leave':'Ajan ayrıldı','event-idle':'Boşta','event-usage':'Ölçüm bildirimi','event-message':'İletişim kaydı','event-test-start':'Test başladı','provider-test-pass':'Test geçme bildirimi','provider-test-fail':'Test hata bildirimi'};
const statusText={unknown:'Ölçüm yok',exceeded:'Kayıtlı alt sınır bütçeyi aştı','at-limit':'Kayıtlı alt sınır sınıra ulaştı','within-records':'Mevcut kayıtlar sınır içinde',partial:'Kısmi ölçüm · sınır içinde olduğu doğrulanamaz'};
const storeKey='elif-office-v9-budget-drafts';
let currentProject='',openOnly=true,budgetLedger='provider',budgetSource='codex-cli',drafts=[],budgetLoaded=false,selectedTask='';
function initializeDrafts(){
 if(budgetLoaded)return;budgetLoaded=true;
 try{const raw=localStorage.getItem(storeKey);if(!raw||raw.length>16000)return;const a=JSON.parse(raw);if(!Array.isArray(a))return;
  for(const entry of a.slice(0,20)){try{const d=makeBudgetDraft(entry);if(!drafts.some(x=>x.source===d.source&&x.ledger===d.ledger))drafts.push(d)}catch{}}
 }catch{}
}
function persistDrafts(){try{localStorage.setItem(storeKey,JSON.stringify(drafts));return true}catch{return false}}
function select(items,value,onChange,label){const e=E('select');e.setAttribute('aria-label',label);for(const [v,name] of items){const o=E('option','',name);o.value=v;e.append(o)}e.value=value;e.addEventListener('change',()=>onChange(e.value));return e}
function panel(title,note){const n=E('section','mg-panel');n.append(heading(title,note));return n}
function metric(value,label,note){const n=E('div','mg-metric');n.append(E('b','',value),E('span','',label));if(note)n.append(E('small','mg-muted',note));return n}
function badge(status,label){const e=E('span','mg-chip',label??STATUS[status]?.name??status);e.dataset.status=status;return e}
function taskTitle(data,id){return data.tasks.find(t=>t.id===id)?.title??id}
function taskLink(data,id,onTask){return button(taskTitle(data,id),()=>onTask?.(id),'mg-text-button')}
function proofLinks(proofs){const group=E('div','mg-proof-links');for(const p of proofs.slice(0,5)){const a=E('a','',p.version?p.version+' · '+p.title:p.title);a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';group.append(a)}return group}
function drawDag(root,data,graph,onTask,onProject,redraw){
 const pane=panel('Bağımlılık haritası / DAG','Oklar önkoşul → sonraki görev sırasıdır. Katmanlar bağımlılık seviyesidir, zaman tahmini değildir.');
 if(graph.errors.length)pane.append(E('p','mg-warn','Harita eksik ya da döngülü kayıt içeriyor. Zincir analizi ve tahmin bilinmiyor.'));
 const controls=E('div','mg-actions');controls.append(select([['','Tüm projeler'],...data.projects.map(p=>[p.id,projectName(p.id)])],currentProject,v=>{currentProject=v;selectedTask='';redraw()},'Bağımlılık projesi'),button(openOnly?'Açık görevler ✓':'Tüm görevler',()=>{openOnly=!openOnly;redraw()},'mg-toggle'));pane.append(controls);
 if(currentProject&&onProject)pane.append(button('Proje odasını aç',()=>onProject(currentProject),'mg-subtle'));
 const top=E('div','mg-kpis');top.append(metric(graph.visibleCount,'Görünen görev','Önkoşullar dahil'),metric(graph.edges.length,'Bağımlılık bağı'),metric(graph.longest.length?graph.longest.length:graph.errors.length?'?':0,'En uzun açık zincir','Görev adedi, süre değil'),metric(graph.blockers.filter(b=>b.kind==='blocked').length,'Kayıtlı engel'));pane.append(top);
 if(graph.longest.length){const chain=E('div','mg-chain');chain.append(E('small','mg-muted','EN UZUN AÇIK ZİNCİR'));graph.longest.forEach((id,i)=>{if(i)chain.append(E('span','mg-arrow','→'));chain.append(taskLink(data,id,onTask))});pane.append(chain)}
 if(!graph.layers.length)pane.append(E('p','mg-empty','Görünen geçerli görev yok.'));
 const board=E('div','mg-dag');board.setAttribute('aria-label','Katmanlı bağımlılık grafiği');const critical=new Set(graph.longest);
 for(const layer of graph.layers){const col=E('div','mg-dag-layer');col.append(E('div','mg-layer-head','KATMAN '+(layer.depth+1)+' · '+layer.nodes.length));for(const t of layer.nodes){
  const n=E('article','mg-node');n.dataset.active=String(selectedTask===t.id);if(critical.has(t.id))n.classList.add('mg-critical');
  const selectTask=button(t.title,()=>{selectedTask=t.id;redraw()},'mg-node-button');selectTask.setAttribute('aria-pressed',String(selectedTask===t.id));
  const meta=E('div','mg-meta');meta.append(badge(t.status),E('span','mg-muted',t.priority+' · '+projectName(t.project)));n.append(meta,selectTask);
  if(t.depends.length){const deps=E('div','mg-dep-tags');deps.append(E('small','mg-muted','← Önkoşullar'));for(const id of t.depends){const p=data.tasks.find(x=>x.id===id);deps.append(button((p?.status==='done'?'✓ ':'○ ')+(p?.title??'Eksik görev'),()=>{selectedTask=id;redraw()},'mg-dep-chip'))}n.append(deps)}
  if(t.evidenceCount>0)n.append(E('small','mg-muted',t.evidenceCount+' görev kanıt kaydı'));
  col.append(n)
 }board.append(col)}pane.append(board);
 if(selectedTask){const t=data.tasks.find(x=>x.id===selectedTask);if(t){const detail=E('div','mg-selected');detail.append(E('strong','',t.title),badge(t.status),button('İş istasyonunda aç',()=>onTask?.(t.id),'mg-subtle'));if(t.blocker)detail.append(E('p','mg-warn',t.blocker));const next=data.tasks.filter(x=>(x.depends??[]).includes(t.id));if(next.length){detail.append(E('p','mg-muted','Bu görevi doğrudan bekleyenler:'));for(const req of next)detail.append(taskLink(data,req.id,onTask))}const proofs=taskProofs(data,t.id);if(proofs.length)detail.append(E('p','mg-muted','Görev düzeyi arşiv kanıtları'),proofLinks(proofs));pane.append(detail)}}
 root.append(pane)
}
function drawBlockers(root,data,graph,onTask){
 const pane=panel('Kritik engeller ve devir noktaları','P0 ve açık alt görev sayısına göre sıralanmış kayıtlar. Etki gerçek süre veya maliyet tahmini değildir.');
 if(!graph.blockers.length)pane.append(E('p','mg-empty','İncelenecek bağımlılık noktası bulunmuyor.'));
 for(const b of graph.blockers.slice(0,16)){const t=data.tasks.find(x=>x.id===b.taskId);const row=E('div','mg-blocker');const meta=E('div','mg-blocker-meta');meta.append(badge(t?.status??b.kind,kindLabel[b.kind]),E('span','mg-muted',b.root?'Önkoşul kalmadı':'Önkoşulu var'),E('b','mg-impact',b.critical+' P0 · '+b.downstream+' açık alt iş'));row.append(meta,taskLink(data,b.taskId,onTask));if(t?.blocker)row.append(E('p','mg-warn',t.blocker));if(b.waitingFor.length){const wait=E('div','mg-actions');for(const id of b.waitingFor.slice(0,4))wait.append(button('← '+taskTitle(data,id),()=>onTask?.(id),'mg-dep-chip'));row.append(wait)}pane.append(row)}root.append(pane)
}
function drawRoles(root,data,roles,onTask){
 const pane=panel('Rol uzmanlığı / kuyruk durumu','Proje uzmanlığı puan değil; kayıtlı geçmiş görev ve kanıt adetleri. Ajan oturumunun gerçekten kullanılabilir olup olmadığı, rolün boş görünmesinden çıkarılmaz.');
 const k=E('div','mg-kpis');k.append(metric(roles.capacity===null?'?':roles.active+'/'+roles.capacity,'Kuyruk kapasitesi'),metric(roles.eligible,'Uygun görev'),metric(roles.roles.filter(r=>r.freshRuns>0).length,'Güncel kayıtlı rol','Canlı bağlantı garantisi değil'));pane.append(k);
 const list=E('div','mg-role-list');for(const r of roles.roles){
  const n=E('article','mg-role');n.append(E('h4','',r.name??r.id),E('p','mg-muted',r.description??r.role),E('span','mg-chip',queueLabels[r.queueState]),E('p','',r.assigned+' atanmış · '+r.done+' tamamlanmış · '+r.pending+' açık'),E('small','mg-muted','Gerçek sağlayıcı uygunluğu: bilinmiyor'));
  if(r.freshRuns){const phases=Object.entries(r.phaseCounts).filter(([,v])=>v).map(([p,v])=>phaseNames[p]+' '+v);n.append(E('p','mg-muted','Güncel kayıt: '+phases.join(' · ')))}else n.append(E('p','mg-muted','Güncel gerçek sağlayıcı gözlemi yok'));
  if(r.staleRuns)n.append(E('p','mg-warn',r.staleRuns+' eski / belirsiz koşu kaydı'));
  if(r.projects.length){n.append(E('small','mg-muted','ATANMIŞ PROJELER'));for(const p of r.projects)n.append(E('div','mg-role-project',projectName(p.id)+' · '+p.done+'/'+p.assigned+' tamamlandı · '+p.evidence+' kanıt kaydı'))}else n.append(E('small','mg-muted','Henüz atama kaydı yok.'));
  for(const id of [...r.active,...r.eligible].slice(0,5))n.append(taskLink(data,id,onTask));
  list.append(n)
 }pane.append(list);root.append(pane)
}
function drawBudget(root,data,redraw){
 initializeDrafts();
 const pane=panel('Token bütçesi · yerel taslak','Bir kaynak/defter için saklanan tüm kümülatif koşuların sınır taslağıdır. Defterler birleştirilmez. Eksik ölçüm bilinmiyor, tahmini fatura veya otomatik kullanım kısıtı yok.');
 const form=E('div','mg-budget-form');const sourceOptions=budgetSources(budgetLedger);
 if(!sourceOptions.includes(budgetSource))budgetSource=sourceOptions[0];
 const a=select(Object.entries(MANAGEMENT_LEDGERS),budgetLedger,v=>{budgetLedger=v;redraw()},'Ölçüm defteri');
 const b=select(sourceOptions.map(s=>[s,s==='manual-test'?'manual-test (yalnız test)':s]),budgetSource,v=>{budgetSource=v;redraw()},'Bütçe kaynağı');
 const limit=E('input');limit.type='number';limit.min='1';limit.max='999999999999';limit.step='1';limit.placeholder='Örn. 50000';limit.setAttribute('aria-label','Token bütçesi');
 const existing=drafts.find(d=>d.ledger===budgetLedger&&d.source===budgetSource);if(existing)limit.value=existing.limitTokens;
 const feedback=E('p','mg-muted','Taslak yalnız bu tarayıcıya kaydedilir; uygulama kuyruğunu değiştirmez.');feedback.setAttribute('role','status');
 form.append(a,b,limit,button('Bütçe taslağını kaydet',()=>{try{const draft=makeBudgetDraft({ledger:budgetLedger,source:budgetSource,limitTokens:limit.value});drafts=drafts.filter(d=>d.source!==draft.source||d.ledger!==draft.ledger);drafts.push(draft);const stored=persistDrafts();redraw();if(!stored)root.querySelector('.mg-budget-save-state')?.append(E('p','mg-warn','Tarayıcı saklaması kapalı; taslak yalnız bu oturumda.'))}catch(e){feedback.textContent=e.message;feedback.className='mg-warn'}}));
 pane.append(form,feedback);
 const draftGrid=E('div','mg-budget-grid');for(const d of drafts){
  const info=evaluateBudget(data,d),card=E('article','mg-budget-card');const title=E('div','mg-budget-title');title.append(E('strong','',d.source),E('span','mg-chip',MANAGEMENT_LEDGERS[d.ledger]));card.append(title,E('b','mg-budget-count',(info.knownTokens===null?'Ölçülmedi':(!info.fullCoverage?'≥ ':'')+num(info.knownTokens))+' / '+num(d.limitTokens)),E('span',info.status==='exceeded'||info.status==='at-limit'?'mg-warn':'mg-muted',statusText[info.status]));
  if(info.percent!==null){const track=E('div','mg-progress'),fill=E('i');fill.style.width=Math.min(100,info.percent)+'%';fill.dataset.exceeded=String(info.status==='exceeded'||info.status==='at-limit');track.append(fill);card.append(track)}
  card.append(E('small','mg-muted','Giriş '+num(info.inputTokens)+' · Çıkış '+num(info.outputTokens)),E('small','mg-muted',info.runCount===null?'Koşu ölçümü yok':(info.measuredRuns??'Bilinmiyor')+'/'+info.runCount+' koşu ölçümlü'));
  if(info.testOnly)card.append(E('small','mg-warn','Yalnız test kapsamı; gerçek sağlayıcı maliyeti değildir.'));
  const out=E('details','');out.append(E('summary','','JSON taslağı (uygulanmadı)'));const pre=E('textarea','mg-json');pre.readOnly=true;pre.value=JSON.stringify(d,null,2);pre.setAttribute('aria-label','Bütçe JSON taslağı');out.append(pre);card.append(out,button('Yerel taslağı kaldır',()=>{drafts=drafts.filter(x=>x.ledger!==d.ledger||x.source!==d.source);persistDrafts();redraw()},'mg-subtle'));draftGrid.append(card)
 }if(!drafts.length)draftGrid.append(E('p','mg-empty','Henüz bütçe taslağı tanımlanmadı.'));pane.append(draftGrid,E('div','mg-budget-save-state'));root.append(pane)
}
function drawTimeline(root,data,timeline,onTask){
 const pane=panel('Kanıta bağlı olay geçmişi','Yalnız izinli görev ve sağlayıcı olayları. Bağlı kanıtlar görev düzeyindedir; tek bir olayın kanıtı olduğu varsayılmaz.');
 const warnings=E('div','mg-warnings');for(const w of timeline.warnings){const row=E('article','mg-blocker');row.append(E('strong','mg-warn',(warningLabels[w.kind]??'Kayıtlı uyarı')+' · '+w.count+' kayıt'),taskLink(data,w.taskId,onTask),E('p','mg-muted',dt(w.lastAt)+' · '+w.source+' · '+(w.historical?'Eski uyarı kaydı':'Yakın tarihli kayıt')+' · otomatik eylem yok'));if(w.proofs.length)row.append(proofLinks(w.proofs));warnings.append(row)}if(!warnings.childElementCount)warnings.append(E('p','mg-empty','Tekrarlanan hata eşiklerinde kayıtlı uyarı yok; sistemin hatasız olduğu iddia edilmez.'));pane.append(warnings);
 const list=E('div','mg-timeline');for(const e of timeline.events){const row=E('article','mg-time-row');row.append(E('time','mg-muted',dt(e.when)),E('span','mg-dot'),E('div','mg-event'));const details=row.lastChild;details.append(E('strong','',eventLabels[e.kind]??e.kind),taskLink(data,e.taskId,onTask),E('small','mg-muted',e.source==='queue'?'Görev kuyruğu':e.source));if(e.proofs.length){details.append(E('small','mg-muted','Görev arşivi'),proofLinks(e.proofs))}else if(e.evidenceCount)details.append(E('small','mg-muted',e.evidenceCount+' kayıtlı görev kanıtı · dosya arşivi bağlı değil'));list.append(row)}if(!timeline.events.length)list.append(E('p','mg-empty','Olay kaydı bulunamadı.'));pane.append(list);root.append(pane)
}
export function renderManagement(root,data,{onTask,onProject}={}){
 if(!data?.tasks||!data.projects){root.append(E('p','mg-warn','Yönetim merkezi için geçerli kuyruk yok.'));return}
 if(currentProject&&!data.projects.some(p=>p.id===currentProject))currentProject='';
 const draw=()=>{
  root.replaceChildren();const shell=E('div','mg-shell');const title=E('header','mg-hero');const group=E('div','');group.append(E('div','mg-eyebrow','OPERASYON / YÖNETİM / V9'),E('h2','','Yönetim Merkezi'),E('p','mg-muted','Kuyruk, bağımlılık, rol deneyimi, bütçe ve kanıtlar tek yerde.'));title.append(group,E('span','mg-local','YEREL · SALT OKUNUR'));
  shell.append(title);const graph=buildDependencyGraph(data,{projectId:currentProject||null,openOnly}),roles=buildRoleMatrix(data);
  drawDag(shell,data,graph,onTask,onProject,draw);
  const split=E('div','mg-split');drawBlockers(split,data,graph,onTask);drawRoles(split,data,roles,onTask);shell.append(split);drawBudget(shell,data,draw);drawTimeline(shell,data,buildEvidenceTimeline(data,{projectId:currentProject||null}),onTask);
  root.append(shell)
 };draw()
}
