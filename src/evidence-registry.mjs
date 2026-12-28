// Explicit immutable catalog: archived evidence and local experimental references, never a live build claim.
const row=(project,version,title,type,file,description,taskId=null)=>Object.freeze({
  id:file.replace(/[^a-z0-9]+/gi,'-').toLowerCase(),project,version,title,type,file,description,taskId,
  url:'/studio-proof/'+file
});
export const PROOFS=Object.freeze([
  row('office','v2','3B ofis','image','evidence/v2/Elif-Ops-3B-Ofis.png','Arşivlenmiş v2 görüntüsü.','office-queue-bridge'),
  row('office','v2','İş panosu','image','evidence/v2/Elif-Ops-Pano.png','Arşivlenmiş pano.','office-queue-bridge'),
  row('office','v2','Birim testleri','text','evidence/v2/unit-tests.txt','Arşiv: 24 geçti, 0 kaldı.','office-queue-bridge'),
  row('office','v3','Stüdyo','image','evidence/loop3-studio.png','Üçüncü geliştirme döngüsü ekranı.','office-v3-three-loops'),
  row('office','v3','Kanban','image','evidence/loop3-kanban.png','Arşivlenmiş görev panosu.','office-v3-three-loops'),
  row('office','v3','Birim testleri','text','evidence/loop3-unit.txt','Arşiv: 29 geçti, 0 kaldı.','office-v3-three-loops'),
  row('office','v4','İnsan modeli','image','evidence/v4-real-human-close.png','Arşivlenmiş yakın plan.'),
  row('office','v4','Birim testleri','text','evidence/v4-unit.txt','Arşivlenmiş test çıktısı.'),
  row('office','v5','Yazı yazma','image','evidence/v5-typing.png','Arşivlenmiş karakter animasyonu karesi.','office-v5-natural-motion'),
  row('office','v5','İskelet','image','evidence/v5-skeleton.png','Arşivlenmiş iskelet gösterimi.','office-v5-natural-motion'),
  row('office','v5','Temas / tarayıcı testi','text','evidence/v5-browser-test.json','Arşiv: 336 poz, örneklenen temaslarda 0 raporlanan kesişme; görsel kalite garantisi değildir.','office-v5-natural-motion'),
  row('office','v6','Ofis genel görünüm','image','evidence/v6-final-overview.png','Arşivlenmiş v6 ekranı.','office-v6-real-interior'),
  row('office','v6','Ofis içi','image','evidence/v6-final-room.png','Arşivlenmiş v6 oda.','office-v6-real-interior'),
  row('office','v6','Karakter yakın plan','image','evidence/v6-final-human.png','Arşivlenmiş insan modeli.','office-v6-real-interior'),
  row('office','v6','Temas / tarayıcı testi','text','evidence/v6-final-browser-fixed.json','Arşiv: 364 poz, 525736 örnek, 0 raporlanan temas kesişmesi; tüm pozlara garanti değil.','office-v6-real-interior'),
  row('office','v6','Birim testleri','text','evidence/v6-unit.txt','Arşiv: 34 geçti, 0 kaldı.','office-v6-real-interior'),
  row('office','v7','Sekiz odalı stüdyo','image','evidence/v7-office.png','Gerçek Chromium görünümü; altı proje ve iki yeni yönetim/sunum odası.','office-v7-command-center'),
  row('office','v7','Düzeltilmiş oturma','image','evidence/v7-seated.png','Gerçek rigli insan, kemik hiyerarşisi ve ayak/koltuk yerleşimi düzeltilmiş.','office-v7-command-center'),
  row('office','v7','Müdür odası','image','evidence/v7-manager.png','Gerçek görev kaydı; sağlayıcı ölçümü yokken metrikler bilinmiyor.','office-v7-command-center'),
  row('office','v7','Canlı iş istasyonu','image','evidence/v7-station.png','Arşiv kanıtı ve kayıtlı görev durumundan; gerçek ajan bağlantısı bekliyor.','office-v7-command-center'),
  row('office','v7','Sunum ve sürüm karşılaştırması','image','evidence/v7-presentation.png','Gerçek v2-v6 arşivi karşılaştırma ekranı.','office-v7-command-center'),
  row('office','v7','Tarayıcı entegrasyon testi','text','evidence/v7-browser-test.json','14 insan, 392 poz/geçiş, 573188 örnek; derin temas 0; üç modül doğrulandı.','office-v7-command-center'),
  row('office','v7','Rig geometri testi','text','evidence/v7-rig.txt','10 üretim GLB üzerinde gerçek kemikler, ayak/kolluk/temas testi.','office-v7-command-center'),
  row('office','v7','Birim ve HTTP testleri','text','evidence/v7-unit.txt','40 test geçti; ayrı rig geometri testi de geçti.','office-v7-command-center'),
  row('office','v8','Genişletilmiş stüdyo','image','evidence/v8-studio.png','15 kayıtlı görev istasyonu ve 8 oda. Gerçek sağlayıcı bağlantısı bekliyor.','office-v8-ops-integration'),
  row('office','v8','Proje asansörü','image','evidence/v8-projects.png','Proje portföyü, görev durumları, ön koşullar ve izinli GitHub bağlantıları.','office-v8-ops-integration'),
  row('office','v8','Güvenli işlem taslağı','image','evidence/v8-draft.png','Yerel JSON taslağı, gerçek GitHub işlemi yapmaz.','office-v8-ops-integration'),
  row('office','v8','Canlı sağlayıcı paneli','image','evidence/v8-live.png','İzinli olay kaydı yokken kaynaklar bağlı gösterilmez.','office-v8-ops-integration'),
  row('office','v8','Kalite ve kaynak tanılama','image','evidence/v8-quality.png','Ölçümler ve test arşivi, kaynak kilidi ve tekrar uyarıları.','office-v8-ops-integration'),
  row('office','v8','Cep ofisi','image','evidence/v8-mobile.png','390×844 tarayıcı emülasyonu; gerçek cihaz testi değildir.','office-v8-ops-integration'),
  row('office','v8','Birim ve HTTP testleri','text','evidence/v8-unit.txt','Gerçek Node ve HTTP test çıktısı.','office-v8-ops-integration'),
  row('office','v8','Rig geometri testi','text','evidence/v8-rig.txt','10 gerçek GLB geometri testi.','office-v8-ops-integration'),
  row('office','v8','Tarayıcı kabul testi','text','evidence/v8-browser-test.json','İzole tarayıcı testi; gerçek sağlayıcı veya Windows kabulü değildir.','office-v8-ops-integration'),
  row('office','v9','V9 ofis görünümü','image','evidence/v9-studio.png','Arşivlenen 3B Chromium görünümü; fiziksel masa kapasitesi korunur.','office-v9-live-coordination'),
  row('office','v9','İzinli canlı bağlantı','image','evidence/v9-connection.png','Güncel Codex JSONL alıcısı; gerçek hesap bağlantısı bekliyor.','office-v9-live-coordination'),
  row('office','v9','Toplantı ve karar','image','evidence/v9-meeting.png','Gerçek gündem; insan notu ve yerel öneri, otomatik atama değil.','office-v9-live-coordination'),
  row('office','v9','Yönetim merkezi','image','evidence/v9-management.png','Bağımlılık katmanları, rol geçmişi, bütçe ve kanıt.','office-v9-live-coordination'),
  row('office','v9','Birim ve HTTP testleri','text','evidence/v9-unit.txt','Node test çıktısı.','office-v9-live-coordination'),
  row('office','v9','Rig geometri testi','text','evidence/v9-rig.txt','10 üretim GLB ve örnek poz geometri testi.','office-v9-live-coordination'),
  row('office','v9','Tarayıcı kabul testi','text','evidence/v9-browser-test.json','İzole sentetik Codex JSONL uçtan uca testidir; gerçek hesap değildir.','office-v9-live-coordination'),
  row('office','v10','Kurumsal arayüz kabul','text','evidence/hq-enterprise-ui-qa.json','Dar/geniş ekran ve gerçek menü kabulü.','office-v7-command-center'),
  row('office','v10','Canlı ofis ve karakter kabul','text','evidence/hq-living-office-qa.json','Gerçek tarayıcıda iki karakterin buluşması; geometri ve rota testleri.','office-v5-natural-motion'),
  row('office','v10','Son kalite ve güvenilirlik testleri','text','evidence/hq-final-quality-tests.txt','Son Node/HTTP ve iskelet regresyon testleri. Bağımsız QA yerine geçmez.','office-v9-live-coordination'),
  row('office','v10','Sürüm, kapsam ve kabul kapıları','text','evidence/hq-release-readiness.txt','Birleştirilmiş durum, gerçekleşen iş ve açık kapılar.','office-queue-bridge'),
]);
export const DEMO_FILES=Object.freeze(Object.fromEntries(['ebru.html','ebru.js','ebru-reference.mjs','avatar.html','avatar.js','voice-envelope.mjs','demos.css'].map(f=>['/demos/'+f,'public/demos/'+f])));
const DEMOS=Object.freeze([
  {project:'ebru',title:'Damlama matematik laboratuvarı',url:'/demos/ebru.html',description:'Yerel deneysel CPU karşılaştırması; üretim oyunu veya GPU simülasyonu değildir.'},
  {project:'avatar',title:'Sentetik ses zarfı',url:'/demos/avatar.html',description:'Mikrofon, ses kaydı ve API olmadan yalnızca genlik/çene sayısal önizlemesi.'}
]);
const fileByURL=new Map(PROOFS.map(p=>[p.url,p.file]));
export function proofFile(pathname){
  if(typeof pathname!=='string')return null;
  return fileByURL.get(pathname)??(Object.hasOwn(DEMO_FILES,pathname)?DEMO_FILES[pathname]:null);
}
export function proofRegistry(){return {schema:1,proofs:PROOFS.map(({file,...p})=>({...p})),demos:DEMOS.map(d=>({...d}))};}
