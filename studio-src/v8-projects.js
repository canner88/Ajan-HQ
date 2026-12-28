import './v8-projects.css';
import {PROJECTS,STATUS,projectName,ownerName} from './model.js';
import {REPOSITORIES,projectSummary,dependencyState,projectTimeline,approvalStatus,actionDraft} from './v8-projects.mjs';
const el=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=String(label);return n};
const btn=(label,fn,cls='')=>{let b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b};
const head=label=>el('h3','',label);
const muted=label=>el('p','pc-muted',label);
const panel=(title)=>{const p=el('section','pc-panel');p.append(head(title));return p};
const stat=(n,label)=>{const p=el('div','pc-stat');p.append(el('b','',n),el('span','',label));return p};
const labelState=t=>STATUS[t.status]?.name??t.status;
const titleFor=id=>projectName(id);
let selectedProject=null,selectedTask=null,formState={kind:'issue',repo:'',reason:'',output:'',notice:''};
const resetForm=()=>{formState={kind:'issue',repo:'',reason:'',output:'',notice:''}};
const empty=label=>el('p','pc-empty',label);
function select(values,value,fn,label){
 const s=el('select');s.setAttribute('aria-label',label);
 for(const [v,t] of values){const o=el('option','',t);o.value=v;s.append(o)}
 if(values.some(([v])=>v===value))s.value=value;
 s.addEventListener('change',()=>fn(s.value));return s;
}
function taskBtn(task,data,fn,active=false){
 const n=btn('',fn,'pc-task');
 const header=el('span','pc-task-label'),tag=el('span','pc-chip',labelState(task));tag.dataset.status=task.status;
 header.append(tag,el('span','pc-chip',task.priority));n.append(header,el('strong','',task.title),el('small','',titleFor(task.project)+' · '+ownerName(data,task.role)+' · '+(task.evidenceCount??0)+' kanıt'));
 n.setAttribute('aria-pressed',String(active));return n;
}
const external=(url,name)=>{const a=el('a','',name+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
const formattedDate=when=>new Date(when).toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
function draftPanel(data,t,project,rerender){
 const p=panel('İşlem taslağı · kullanıcı kontrolü');p.append(muted('Bu alan yalnız JSON önerisi üretir; Git komutu, ağ isteği, PR açılması, onay veya kuyruk değişikliği yapmaz.'));
 const repos=REPOSITORIES[project.id]??[],approval=approvalStatus(data,t.id);
 const options=[['issue','GitHub issue taslağı'],['worktree','Ayrı iş ağacı taslağı'],['pull-request','PR önerisi']];
 if(approval.kind)options.push(['approval',approval.kind==='qa'?'QA inceleme taslağı':'Sahip kararı inceleme taslağı']);
 if(!options.some(([v])=>v===formState.kind))formState.kind='issue';
 if(!repos.some(r=>r.repo===formState.repo))formState.repo=repos[0]?.repo??'';
 const clear=()=>{formState.output='';formState.notice=''};
 p.append(select(options,formState.kind,v=>{formState.kind=v;clear();rerender()},'Taslak türü'));
 if(formState.kind!=='approval')p.append(repos.length?select(repos.map(r=>[r.repo,r.repo]),formState.repo,v=>{formState.repo=v;clear();rerender()},'GitHub deposu'):empty('Bu projede doğrulanmış GitHub depo eşlemesi yok.'));
 if(formState.kind==='approval'&&!approval.ready)p.append(el('p','pc-warn','Bu kayıt henüz incelemeye hazır değil; onay taslağı oluşturulamaz.'));
 const reason=el('textarea');reason.setAttribute('aria-label','Taslak gerekçesi');reason.placeholder='İşlemin amacı ve kontrol edilmesi gerekenler…';reason.maxLength=350;reason.value=formState.reason;p.append(reason);
 const output=el('textarea');output.readOnly=true;output.setAttribute('aria-label','Üretilen JSON taslağı');output.value=formState.output;output.placeholder='JSON burada görünecek.';
 const notice=el('p','pc-muted',formState.notice);notice.setAttribute('aria-live','polite');
 reason.addEventListener('input',()=>{formState.reason=reason.value;clear();output.value='';notice.textContent='Gerekçe değişti; taslağı yeniden üret.'});
 const line=el('div','pc-actions');
 line.append(btn('JSON taslağı hazırla',()=>{try{formState.output=JSON.stringify(actionDraft(data,{projectId:project.id,taskId:t.id,repo:formState.repo,kind:formState.kind,reason:formState.reason}),null,2);formState.notice='Taslak hazır; uygulanmadı.'}catch(e){formState.output='';formState.notice=e.message}output.value=formState.output;notice.textContent=formState.notice}),btn('JSON seç',()=>{output.focus();output.select()}));
 p.append(line,notice,output);return p;
}
export function renderProjects(root,data,{onProject,onTask,projectId}={}){
 const available=PROJECTS.filter(p=>data.projects.some(pr=>pr.id===p.id));
 if(projectId&&available.some(p=>p.id===projectId)&&selectedProject!==projectId){selectedProject=projectId;selectedTask=null;resetForm()}
 const project=available.find(p=>p.id===selectedProject)??available[0];
 root.replaceChildren();const wrap=el('div','pc-shell');root.append(wrap);
 if(!project){wrap.append(empty('Görüntülenebilir proje kaydı bulunamadı.'));return}
 selectedProject=project.id;
 const summary=projectSummary(data,project.id);
 if(!summary.tasks.some(t=>t.id===selectedTask)){selectedTask=summary.tasks.find(t=>t.status!=='done')?.id??summary.tasks[0]?.id;resetForm()}
 const task=summary.tasks.find(t=>t.id===selectedTask);
 const rerender=()=>renderProjects(root,data,{onProject,onTask});
 const header=el('section','pc-header'),left=el('div');left.append(el('div','pc-caption','ELİF STUDIO / OPERASYON'),el('h2','pc-headline','Proje kontrol merkezi'),muted('Kat seç, görevleri ve bağımlılıkları denetle; gerçek kayıt üzerinden iş taslağı hazırla.'));header.append(left,el('span','pc-local','● Yerel kayıt · salt okunur'));wrap.append(header);
 const main=el('div','pc-main'),elevator=panel('Proje asansörü'),floors=el('div','pc-elevator-list');elevator.classList.add('pc-elevator');elevator.append(muted('Her kat mevcut bir proje kaydına bağlıdır.'));
 for(const floor of available){const s=projectSummary(data,floor.id);
  const b=btn('',()=>{if(selectedProject!==floor.id){selectedProject=floor.id;selectedTask=null;resetForm()}rerender()},'pc-floor');b.style.setProperty('--pc-accent',floor.color);b.setAttribute('aria-pressed',String(project.id===floor.id));
  const body=el('div','pc-floor-main');body.append(el('strong','',floor.name),el('small','',s.done+'/'+s.total+' tamam · '+s.counts.blocked+' engel'));
  const track=el('div','pc-track'),fill=el('span');fill.style.width=s.percent+'%';track.append(fill);body.append(track);b.append(el('span','pc-floor-number',floor.code),body);floors.append(b)
 }
 elevator.append(floors);main.append(elevator);
 const content=el('section','pc-section');content.style.setProperty('--pc-accent',project.color);main.append(content);wrap.append(main);
 const overview=panel('Kat '+project.code+' • '+project.name);
 const top=el('div','pc-title-row');
 top.append(el('span','pc-caption',summary.priority?'AÇIK İŞ ÖNCELİĞİ · '+summary.priority:'AÇIK İŞ YOK'),btn('3B proje odasına git',()=>onProject?.(project.id)));
 overview.append(top);
 const grid=el('div','pc-grid');grid.append(stat(summary.percent+'%','Tamamlanan'),stat(summary.counts.running,'Aktif'),stat(summary.counts.blocked,'Engelli'),stat(summary.counts.review,'QA bekliyor'),stat(summary.counts.awaiting_owner,'Karar'),stat(summary.eligible,'Uygun yeni görev'));overview.append(grid);content.append(overview);
 const split=el('div','pc-split'),tasks=panel('Projeye ait görevler'),deps=panel('Görev incelemesi');
 for(const t of summary.tasks)tasks.append(taskBtn(t,data,()=>{if(selectedTask!==t.id){selectedTask=t.id;resetForm()}rerender()},selectedTask===t.id));
 if(!summary.tasks.length)tasks.append(empty('Görev kaydı yok.'));
 if(task){
  deps.append(el('strong','',task.title),muted('Durum: '+labelState(task)+' · '+task.priority),btn('İş istasyonunu aç',()=>onTask?.(task.id)));
  if(task.blocker)deps.append(el('p','pc-warn',task.blocker));
  const d=dependencyState(data,task.id);deps.append(head('Ön koşullar'),muted(d.ready?'Kayıtlı bağımlılıklar tamam.':d.waiting.length+' bağımlılık bekleniyor.'));
  for(const v of d.dependencies)deps.append(v.task?taskBtn(v.task,data,()=>onTask?.(v.id)):empty(v.id+' · kayıt bulunamadı'));
  if(!d.dependencies.length)deps.append(empty('Bağımlılık yok.'));
  deps.append(head('Bu görevi bekleyen işler'));
  for(const t of d.dependents)deps.append(taskBtn(t,data,()=>onTask?.(t.id)));
  if(!d.dependents.length)deps.append(empty('Bağlı bekleyen başka görev yok.'));
 }else deps.append(empty('Görev seçilmedi.'));
 split.append(tasks,deps);content.append(split);
 const other=el('div','pc-split'),repoPane=panel('GitHub depoları · kısayol');
 repoPane.append(muted('Yalnız kaynak bağlantıları. GitHub issue, PR sayısı ve uzak Git durumu sorgulanmadı.'));
 const repos=REPOSITORIES[project.id]??[];
 for(const r of repos){const card=el('article','pc-repo'),base='https://github.com/'+r.repo,links=el('div','pc-links');links.append(external(base,'Depo'),external(base+'/issues','Issues'),external(base+'/pulls','PR'));card.append(el('strong','',r.name),muted(r.repo+' · '+r.purpose),links);repoPane.append(card)}
 if(!repos.length)repoPane.append(empty('Bu projede belirli bir depo eşlemesi bulunmuyor.'));
 other.append(repoPane,task?draftPanel(data,task,project,rerender):panel('Taslak için görev seçin'));content.append(other);
 const approvals=panel('Onay ve kalite kapıları');
 const gateTasks=summary.tasks.filter(t=>['review','awaiting_owner'].includes(t.status));
 for(const gate of gateTasks){const a=approvalStatus(data,gate.id),card=el('article','pc-repo');card.append(taskBtn(gate,data,()=>onTask?.(gate.id)),muted(a.ready?'Kayıtlı ön koşullara göre incelemeye hazır; onay verilmedi.':'İnceleme bekliyor; ön koşul/kanıt tamamlanmadı.'),btn('İnceleme taslağını seç',()=>{selectedTask=gate.id;resetForm();formState.kind='approval';rerender();root.querySelector('[aria-label="Taslak gerekçesi"]')?.focus()}));approvals.append(card)}
 if(!gateTasks.length)approvals.append(empty('Bu katta kayıtlı QA veya sahip kararı yok.'));content.append(approvals);
 const history=panel('Kayıtlı proje zaman çizelgesi'),timeline=projectTimeline(data,project.id);
 for(const e of timeline){const line=el('div','pc-line'),tm=el('time','',formattedDate(e.when));tm.dateTime=e.when;const b=el('div');b.append(btn(e.taskTitle,()=>onTask?.(e.taskId)),el('p','pc-muted',e.event));line.append(tm,b);history.append(line)}
 if(!timeline.length)history.append(empty('Bu katta henüz zaman çizelgesi kaydı yok.'));content.append(history);
}
