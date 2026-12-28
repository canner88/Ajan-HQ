import {projectName} from './model.js';
const E=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const num=n=>n==null?'Ölçülmedi':Number(n).toLocaleString('tr-TR');
const fmtTime=t=>t&&Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('tr-TR'):'Bilinmiyor';
const cost=map=>Object.entries(map??{}).map(([c,n])=>num(n/1e6)+' '+c).join(' · ')||'Ölçülmedi';
function h(root,t){root.append(E('h3','',t))}
function metric(v,l){const n=E('div','stat');n.append(E('b','',v),E('small','',l));return n}
function taskControl(data,id,onTask){
 const t=data.tasks.find(x=>x.id===id),b=E('button','sectionbtn',t?projectName(t.project)+' · '+t.title:id);
 b.addEventListener('click',()=>onTask?.(id));return b;
}
function drawUsage(root,scope,u,bySource=[]){
 const panel=E('div','card');panel.append(E('h3','',scope),E('p','muted','Kümülatif kayıtlar koşu başına tek kez sayılır. Eksik alan sıfır sayılmaz; tüm hesap harcaması değildir.'));
 const stats=E('div','stats metrics-grid');stats.append(metric(num(u.inputTokens),'Giriş token'),metric(num(u.outputTokens),'Çıkış token'),metric(cost(u.reportedCosts),'Sağlayıcı bildirimi maliyet'),metric(u.cacheRate===null?'Ölçülmedi':'%'+num(u.cacheRate),'Karşılaştırılabilir cache oranı'));panel.append(stats,E('p','muted',u.measuredRuns+' / '+u.runCount+' ölçümlü koşu · '+u.cacheComparableRuns+' karşılaştırılabilir cache kaydı · '+u.freshActiveRuns+' güncel çalışma kaydı'));
 if(u.completeComparableRuns)panel.append(E('p','',num(u.outputPerCompletedRun)+' ort. çıkış token (yalnız '+u.completeComparableRuns+' ölçümlü tamamlanan koşu)'));
 for(const s of bySource){const row=E('div','logline');row.append(E('strong','',s.source),E('small','',s.measuredRuns+' ölçümlü koşu · giriş '+num(s.inputTokens)+' / çıkış '+num(s.outputTokens)+' · '+cost(s.reportedCosts)));panel.append(row)}
 root.append(panel)
}
const warningText={'repeat-qa-failure':'Tekrarlanan QA reddi','repeat-run-error':'Tekrarlanan ayrı hata koşuları','repeat-provider-error':'Tekrarlanan sağlayıcı hata olayları','provider-resource-overlap':'Sağlayıcı kaynak çakışması'};
const timelineLabels={'run-start':'Görev alındı','queued':'Görev eklendi','handoff':'Kanıt teslim edildi','blocked':'Engelleme','unblocked':'Engel kaldırıldı','qa-pass':'QA kabulü','qa-fail':'QA reddi','provider-running':'Çalışma kaydı','provider-waiting':'Bekleme kaydı','provider-completed':'Bitiş kaydı','provider-error':'Hata kaydı','provider-test-pass':'Test geçti','provider-test-fail':'Test hata bildirimi','event-join':'Ajan katıldı','event-think':'Düşünme','event-start':'Başlangıç','event-tool':'Araç kullanımı','event-wait':'Bekleme','event-finish':'Bitiş','event-failure':'Hata','event-leave':'Ayrıldı','event-idle':'Boşta','event-test-start':'Test başladı','event-usage':'Ölçüm','event-message':'İletişim'};
const verdict={passed:'Geçti',failed:'Hata',partial:'Kısmi',unknown:'Belirsiz'};
export function renderDiagnostics(root,data,{onTask}={}){
 root.append(E('div','eyebrow','OPERASYON · KALİTE · VERİMLİLİK'),E('h2','','Kayıtlı ölçüm ve kalite merkezi'));
 const d=data?.diagnostics;if(!d){root.append(E('p','unavailable','Tanılama verisi bağlı değil.'));return}
 root.append(E('p','muted',d.scope));
 drawUsage(root,'Yerel gözlem dosyası · kullanım ve maliyet',d.observationUsage,d.usageBySource);
 if(d.providerUsage)drawUsage(root,'Sağlayıcı olay dosyası · ayrı ölçüm kapsamı',d.providerUsage,d.providerUsageBySource);
 if(d.providerUsage)root.append(E('p','muted','İki kapsamdaki koşular örtüşebilir; toplamlar birbirine eklenmez.'));
 const grid=E('div','command-grid'),warn=E('div','card'),locks=E('div','card');
 h(warn,'Tekrarlanan hata ve inceleme uyarıları');warn.append(E('p','muted','Yalnız uyarı. Ajanları durdurmaz ve komut çalıştırmaz.'));
 if(!d.warnings.length)warn.append(E('p','muted','Kayıtlı eşik aşımı yok; bu, sistemin hatasız olduğunun kanıtı değildir.'));
 for(const w of d.warnings){warn.append(E('strong','unavailable',(warningText[w.kind]??'İnceleme uyarısı')+' · '+w.count+' kayıt'),E('p','muted',(w.source?w.source+' · ':'')+fmtTime(w.lastAt)),taskControl(data,w.taskId,onTask))}
 h(locks,'Kuyruk kaynakları');locks.append(E('p','muted','Yalnız açıkça bildirilmiş kaynak kimlikleri. Ajan dosyaları taranmaz.'));
 if(!d.resources.held.length)locks.append(E('p','muted','Kilitli kaynak kapsamı kaydedilmemiş.'));
 for(const r of d.resources.held){const item=E('div','logline');item.append(E('strong',r.taskIds.length>1?'unavailable':'',r.resource+(r.taskIds.length>1?' · çakışma':' · ayrıldı')));for(const id of r.taskIds)item.append(taskControl(data,id,onTask));locks.append(item)}
 for(const r of d.resources.waiting){locks.append(E('p','muted',r.resource+' · kapsam boşalınca uygunluk yeniden değerlendirilir.'),taskControl(data,r.taskId,onTask))}
 if(!d.resources.overlaps.length)locks.append(E('p','muted','Kayıtlı kapsam çakışması yok; gerçek dosyalar taranmamıştır.'));
 if(d.providerResources){h(locks,'Güncel sağlayıcı koşuları ve kayıtlı görev kapsamları');for(const r of d.providerResources.overlaps??[])locks.append(E('p','unavailable',r.resource+' · '+r.taskIds.length+' kayıtlı sahip'));if(!d.providerResources.overlaps?.length)locks.append(E('p','muted','Sağlayıcı kaynak çakışması kaydedilmedi.'))}
 grid.append(warn,locks);root.append(grid);
 h(root,'Test sonuçları ve arşiv kanıtları');
 root.append(E('p','muted','Arşiv test sonuçları ait oldukları sürümü gösterir; son sürüm için yeni test iddiası değildir.'));
 const tests=E('div','meeting-grid');for(const t of d.tests.archived??[]){const c=E('div','card');c.append(E('span','badge',t.version+' · ARŞİV'),E('h3','',t.suite),E('strong',t.verdict==='failed'?'unavailable':'',verdict[t.verdict]??'Belirsiz'));if(t.total!=null){const bar=E('div','bar'),fill=E('i');fill.style.width=(t.passed/t.total*100)+'%';bar.append(fill);c.append(bar,E('p','',t.passed+' geçti / '+t.total+' test · '+t.failed+' hata · '+(t.skipped+t.todo+t.cancelled)+' diğer'));}if(typeof t.url==='string'&&/^\/studio-proof\/evidence\/[a-zA-Z0-9_./-]+\.txt$/.test(t.url)&&!t.url.includes('..')){const a=E('a','','Arşiv kanıtını aç');a.href=t.url;a.target='_blank';a.rel='noopener noreferrer';c.append(a)}tests.append(c)}
 if(!tests.childElementCount)tests.append(E('p','muted','Arşiv test kanıtı bulunamadı.'));
 for(const t of d.tests.provider??[]){const c=E('div','card');c.append(E('span','badge',t.source+' · KAYIT'),E('h3','',t.suite),E('p',t.verdict==='failed'?'unavailable':'',t.total===null?(verdict[t.verdict]??'Belirsiz')+' · test sayısı bildirilmemiş':t.passed+' geçti / '+t.total+' kayıtlı test · '+t.failed+' hata'),E('p','muted',fmtTime(t.when)),taskControl(data,t.taskId,onTask));tests.append(c)}root.append(tests);
 h(root,'Olay geçmişi');root.append(E('p','muted','Kuyruk olayları ve izinli yerel ajan gözlemleri. Ham terminal ve mesaj içerikleri gösterilmez.'));
 const timeline=E('div','timeline');for(const e of d.timeline??[]){const row=E('div','logline');row.append(E('strong','',timelineLabels[e.kind]??'Kayıt'),E('small','muted',fmtTime(e.when)+(e.source?' · '+e.source:'')),taskControl(data,e.taskId,onTask));timeline.append(row)}if(!timeline.childElementCount)timeline.append(E('p','muted','Henüz olay kaydı yok.'));root.append(timeline)
}
