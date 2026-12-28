import {bridgeCommand,liveSummary} from './v9-live.mjs';
import {projectName,ownerName} from './model.js';
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const button=(s,f)=>{const b=el('button','',s);b.type='button';b.addEventListener('click',f);return b};
const phase={thinking:'Düşünüyor',working:'Çalışıyor',waiting:'Onay bekliyor',running:'Çalışıyor'};
let lastTask='';
export function renderV9Connection(root,data,{onTask=()=>{},onFocus=()=>{}}={}){
 const summary=liveSummary(data),card=el('section','v9-connect card');
 card.append(el('div','eyebrow','V9 / CANLI BAĞLANTI'),el('h2','','Ajan akışını bağla'));
 const metric=el('div','v9-connect-metrics');
 for(const [num,label] of [[summary.active.length,'güncel aktif koşu'],[summary.activeTasks.length,'etkin iş istasyonu'],[summary.stale.length,'eski kayıt'],[summary.tests.length,'test koşusu']]){
  const m=el('div','stat');m.append(el('b','',String(num)),el('small','',label));metric.append(m)
 }
 card.append(metric,el('p',summary.active.length?'':'unavailable',summary.active.length?'Güncel, açıkça içe aktarılan yerel koşular. Bağlantı, kullanıcı tarafından başlatılan akışa dayanır.':'Canlı çalışma gözlemlenmiyor. Aşağıdaki bağlantı kullanıcı tarafından başlatılmalıdır.'));
 if(summary.active.length){const list=el('div','v9-active-list');for(const r of summary.active){const t=data.tasks.find(t=>t.id===r.taskId);const row=el('article','v9-active-row');row.append(el('strong','',t.title),el('small','muted',projectName(t.project)+' · '+ownerName(data,t.role)+' · '+r.source+' · '+(phase[r.phase]??r.phase)),button('İstasyona git',()=>onTask(t.id)),button('3B masayı göster',()=>onFocus(t.id)));list.append(row)}card.append(list)}
 const grid=el('div','v9-connect-grid'),instructions=el('div',''),providers=el('div','');
 instructions.append(el('h3','','Codex CLI · açık izinli JSON akışı'),el('p','muted','1. Node.js ve giriş yapılmış Codex CLI gerekir. Ofis paketinin klasöründe terminal aç.\n2. İzlenecek mevcut görevi seç.\n3. Yalnız kendi başlattığın Codex komutunun --json çıktısını aşağıdaki alıcıya borula. Bu panel komut çalıştırmaz.'));
 const select=el('select','');select.setAttribute('aria-label','İzlenecek görev');for(const t of data.tasks){const option=el('option','',projectName(t.project)+' / '+t.title+' ('+t.status+')');option.value=t.id;select.append(option)}
 if(!data.tasks.length){select.disabled=true;instructions.append(el('p','unavailable','Kayıtlı görev bulunamadı.'))}
 else{
  select.value=data.tasks.some(t=>t.id===lastTask)?lastTask:data.tasks.find(t=>t.status==='running')?.id??data.tasks[0].id;
  const output=el('textarea','draft-output');output.readOnly=true;output.setAttribute('aria-label','Codex bağlantı komutu');output.rows=2;
  const note=el('p','muted','');
  function update(){lastTask=select.value;output.value='| '+bridgeCommand(lastTask,data.tasks);const t=data.tasks.find(t=>t.id===lastTask);note.textContent=t.status==='running'?'Kuyruk aktif.': 'Görev '+t.status+' durumda. Gözlem kuyruk durumunu değiştirmez; başlamadan önce görev izinlerini kontrol et.'}
  select.addEventListener('change',update);update();
  instructions.append(select,output,note,button('Alıcı komutunu seç',()=>{output.focus();output.select()}),el('p','muted','Yalnız yapmaya yetkili olduğun projede Codex’i çalıştır. Kod, komut, sohbet, API anahtarı veya gizli oturum dosyası ofise aktarılmaz. Gerçek sağlayıcı kullanımı kendi kotana tabidir. Sonuçlar otomatik QA onayı değildir.'));
 }
 providers.append(el('h3','','Sağlayıcı durumu'),el('p','','Codex CLI: stdin alıcısı mevcut; kurulum ve gerçek hesap testi kullanıcı bilgisayarında yapılmalı.'),el('p','','OpenBot, Claude Code, Cursor: V8 izinli normalize olay şeması destekleniyor. Hazır çalışan bağlayıcı veya oturum bağlantısı iddiası yok.'),el('p','muted','Gerçek sağlayıcı bağlantısı mevcut olduğunda 3B masanın hareketleri ve göstergesi kayıtlı fazdan güncellenir. 120 saniye sonra kayıt eski sayılır.'));
 grid.append(instructions,providers);card.append(grid);root.append(card);
}
export function renderLiveHud(root,data,openLive,onFocus){
 if(!root)return;
 const s=liveSummary(data);root.replaceChildren();
 const badge=el('div','v9-live-badge',s.active.length?'● '+s.active.length+' canlı koşu':'○ Sağlayıcı bekleniyor');badge.dataset.active=s.active.length?'yes':'no';
 root.append(badge,button('Canlı panel',openLive));
 if(s.activeTasks.length)root.append(button('Aktif masaya git',()=>onFocus(s.activeTasks[0])));
}
