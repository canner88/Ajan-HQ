import {mountSafetyReplay} from './office-safety-panel.mjs';
import {buildOperations,alertLabels} from './operations-model.mjs';
import {reportList} from './report-viewer.mjs';
const fmt=v=>v===null||v===undefined?'Bilinmiyor':Number(v).toLocaleString('tr-TR');
const stamp=v=>v?new Date(v).toLocaleString('tr-TR'):'Kayıt yok';
export function mountOperations(doc,{onTask,openProof}){
 const $=id=>doc.getElementById(id), make=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 let data=null,presence=null,model=null,lastKey='',mode='alerts',epoch=0,controller=null,activeAgent=null,stopReplay=()=>{};
 const dialog=$('agentPcDialog'),body=$('agentPcPreview');
 function draw(){stopReplay();stopReplay=()=>{};
  const root=$('opsList');root.replaceChildren();
  $('opsNavCount').textContent=String(model?.count??0);$('opsNavCount').dataset.warning=String(!!model?.count);
  $('opsSummary').textContent=!model?.available?'HQ kuyruk kaydı doğrulanmadı.':(model.count+' müdahale / inceleme uyarısı • '+model.runs.length+' kayıtlı oturum');
  if(!model?.available){root.append(make('p','Bağlantı veya görev kaydı yok; canlı çalışma varsayılmadı.'));return;}
  if(mode==='safety'||mode==='replay'){stopReplay=mountSafetyReplay(doc,root,data,mode,onTask);return;}
  if(mode==='alerts'){
   if(!model.alerts.length)root.append(make('p','Mevcut doğrulanmış kayıtlarda açık uyarı yok.'),make('small','Sağlayıcı bağlantısı yoksa bu, her şey yolunda demek değildir.'));
   for(const a of model.alerts){
    const row=make(a.taskId?'button':'article','','taskRow opsAlert');row.dataset.kind=a.kind;
    row.append(make('small',alertLabels[a.kind]),make('strong',a.title),make('p',a.reason));
    if(a.taskId)row.onclick=()=>onTask(a.taskId);
    root.append(row)
   }
  }else{
   if(!model.runs.length)root.append(make('p','İzinli sağlayıcı oturumu kaydedilmedi.'));
   const walk=(run,parent,depth=0)=>{
    const card=make('div','','opsSession');card.style.marginInlineStart=String(Math.min(depth,5)*10)+'px';
    card.append(make('strong',run.agentName??run.source+' · '+run.runId),make('small',run.title+' • '+(model.phaseLabel[run.phase]??'Durum bilinmiyor')+(run.stale?' • eski kayıt':'')));
    card.append(make('p','Model: '+(run.model??'Bilinmiyor')+' | '+(run.lastAction??'Eylem bilinmiyor')+(run.tool?' / '+run.tool:'')+' • '+stamp(run.lastActionAt)));
    card.append(make('small','Girdi: '+fmt(run.inputTokens)+' · Çıktı: '+fmt(run.outputTokens)+' · Önbellek: '+fmt(run.cachedInputTokens)));
    card.append(make('p','Kapsam: '+(run.scope==='unknown'?'Bilinmiyor':run.scope==='match'?'Eşleşiyor':'Uyuşmuyor: '+run.observedProject)));
    if(run.parentUnavailable)card.append(make('small','Üst oturum kaydı bulunamadı.'));
    const b=make('button','Görevi incele');b.onclick=()=>onTask(run.taskId);card.append(b);parent.append(card);
    for(const child of run.children)walk(child,parent,depth+1);
   }
   for(const r of model.roots)walk(r,root);
   if(model.unknownScope)root.append(make('small',model.unknownScope+' oturumda gerçek çalışma kapsamı bildirilmedi.'));
  }
  root.append(make('small','Kaynak: '+model.providerStatus+' / OpenBot: '+model.presenceStatus+'. Eski ve eksik bilgiler canlı sayılmaz.'));
 }
 $('opsMode').onchange=e=>{mode=e.target.value;draw()};
 function update(next,agents){
  data=next;presence=agents;model=buildOperations(data,presence);
  const k=JSON.stringify([model,mode==="safety"||mode==="replay"?next?.providerEvents?.recentEvents:null,mode==="safety"||mode==="replay"?next?.diagnostics?.timeline:null]);if(k!==lastKey){lastKey=k;draw()}
 }
 function cancel(){controller?.abort();controller=null;++epoch}
 function close(){cancel();activeAgent=null;if(dialog.open)dialog.close()}
 $('agentPcClose').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.addEventListener('close',()=>{cancel();activeAgent=null});
 async function request(url,signal){
  const r=await fetch(url,{cache:'no-store',signal});
  if(!r.ok)throw Error('unavailable');return r.json()
 }
 async function preview(agent,file){
  cancel();const ticket=epoch;controller=new AbortController();
  body.replaceChildren(make('p','İzinli önizleme yükleniyor.'));
  try{
   const q=new URLSearchParams({agent:agent.id,file:file.id}),v=await request('/api/agent-workspace/preview?'+q,controller.signal);
   if(ticket!==epoch||activeAgent!==agent.id)return;
   body.replaceChildren(make('h3',v.label??file.label));
   if(v.type==='image'&&['image/png','image/jpeg','image/webp'].includes(v.mime)&&typeof v.base64==='string'){const img=make('img');img.alt=v.label;img.src='data:'+v.mime+';base64,'+v.base64;body.append(img)}
   else if(v.type==='text'&&typeof v.text==='string')body.append(make('pre',v.text));
   else throw Error('bad preview');
   body.append(make('small','Salt okunur • '+fmt(v.bytes)+' bayt'));
  }catch{if(ticket===epoch)body.replaceChildren(make('p','Dosya kullanım dışı, izinli değil veya güvenli önizlenemiyor.'))}
 }
 async function openPC(a){
  if(!a||!/^[a-f0-9]{24}$/.test(a.id))return false;
  cancel();activeAgent=a.id;const ticket=epoch;controller=new AbortController();
  $('agentPcTitle').textContent=a.name+' · Ajan bilgisayarı';$('agentPcIdentity').textContent='Yerel ajan kimliği: '+a.id+' • Salt okunur';
  const files=$('agentPcFiles'),archive=$('agentPcArchives');files.replaceChildren(make('p','İzinli dosyalar kontrol ediliyor.'));archive.replaceChildren();body.replaceChildren(make('p','İzinli bir dosyayı seç.'));
  const task=data?.tasks?.find(t=>t.id===a.profile?.relatedTask);
  archive.append(make('h3','Görev kanıtları'),make('p',task?.title??'Doğrulanmış görev ataması yok.'));
  for(const proof of reportList(data,task?.id)){
   const b=make('button',proof.title,'taskRow');b.onclick=()=>{close();openProof(task.id,proof.url)};archive.append(b)
  }
  if(!reportList(data,task?.id).length)archive.append(make('small','Göreve bağlı arşiv kanıtı yok.'));
  const run=model?.runs?.filter(r=>r.agentId===a.id)??[];
  archive.append(make('h3','Bildirilen oturumlar'));
  if(!run.length)archive.append(make('small','Bu ajanla açıkça eşlenmiş oturum kaydı yok.'));
  for(const r of run)archive.append(make('p',(r.model??r.source)+' • '+(model.phaseLabel[r.phase]??'Bilinmiyor')+' • '+r.title));
  if(!dialog.open)dialog.showModal();
  try{
   const v=await request('/api/agent-workspace?'+new URLSearchParams({agent:a.id}),controller.signal);
   if(ticket!==epoch||activeAgent!==a.id)return true;files.replaceChildren();
   if(v.status!=='ready')files.append(make('p',v.status==='not-configured'?'Henüz sahip tarafından onaylanmış çalışma dosyası yok.':v.status==='unavailable'?'Ajanın canlı bağlantısı doğrulanmadı.':'Dosya izin kaydı geçersiz.'),make('small','Yerel izin kaydı: agent-workspaces.json. Kurulum: docs/agent-workspace.md.'));
   for(const f of v.files??[]){
    const b=make('button',f.label,'taskRow');b.disabled=!f.available;b.append(make('small',f.available?fmt(f.bytes)+' bayt • '+stamp(f.modifiedAt):'Erişim yok veya boyut sınırı'));b.onclick=()=>preview(a,f);files.append(b);
   }
   if(v.status==='ready'&&!v.files?.length)files.append(make('small','İzinli dosya listesi boş.'));
  }catch{if(ticket===epoch)files.replaceChildren(make('p','Yerel dosya bağlantısı doğrulanamadı.'))}
  return true;
 }
 return {update,openPC,close,isOpen:()=>dialog.open};
}