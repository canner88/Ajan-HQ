import {buildCompanyRouting} from './office-company-routing.mjs';
import {buildDailyGovernance} from './office-daily-governance.mjs';
import {buildCompanyMetrics,providerRunEvidence,activeProviderWorkload} from './office-company-metrics.mjs';
import {organizationAssignment,OFFICE_DEPARTMENTS} from './office-organization.mjs';
const states={queued:'Sırada',running:'Çalışılıyor',review:'Kalite bekliyor',blocked:'Engelli',awaiting_owner:'Karar bekliyor',done:'Tamamlandı'};
const departmentLabel=id=>OFFICE_DEPARTMENTS.find(d=>d.id===id)?.short??'Sınıflandırılmamış';
const safe=s=>String(s??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,110);
export function companyDraft(kind,record){
 if(!record?.draft||record.draft.dispatch!==false||record.draft.mode!=='draft'||!record.taskId||!['assignment','quality'].includes(kind))return null;
 const agentId=kind==='quality'?record.reviewer?.agentId:record.agentId;
 if(!/^[a-f0-9]{24}$/.test(agentId??'')||agentId!==record.draft.agentId||record.taskId!==record.draft.taskId)return null;
 const id=safe(record.taskId),title=safe(record.title);
 let message=kind==='assignment'?
  'Ajan HQ | Görev '+id+' ('+title+'). Önkoşulları, kapsamı ve yetkiyi tekrar doğrula. Yalnız bu görevi ele al; gerekli planı, uygulanabilir sonucu, gerçek kanıtları ve engelleri raporla. Başka iş, dış işlem veya kendi QA kabulünü başlatma.':
  'Ajan HQ | Bağımsız QA '+id+' ('+title+'). Önce gerçek uygulayan kimliğini doğrula; aynı kişiysen dur. Kayıtlı kanıtları ve kabul ölçütlerini bağımsız incele. Test sonucu, eksik ve riskleri raporla. Kanıt yetersizse belirt. Otomatik kabul, dış işlem veya kod değişikliği yapma.';
 return {agentId,message:message.slice(0,600)};
}
export function mountCompanyControl({container,getSnapshot,onDraft,onTask,onMeeting,onAgent}){
 const doc=container.ownerDocument,make=(tag,text='',cls='')=>{const e=doc.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 const btn=(text,fn)=>{const b=make('button',text,'hqCoButton');b.type='button';b.onclick=fn;return b;};
 const labels=[['routing','Dağıtım'],['quality','Kalite'],['daily','Günlük rapor'],['metrics','Performans']];
 const fmt=x=>x===null||x===undefined?'—':typeof x==='number'?x.toLocaleString('tr-TR'):String(x);
 let tab='routing',notice='',last=null;
 function build(s){return {routing:buildCompanyRouting(s.portfolio,s.presence,{organizationAssignment}),governance:buildDailyGovernance(s.portfolio,s.presence),metrics:buildCompanyMetrics(s.portfolio,s.presence,{organizationAssignment})};}
 function openDraft(kind,taskId,agentId){
  const fresh=build(getSnapshot()),list=kind==='quality'?fresh.governance.reviewQueue:fresh.routing.proposals;
  const r=list.find(x=>x.taskId===taskId&&(kind==='quality'?x.reviewer?.agentId:x.agentId)===agentId),draft=companyDraft(kind,r);
  if(!draft){notice='Uygunluk değişti. Yeni öneriyi kontrol et.';last=fresh;render();return;}
  notice='Taslak açıldı. Yalnız açık gönderim ile OpenBot’a iletilir.';render();onDraft(draft.agentId,draft.message);
 }
 function detail(title,desc){const d=make('article','','hqCoCard');d.append(make('strong',title),make('small',desc));return d;}
 function stat(parent,label,value){const n=make('div','','hqCoStat');n.append(make('small',label),make('b',fmt(value)));parent.append(n);}
 function render(){
  if(!last)return;container.replaceChildren();
  const nav=make('div','','hqCoTabs');nav.setAttribute('role','tablist');for(const [id,label] of labels){const b=btn(label,()=>{tab=id;notice='';render()});b.setAttribute('role','tab');b.setAttribute('aria-selected',String(tab===id));nav.append(b)}container.append(nav);
  if(notice)container.append(make('p',notice,'hqCoNotice'));
  const r=last.routing,g=last.governance,m=last.metrics,body=make('section','','hqCoBody');body.setAttribute('role','tabpanel');
  if((tab==='daily'||tab==='quality')&&!g.available){body.append(detail('Kuyruk bağlantısı doğrulanmadı','Görev, QA ve günlük rapor verisi bilinmiyor. Bağlantıyı yeniden kontrol et.'));container.append(body);return;}
  if(tab==='routing'){
   body.append(make('p',r.message));const s=make('div','','hqCoStats');stat(s,'Hazır görev',r.readyCount);stat(s,'Öneri',r.proposalCount);body.append(s);
   for(const x of r.proposals){const row=detail(x.agentName+' · '+x.title,x.reason+' · '+x.priority);const e=x.matchEvidence;if(e)row.append(make('small','Rol: '+(e.roleMatch==='primary'?'birincil':'ikincil')+' · aktif kayıt: '+fmt(e.activeAttributedRuns)+' · iş yükü: '+(e.workloadKnown?'ölçüm var':'eksik')));if(x.capabilityLabels?.length)row.append(make('small',x.capabilityLabels.slice(0,4).join(' · ')));row.append(btn('Görevi incele',()=>onTask(x.taskId)),btn('Taslak hazırla',()=>openDraft('assignment',x.taskId,x.agentId)));body.append(row)}
   for(const b of r.blocked)body.append(detail('Atama bekliyor',b.reason));
   body.append(make('small','Öneriler sıradaki gerçek görevler içindir; tamamlanan veya engelli iş yeniden başlatılmaz.'));
  }else if(tab==='quality'){
   body.append(make('p','Bağımsız inceleme · kanıt, yetki ve ayrı denetçi. Öneri bir kabul kararı değildir.'));
   if(!g.reviewQueue.length)body.append(detail('Açık QA görevi yok','Kayıtta bağımsız kalite incelemesi bekleyen iş bulunmuyor.'));
   for(const x of g.reviewQueue){const row=detail(x.title,fmt(x.evidenceCount)+' kayıtlı kanıt · '+x.reason);if(x.reviewer)row.append(make('small','Aday: '+x.reviewer.name));row.append(btn('Kanıt ve görevi incele',()=>onTask(x.taskId)));if(x.draft)row.append(btn('QA taslağı hazırla',()=>openDraft('quality',x.taskId,x.reviewer.agentId)));body.append(row)}
  }else if(tab==='daily'){
   body.append(make('p',g.day+' · Yönetim gündemi taslağı. Gerçek kuyruk kayıtlarından derlendi; toplantı yapılmış sayılmaz.'));
   const s=make('div','','hqCoStats');stat(s,'Kayıtlı görev',g.coverage.taskCount);stat(s,'Bugünkü kayıtlı olay',g.coverage.retainedEvents);body.append(s);
   body.append(make('small','Geçmiş görev başına son 12 olayla sınırlı; eksik geçmiş sıfır etkinlik anlamına gelmez.'));
   for(const d of g.departments.filter(d=>d.id!=='unassigned'||Object.values(d.current).some(Boolean))){const row=detail(d.title,'Aktif '+d.current.running+' · QA '+d.current.review+' · Engel '+d.current.blocked+' · Tamam '+d.current.done);row.append(make('small','Bugünkü kayıt: '+d.today.claimed+' alındı · '+d.today.handoff+' teslim · '+d.today.reviewPassed+' QA kabul · '+d.today.reviewFailed+' ret'));body.append(row)}
   body.append(make('strong','Yönetim gündemi'));if(!g.meetingAgenda.length)body.append(make('small','Açık gündem maddesi yok.'));for(const x of g.meetingAgenda){const row=detail(x.title,states[x.status]??x.status);row.append(btn('Görevi aç',()=>onTask(x.taskId)));body.append(row)}
   body.append(make('strong','Bölüm sorumlularından rapor iste'));
   if(!g.connected)body.append(make('small','Canlı bağlantı doğrulanmadı; rapor isteği gönderilemez.'));
   for(const d of g.departments.filter(d=>d.id!=='unassigned')){
    const lead=(getSnapshot().presence?.agents??[]).find(a=>organizationAssignment(a)?.department===d.id&&organizationAssignment(a)?.lead);
    if(!lead)continue;
    const b=btn(departmentLabel(d.id)+' · rapor taslağı',()=>{
     const snap=getSnapshot(),fresh=buildDailyGovernance(snap.portfolio,snap.presence),a=(snap.presence?.agents??[]).find(a=>a.id===lead.id&&organizationAssignment(a)?.department===d.id&&organizationAssignment(a)?.lead);
     const work=activeProviderWorkload(providerRunEvidence(snap.portfolio),a?.id);if(!fresh.available||!fresh.connected||!a||a.phase!=='idle'||a.profile?.providerAssignment!=='applied'||a.profile?.dispatch!==false||work.conflict||work.activeAttributedRuns>0){notice='Bölüm sorumlusu şu an uygun değil.';render();return;}
     const t=fresh.departments.find(x=>x.id===d.id);
     const prompt=('Ajan HQ | '+fresh.day+' '+t.title+' yönetim raporu. Gerçek kayıt: aktif '+t.current.running+', QA '+t.current.review+', engel '+t.current.blocked+', tamam '+t.current.done+'. Bugünkü kayıtlı teslim '+t.today.handoff+', QA kabul '+t.today.reviewPassed+'. Kendi doğrulanabilir ilerlemeni, engelleri, kanıtları ve önerilen sonraki adımları Elif için özetle. Eksik veriyi açıkça belirt; diğer ajanlar adına rapor uydurma, dış işlem veya yeni görev başlatma.').slice(0,600);
     onDraft(a.id,prompt);
    });b.disabled=!g.connected||lead.phase!=='idle';body.append(b);
   }
   body.append(btn('Toplantı karar defteri',onMeeting));
  }else{
   renderMetrics(body,m,{make,detail,stat,fmt,btn,onAgent});
  }
  container.append(body);
 }
 return {update(s){last=build(s);render();return last;},render};
}
function renderMetrics(body,m,{make,detail,stat,fmt,btn,onAgent}){
 body.append(make('p','Gerçek kuyruk ve sağlayıcı ölçümleri. — = ölçüm yok; bağlantı, görev ilişkisi ve başarılı teslim aynı şey değildir.'));
 const counts=make('div','','hqCoStats');stat(counts,'HQ görevleri',m.queue?.total);stat(counts,'Tamamlanan',m.queue?.counts?.done);stat(counts,'Ajanla eşleşen koşu',m.coverage?.attributedHqRuns);stat(counts,'Eşleşmeyen koşu',m.coverage?.unattributedHqRuns);body.append(counts);
 const pct=x=>Number.isFinite(x)?Math.round(x*100)+'%':'—';
 const cov=(a,k)=>a.measurementCoverage?.complete?.[k]?'':' (kısmi/eksik)';
 const cost=a=>a.reportedCosts?Object.entries(a.reportedCosts).map(([c,v])=>(v/1000000).toLocaleString('tr-TR',{maximumFractionDigits:6})+' '+c).join(' · ')+cov(a,'reportedCosts'):'—';
 const measurements=(r,a)=>{
  r.append(make('small','Bitmiş oturum '+fmt(a.completedRuns)+' · hata '+fmt(a.failedRuns)+' · bitiş '+pct(a.observedCompletionRate)+' · hata oranı '+pct(a.terminalRuns>0?a.failedRuns/a.terminalRuns:null)));
  r.append(make('small','Girdi '+fmt(a.inputTokens)+cov(a,'inputTokens')+' · çıktı '+fmt(a.outputTokens)+cov(a,'outputTokens')+' token'));
  r.append(make('small','Bildirilen maliyet: '+cost(a)));
 };
 if(m.coverage?.truncated)body.append(make('small','Sağlayıcı kayıtları sınırlı; ölçüm toplamları tam kapsamlı değil.'));
 body.append(make('strong','Departmanlar'));
 for(const d of m.departmentMetrics??[]){const row=detail(departmentLabel(d.department),'Profil '+d.profiles+' · çalışıyor '+fmt(d.working)+' · bekliyor '+fmt(d.waiting)+' · boşta '+fmt(d.idle));measurements(row,d);body.append(row);}
 body.append(make('strong','Ajan performansı'));if(!m.agentMetrics?.length)body.append(make('small','Doğrulanmış ajan ölçümü yok.'));
 const phase={working:'Çalışıyor',waiting:'Bekliyor',idle:'Boşta',unknown:'Bilinmiyor'};
 for(const a of m.agentMetrics??[]){const row=detail(a.name??'Ajan',departmentLabel(a.department)+' · '+(phase[a.phase]??'Bilinmiyor'));measurements(row,a);row.append(make('small','Kuyruk bağlantısı: '+(a.linkedTask?states[a.linkedTask.status]??'Bilinmiyor':'Yok')));if(a.id)row.append(btn('Ajanı incele',()=>onAgent(a.id)));body.append(row);}
 body.append(make('small','Oturum bitiş oranı, ürün kalitesi veya kesin başarı puanı değildir. Kayıtlı QA sonuçlarını Günlük rapor bölümünde inceleyebilirsin.'));
}