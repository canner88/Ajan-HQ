import './v9-meetings.css';
import {projectName,ownerName,STATUS} from './model.js';
import {meetingAgenda,delegationHint,makeMeetingRecord,writeMeetingArchive,readMeetingArchive,mergeMeetingArchives,STORAGE_KEY} from './v9-meetings.mjs';
const E=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const B=(text,fn)=>{const n=E('button','',text);n.type='button';n.addEventListener('click',fn);return n};
const P=text=>E('p','m9-muted',text);
const empty=text=>E('p','m9-empty',text);
const panel=title=>{const n=E('section','m9-panel');n.append(E('h3','',title));return n};
const status=t=>STATUS[t.status]?.name??t.status;
const roleName=(data,id)=>data.team.find(r=>r.id===id)?.name??id;
const S=(values,value,label,onChange)=>{const s=E('select');s.setAttribute('aria-label',label);for(const [v,name] of values){const o=E('option','',name);o.value=v;s.append(o)}s.value=value;s.onchange=()=>onChange(s.value);return s};
const stat=(n,caption)=>{const item=E('div','m9-stat');item.append(E('b','',n),E('span','',caption));return item};
let projectId='',participantIds=[],draft={kind:'decision-note',subject:'',body:'',taskId:'',proposedRole:''},records=[],initialized=false,storageNotice='',importText='';
function init(){
 if(initialized)return;
 initialized=true;
 try{const raw=localStorage.getItem(STORAGE_KEY);records=raw?readMeetingArchive(raw):[]}
 catch(e){storageNotice='Yerli arşiv okunamadı. Kayıtlar bellekte tutuluyor; bozuk kayıt otomatik silinmez.'}
}
let storageLocked=false;
function store(next){
 const json=writeMeetingArchive(next);
 records=next;
 if(storageLocked){storageNotice='Tarayıcıdaki önceki arşiv okunamadı; üzerine yazılmadı. JSON dışa aktarılabilir.';return}
 try{localStorage.setItem(STORAGE_KEY,json);storageNotice='Bu tarayıcıdaki yerel not arşivine kaydedildi.'}
 catch{storageNotice='Kalıcı yerel kayıt yapılamadı; not bellekte. JSON dışa aktarılabilir.'}
}
function taskCard(t,data,onTask){
 const n=B('',()=>onTask?.(t.id));n.className='m9-task';const state=E('span','m9-badge',status(t)+' · '+t.priority);state.dataset.state=t.status;
 const unmet=t.waiting?.length??(t.depends??[]).filter(x=>data.tasks.find(q=>q.id===x)?.status!=='done').length;
 n.append(state,E('strong','',t.title),E('small','',ownerName(data,t.role)+' · '+(t.evidenceCount??0)+' kanıt · '+unmet+' bekleyen bağımlılık'));
 if(t.blocker)n.append(E('small','m9-alert',t.blocker));
 return n;
}
export function renderMeetings(root,data,{onTask,onProject,defaultProject}={}){
 init();if(storageNotice.startsWith('Yerli arşiv okunamadı'))storageLocked=true;
 const projects=data.projects??[];
 if(defaultProject&&projects.some(p=>p.id===defaultProject)&&projectId!==defaultProject)projectId=defaultProject,participantIds=[],draft.taskId='';
 if(!projects.some(p=>p.id===projectId))projectId=projects[0]?.id??'';
 root.replaceChildren();const shell=E('div','m9-shell');root.append(shell);
 if(!projectId){shell.append(empty('Toplantı için proje kaydı yok.'));return}
 const agenda=meetingAgenda(data,projectId),rerender=()=>renderMeetings(root,data,{onTask,onProject});
 const header=E('section','m9-header'),head=E('div','m9-title-row'),copy=E('div');copy.append(E('div','m9-label','ELİF STUDIO · TOPLANTI ODASI'),E('h2','','Toplantı, karar ve görev planı'));head.append(copy,B('3B proje odasına git',()=>onProject?.(projectId)));
 const sel=S(projects.map(p=>[p.id,projectName(p.id)]),projectId,'Toplantı projesi',v=>{projectId=v;participantIds=[];draft.taskId='';draft.proposedRole='';rerender()});
 header.append(head,P('Gerçek görev kayıtlarından gündem oluşturulur. Davetliler önerilen görev rolleridir; canlı katılım veya yapay ajan konuşması değildir.'),sel);
 const counts=E('div','m9-row');counts.append(stat(agenda.open.length,'Açık görev'),stat(agenda.blockers.length,'Engeller'),stat(agenda.reviews.length,'QA bekleyen'),stat(agenda.decisions.length,'Sahip kararı'),stat(agenda.completed,'Tamamlanan'));header.append(counts);shell.append(header);
 const roster=panel('Gündemle ilgili uzmanlar / görev sahipleri');
 roster.append(P('Her rolün mevcut açık görevlerinden ve bekleyen bağımlılıklarından hesaplanır. Kutucuklar yalnızca bu not için davetli listesi oluşturur.'));
 const relevant=E('div','m9-roles');
 for(const role of agenda.roles){
  const label=E('label','m9-role'),input=E('input');input.type='checkbox';input.checked=participantIds.includes(role.id);input.addEventListener('change',()=>{participantIds=input.checked?[...new Set([...participantIds,role.id])]:participantIds.filter(r=>r!==role.id)});
  const info=E('span','m9-role-text');info.append(E('strong','',role.name),E('small','',role.role),E('small','',role.own+' açık görev · '+role.dependency+' ön koşul'));label.append(input,info);relevant.append(label)
 }
 if(!agenda.roles.length)relevant.append(empty('Bu projede henüz açık görev sahibi yok.'));
 roster.append(relevant,B('İlgili rolleri davetli listesine seç',()=>{participantIds=agenda.roles.map(r=>r.id);rerender()}));shell.append(roster);
 const grid=E('div','m9-grid'),items=panel('Kayıtlardan toplantı gündemi'),dec=panel('Karar kapıları ve ön koşullar');
 if(!agenda.open.length)items.append(empty('Açık gündem maddesi yok.'));
 for(const t of agenda.open)items.append(taskCard(t,data,onTask));
 for(const t of [...agenda.decisions,...agenda.reviews]){dec.append(taskCard(t,data,onTask),P(t.waiting.length?t.waiting.length+' ön koşul bekleniyor; karar alınmış değil.':t.status==='review'&&!t.evidenceCount?'Kanıt bekleniyor; QA onayı yok.':'Kayıtlı ön koşullar tamam; karar/QA sonucu bu ekranda verilmez.'))}
 if(!agenda.decisions.length&&!agenda.reviews.length)dec.append(empty('Karar veya QA kapısı yok.'));
 if(agenda.dependencies.length)dec.append(E('h3','','Ön koşul görevleri'));
 for(const t of agenda.dependencies)dec.append(taskCard(t,data,onTask));
 grid.append(items,dec);shell.append(grid);
 const form=panel('İnsan notu / görev dağıtım önerisi'),body=E('div','m9-form');
 form.append(P('Bu form sizin yazdığınız yerel toplantı kaydını saklar. Ajan çalıştırmaz, görevi devretmez, onay vermez veya sunucu kuyruğunu değiştirmez. Gizli anahtar, şifre ve özel içerik girmeyin.'));
 body.append(S([['decision-note','Karar notu · insan yazımı'],['delegation-proposal','Görev dağıtım önerisi · uygulanmamış']],draft.kind,'Not türü',v=>{draft.kind=v;if(v==='decision-note')draft.proposedRole='';rerender()}));
 const allTasks=(data.tasks??[]).filter(t=>t.project===projectId&&(draft.kind==='decision-note'||t.status!=='done'));
 if(draft.taskId&&!allTasks.some(t=>t.id===draft.taskId))draft.taskId='';
 body.append(S([['',draft.kind==='decision-note'?'Görev bağlantısı isteğe bağlı':'Görev seçilmesi gerekli'],...allTasks.map(t=>[t.id,t.title])],draft.taskId,'İlgili görev',v=>{draft.taskId=v;rerender()}));
 if(draft.kind==='delegation-proposal'){
  const roleOptions=[['','Önerilen rolü seç'],...data.team.map(r=>[r.id,r.name+' · '+r.role])];
  body.append(S(roleOptions,draft.proposedRole,'Önerilen ekip rolü',v=>{draft.proposedRole=v;rerender()}));
  if(draft.taskId&&draft.proposedRole)try{const hint=delegationHint(data,projectId,draft.taskId,draft.proposedRole);body.append(P('Kayıtlı sorumlu: '+roleName(data,hint.expectedOwner)+' · Önerilen rol: '+roleName(data,hint.proposedRole)),E('p','m9-alert',hint.waiting.length?hint.waiting.length+' ön koşul var; öneri yürütme yetkisi vermez.':hint.isOwner?'Mevcut görev sahibi öneriliyor.':hint.relevant?'Bu rol gündemle ilgili; sorumlu değişikliği yalnız öneri.':'Bu rol gündemde kayıtlı sorumlu değil; yetenek/uygunluk doğrulanmadı.'))}catch(e){body.append(E('p','m9-alert',e.message))}
 }
 const subject=E('input');subject.type='text';subject.maxLength=140;subject.value=draft.subject;subject.placeholder='Toplantı konusu';subject.setAttribute('aria-label','Toplantı konusu');subject.oninput=()=>draft.subject=subject.value;
 const note=E('textarea');note.maxLength=2000;note.value=draft.body;note.placeholder='Kendi kararınız, gerekçeniz veya iş dağıtım öneriniz…';note.setAttribute('aria-label','İnsan toplantı notu');note.oninput=()=>draft.body=note.value;
 body.append(subject,note);
 const feedback=E('p','m9-muted',storageNotice);feedback.setAttribute('aria-live','polite');
 body.append(B('Yerel notu kaydet · uygulama yok',()=>{
  try{
   const id=globalThis.crypto?.randomUUID?.()??'meeting-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
   const record=makeMeetingRecord(data,{...draft,projectId,participantIds},{id});
   store(mergeMeetingArchives(records,[record]));draft={kind:'decision-note',subject:'',body:'',taskId:'',proposedRole:''};rerender()
  }catch(e){feedback.textContent=e.message}
 }),feedback);
 form.append(body);shell.append(form);
 const archive=panel('Yerel toplantı defteri');
 archive.append(P('Yalnız insanın girdiği veya açıkça içe aktardığı notlar. İçe aktarılan içerik ve yazar kimliği doğrulanmaz; hiçbiri otomatik uygulanmaz.'));
 const list=records.filter(r=>r.projectId===projectId);
 for(const r of list){const c=E('article','m9-record');c.append(E('h4','',r.subject),P((r.kind==='decision-note'?'Karar notu':'Atama önerisi')+' · '+'Uygulanmadı / insan girişi doğrulanmadı · '+new Date(r.createdAt).toLocaleString('tr-TR')),E('p','',r.body),P('Not davetlileri: '+(r.participantIds.map(x=>roleName(data,x)).join(', ')||'Seçilmedi')));
  if(r.taskId){const actual=data.tasks.find(t=>t.id===r.taskId&&t.project===r.projectId);c.append(actual?B('Kayıtlı göreve git',()=>onTask?.(actual.id)):P('Önceki görev bağlantısı bulunamadı: '+r.taskId))}
  if(r.proposedRole)c.append(P('Önerilen rol: '+roleName(data,r.proposedRole)));archive.append(c)
 }
 if(!list.length)archive.append(empty('Seçili proje için yerel toplantı notu yok.'));
 const archiveActions=E('div','m9-actions'),output=E('textarea');output.readOnly=true;output.placeholder='Tüm yerel notların JSON arşivi…';output.setAttribute('aria-label','Dışa aktarılan JSON arşivi');
 const importArea=E('textarea');importArea.placeholder='Önceden dışa aktarılan JSON arşivini buraya yapıştır…';importArea.setAttribute('aria-label','İçe aktarılacak JSON arşivi');importArea.value=importText;importArea.maxLength=128000;importArea.oninput=()=>importText=importArea.value;
 const ioMessage=E('p','m9-muted',storageNotice);ioMessage.setAttribute('aria-live','polite');
 archiveActions.append(B('JSON dışa aktar',()=>{try{output.value=writeMeetingArchive(records);output.focus();output.select();ioMessage.textContent='JSON hazır. Seçili metni kopyalayarak yedekle.'}catch(e){ioMessage.textContent=e.message}}),B('JSON dosyasını indir',()=>{try{const raw=writeMeetingArchive(records),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=E('a');a.href=url;a.download='elif-meeting-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);ioMessage.textContent='JSON indirmesi istendi.'}catch(e){ioMessage.textContent=e.message}}));
 archive.append(archiveActions,output,E('h3','','Arşiv içe aktarımı'),P('Sadece bu modülün dışa aktardığı şemayı kabul eder. Aynı içerik tekrar eklenmez; kimlik çakışması varsa birleştirme durur. İçe aktarma eski kaydı silmez.'),importArea,B('Doğrula ve birleştir',()=>{try{const imported=readMeetingArchive(importText),merged=mergeMeetingArchives(records,imported);store(merged);importText='';rerender()}catch(e){ioMessage.textContent=e.message}}),ioMessage);shell.append(archive);
}
