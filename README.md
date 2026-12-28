# Ajan HQ — V10 Web Light
Tek bir ortak 3B ofiste gerçek yerel OpenBot ajanları, görev/karar merkezi, FPS gezinme, dokulu iskeletli insanlar, doğal dolaşım ve kanıt inceleme. Ebru Atlası, Humanoit ve Pack List bağımsız projelerdir; bu repo onların gerçek kaynak kodunu içermez.
## Çalıştırma
Node.js 22+ (node:sqlite destekli). Proje klasöründe:
```powershell
node tools/setup-local.mjs
npm ci --prefix shared-src
npm run build --prefix shared-src
node src/office-server.mjs --port 4796
```
Tarayıcı: http://127.0.0.1:4796/shared-office/ . Kendi mevcut OpenBot kurulumuyla çalıştırmak için Baslat-Ajan-HQ-Canli.cmd; yerel veritabanı ve Local scripts erişimi kendi cihazında olmalıdır. Setup mevcut dosyaları asla üzerine yazmaz. Yeni kurulumda gerçek ajan ve ilerleme uydurulmaz.
Özel GitHub kaydı: kişisel ajan profilleri, ses kayıtları, gerçek görüşme makbuzları, kuyruk/telemetri olayları, kimlik bilgileri, API anahtarları, yerel test girişleri ve modelleri lisans incelemesi gereken TinyASR dağıtım dosyaları hariç. Yetkili TinyASR yerel kurulumu için integrations/tinyasr-local/manifest.json referans alınır; olmadığı durumda yazılı sohbet kullanılabilir. 
## Test ve kanıt
Son üretim Windows koşusunda 195/195 test geçti, tarayıcıda 20 gerçek OpenBot profil, 10 rig, 9 işlevsel alan; sıfır konsol hatası. RTX 4060 ön plan kullanıcı kabulü ve gerçek mikrofon testi açık. [Güncel birleşik durum ve kabul kapıları](docs/hq-release-readiness.md); [test çıktısı](evidence/hq-final-quality-tests.txt). Tam yerel entegrasyon testleri mevcut yerel kuyruk/ajan profili ve isteğe bağlı TinyASR dosyalarını gerektirir. İlk kurulumda bunlar gerçek kullanıcı verisi yerine yazılmaz. Bağımsız QA veya gerçek sağlayıcı yürütme kabulü, test sonucundan ayrı tutulur.
## Lisans
Üçüncü taraf Rocketbox/Avatar Studio MIT bildirimleri ve NVIDIA SimReady CC BY 4.0 varlık bildirimleri docs ve shared-assets içinde korunmuştur. TinyASR binary/model dosyaları dağıtılmaz. Çalışma deposu özeldir.
## Eski sürümler (tarihsel arşiv)

# Elif Ops Office v2

Caner'in projeleri için gerçek Elif Ops görev kaydını gösteren güvenli, yerel kontrol merkezi. 3B sahne Agent Office kaynaklarının MIT lisanslı uyarlamasıdır. Kaynak: https://github.com/canner88/openbot-agent-office, revizyon 4f8dabc2916a13b295bc6f63cda394048b1da21a. Lisans docs/AGENT_OFFICE_LICENSE.txt.

## Başlatma (Windows)
Node.js 20+ kurulu olmalı. ZIP'i yeni bir klasöre aç ve Baslat-Elif-Office.cmd dosyasını çalıştır. Ardından Ofisi-Ac.cmd ile tarayıcıda aç. Port 4786 doluysa komut satırında farklı port ver. Npm veya API anahtarı gerekmez. Mevcut Elif Ops, Codex ve OpenBot konfigürasyonlarına dokunmaz.

## Panolar
- Pano: altı proje, on görev rolü, durumlar, bağımlılıklar, kanıt sayıları, engeller ve geçmiş.
- 3B ofis: gerçek JSON kuyruğundan rol durumu. Kuyrukta aktif görev varsa çalışma, diğer durumlarda bekleme. Bu bir model/ajan çalışma ölçümü değildir.
- Ebru Atlası akşam için bekletilmiştir.
- Kayıt başlangıç anlık görüntüsüdür; Windows'taki mevcut durumun üzerine yazılmaz.

## Gerçek çalışma yürütme
Bu sürüm yalnızca okur. Elif Ops CLI (v1 motoru korunmuştur), yetkili kullanıcı tarafından bilinçli olarak kullanıldığında durum değişir. Bağımlılıklar, en fazla iki aktif görev, kaynak kilidi ve bağımsız QA geçidi. Otomatik kod yürütme veya sağlayıcı bağlantısı yok.
- node src/cli.mjs portfolio-state.json brief
- node src/cli.mjs portfolio-state.json next
- node --test tests/*.test.mjs

## Güvenlik
Yalnızca 127.0.0.1 üzerinde GET. Cross-origin, komut, OpenBot API, swarm, GitHub PR, süreç kontrolü, konum ve IP sorgusu devre dışı. HTML/JS/CSS yerel. Ajan çalışma komutları, hook ve uzak yönetim otomatik yüklenmez. Kuyruk okunamaz veya bütünlüğü bozulursa bağlantı kesilir. Audit zinciri yanlışlıkla bozulmayı tespit eder, imza veya kullanıcı kimlik doğrulaması değildir; yerel dosyayı değiştirme yetkisine sahip kişiler güvenilir olmalıdır.

## Geliştirme
Önceden derlenmiş 3B Office dahil. Kaynak değişikliklerinde cd ui-src, npm ci --ignore-scripts, npm run build. Upstream sunucusu dahil edilmemiştir. src/office-init.mjs yeni bir başlangıç kaydı üretir; var olan dosyayı ezmez. Ortak eski v1 testleri korunur. Bağımsız QA ve Windows kabul testi halen gereklidir.

## v3 / ELİF STUDIO — üç iyileştirme turu (28 Aralık 2026)

- Tur 1: 6 ayrı cam bölmeli proje odası, gerçek görev başına masa ve sembolik robot, isometrik kamera, fare ile bakış/klavye ile gezme, oda/masa denetimi. Önceki 3B Office görünümü /office/ altında korunur.
- Tur 2: renkli oda donanımları, bağımsız toplantı odası; altı sütunlu Kanban, proje/sözcük filtreleri; görev bağımlılığı ve gerçek olay dizisi; ilerleme, engeller, QA, kararlar, tamamlanan işler; yalnızca yerelde JSON görev taslağı üretme; izinli eski test dosyalarını kanıt olarak gösterme.
- Tur 3: canlı oda tabelaları, uygun görev listesi, bağlantı kopması halinde durumları gizleme, görünmeyen 3B sahneyi duraklatma, ekonomik grafik modu, dokunmatik yön tuşları, kanıt dosyalarının v3 allowlist'i.

Başlat: Baslat-Elif-Office.cmd ardından Ofisi-Ac.cmd. Ana adres http://127.0.0.1:4786/ (yeni stüdyo), /studio/ aynı 3B görünüm, /dashboard klasik tablo, /office/ v2 klasik 3B.
- Üstten: sahneye sürükleme ile dön, tekerlek ile yakınlaştır, oda tabelasına veya masasına tıkla.
- Gez: WASD/oklar, sürükleme ile bakış; telefonda yön düğmeleri. Ekonomik düğmesi piksel yoğunluğunu azaltır.
- Görev panosu ve toplantı denetim ekranları salt okunur. Taslaklar kendi başına görev başlatmaz veya dosya yazmaz.
- 11 görevden 10 rol; masalar görev temsilleridir, çalışan model sayısı değildir. Altı odanın dışındaki yeni projeler klasik pano/Kanban'da görülebilir. Bir odada en fazla altı 3B görev masası gösterilir; bütün görevler oda inceleyicisinde/tabloda listelenir.
- Kanıt arşivi yalnız uygulamaya eklenen, bilinen kanıt dosyalarını açar. Dosya yolları kullanıcıdan kabul edilmez.
- 3B görseller özgün prosedürel geometri; ücretli, harici 3B varlık ve yeni runtime servis yok.
- Üretim derlemeleri paket içinde. Kaynak değişimi: cd studio-src, npm ci --ignore-scripts, npm run build. Bağımsız QA ve gerçek Windows/RTX 4060 kabul testi hâlâ gerekir; bulut yazılımsal Chromium renderı gerçek RTX performans ölçümü değildir.
- node --test tests/*.test.mjs ile tüm regresyonları çalıştır. evidence klasöründe üç ayrı tur ekran görüntüsü ve sonuçlar vardır. Geçiş ve bozuk kayıt testleri ayrı geçici kopya üzerinde çalıştırıldı; gerçek teslim kaydı korunmuştur.

### İncelenen referanslar
- [xQc yayın klibi, 27 Aralık](https://www.youtube.com/watch?v=giyhwKg0UhA), [Neon Gamewall](https://neongamewall.com/news/xqc-ai-office-mouse-cheese-wheel-game), [GameRiv](https://gameriv.com/xqc-virtual-office-ai-game-development/): ayrı proje odası, isimli iş istasyonu, rapor/son ekran görüntüsü, toplantıda ilerleme, engel, inceleme. Kaynak kodu ve oynanabilir orijinal paket bulunmadı; klibi tam oynatarak izlemedik. Fikirler özgün geometri/işlevle yeniden uygulandı.
- [The Office / Agent Office OSS](https://github.com/NomadsandVagabonds/agent-office-oss): proje odaları, görev panosu ve proje binder yaklaşımı.
- [Penguin Office](https://github.com/penguagent/penguin-office): etkileşimli 3B ortam ve görev panosu.
- [Cubicle](https://github.com/caglarutkuguler/cubicle): salt okunur durum/engel paneli, kullanıcı dikkat kuyruğu.
- [Claude Office](https://github.com/paulrobello/claude-office): farklı pano modları, durum animasyonu ve gerçek görev listeleri.
- [Codex Office](https://github.com/dante01yoon/codex-office): gerçek oturum ve kullanım ölçümleri. Bu sürümde Codex oturum dosyaları okunmaz, telemetri uydurulmaz.
- İleride değerlendirilecek: izinli Codex/Claude hook bağlantısı, gerçek ekran görüntüsü kayıt hattı, token ve maliyet ölçümü, canlı toplantı/iş atama. Bu sürümde gerçek ajan yönetimi değil, mevcut görev kaydının denetimi yapılır.

## v4 — gerçekçi insan karakterleri (Caner, 28 Aralık 2026 09:10 TSİ)
v3'ün küp robotları kaldırıldı. Microsoft Rocketbox kökenli ve Avatar Studio tarafından glTF'ye dönüştürülmüş 10 farklı giyinik, yüz/cilt/saç/kıyafet dokulu insan modeli yerel GLB olarak paketlendi. Kaynak [Avatar Studio](https://github.com/memoriesrohit/avatar-studio), sabit revizyon 2fd9ec82fbe1613d40ae38aadcca3f410725f740; [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT. Tam lisans ve üçüncü taraf bildirimi docs/ klasöründedir. Yüz, beden, kemik/skin ağırlıkları korundu; gereksiz kıyafet varyantları ve hazır hareket klipleri çıkarıldı; gövde/normal dokuları 1024, yüz renk haritası en fazla 1536 piksel. Özgün iki kemikli kol IK ile oturarak klavyeye yerleştirme, baş/gövde küçük bekleme hareketleri ve yalnız gerçek kuyruk aktif durumunda prosedürel yazma hareketleri. İnsanlar mevcut görev rollerini simgeler; gerçek ajan sayısı veya fiilî çalışma verisi değildir. Görev panelinde "İnsan modeline yakın bak" ile karakteri incele. Klavye tuşları, mouse, ahşap tezgâh dokusu ve temas gölgesi eklendi. GLB dosyaları yalnız izinli 10 dosya adıyla localhost'tan sunulur; GLB içi dokular için yalnız yerel blob erişimi açılmıştır. Haricî model veya API isteği yoktur. Gerçekçi, ışıklandırılmış oyun varlıklarıdır; fotogerçekçi MetaHuman veya Unreal karakteri değildir.
- 31/31 Node ve HTTP testi geçti. Bulut Chromium gerçek sahnede 11 insan örneğinin dokularıyla yüklenmesi (6 mevcut görev rolünün farklı görünümü), erkek/kadın yakın görünüm ve klavye pozu ekran görüntüsü doğrulandı. Sayfa hatası, model yükleme hatası, CSP uyarısı, dış istek yok.
- 10 asset üzerinde rig/skin, gömülü dokular, mesh ve boyut testleri geçti; o anda görevde görünmeyen diğer 4 asset paket içinde vardır. 10 varlık toplam yaklaşık 35 MB. Kaynak kalite/performans bakımından Windows RTX 4060 ve gerçek telefon kabul testi henüz yapılmadı.
- v3 görev sistemi, klasik 3B görünüm, güvenlik ve Ebru'nun bekleyen durumu korunmuştur. Windows gerçek ajan bağlantısı değişmedi.

## v5 — doğal oturuş, iskelet ve temas
- 80 kemikli gerçek rig ve cilt ağırlıkları korunur; gerçek iskelet yardımcı görünümü aç/kapat. Boşta nefes, duruş değişimi, göz kırpma, baş/bakış yönü, omuz/gövde hareketleri; QA/engelli/beklemede eller dinlenir. Gerçek kuyruk aktifse klavye hareketi var. İskeletler ve yüz morfları gerçekten uygulamada çalışır.
- Analitik iki kemikli kol IK, durum kontrollü poz harmanlama, klavyeden elleri önce güvenli yüksekliğe/geriye çekip sonra dinlenme pozuna geçirme. Koltuk geometrisi karakterin oturuşuna uydurulur. Duvar ve masa/sandalye alanlarında birinci şahıs hareket çarpışması.
- v5 Chromium'da 12 insan, 336 poz/geçiş örneği, 488284 örneklenmiş mesh noktasında test edilen derin masa/klavye/oturak/sırtlık kesişimi 0. Bu, her olası karede fiziksel deformasyonun kusursuz olduğu garantisi değildir.
- Humanoit depoları incelendi: caneraktandmr-dot/humanoit revizyon 1e9e48671b693109030615c3a1b82c728318bb9d ve canner88/humanoit revizyon 577032eaa47d7a0e7d3e17f314a07f1b88553ba8. Hazır GLB/FBX/VRM bulunmadı. README'ye göre özel MetaHuman kaynak varlıkları yayıncı koşulları kabul edilmeden indirilemez; bunlar indirilmedi. Kullanıcı kendi izinli, rigli Humanoit GLB dışa aktarımını sağlayınca uyumlu iskelet eşleme ile ayrıca bağlanabilir. Şu an MIT Rocketbox modeli kullanılıyor.

## v6 — fotoğraf referanslı ofis
Caner'in 28 Aralık 09:28–09:29 TSİ paylaştığı iki fotoğrafın stiline göre: gri taş karolar ve gerçekçi derzler, sıcak ahşap ve dolap damarı, antrasit cam çerçeveler, tam boy camlar, siyah ızgara tavan ve gömme ışıklar, mesh sırtlıklı tekerlekli ofis koltukları, gerçek boyuta yakın masa, monitör, bilgisayar kasası, klavye, mouse, çekmeceler, kâğıt, yazıcı, bitkiler ve pencereden endüstriyel hacim. Kullanıcının fotoğrafı dosyaya gömülmedi, dış servise gönderilmedi; özgün 3B geometri ve özgün prosedürel renk/normal haritaları kullanıldı. CC0 Innerscene indirme uçları gerçek varlık yerine yer tutucu döndürdü, Poly Haven API 403 verdi; bu dosyalar kullanılmadı. 
- Üstten görünüm kesit, yürüme/yakın çekim tam boy cam ve tavan; ekonomik kip gölgeleri/piksel yoğunluğunu düşürür. Fiziksel ölçek, masaya ve mobilyalara karşı gezinti sınırı, iskelet inceleme, doğal durum geçişleri korunur.
- 10 farklı görünüm, 13 gerçek görev istasyonu (bazı görünümler tekrar kullanılır). Rol/iş istasyonu temsilleri gerçek ajanların sayısı değildir.
- Son Chromium testi: 13 dokulu insan, 5 yerel renk/normal/fabric haritası, 80 kemikli iskelet, 364 poz/geçiş örneği, **525736 örnek mesh noktasında test edilen derin masa/klavye/sırtlık/oturak/aksesuar kesişimi 0**; 0 sayfa hatası, 0 dış istek, 0 konsol uyarısı. 34/34 test. Örneklenen durumlarla sınırlı doğrulamadır, sürekli fizik simülasyonu veya her kare için mutlak garanti değildir.
- Gerçekçi oyun içi sahne; fotoğraf veya fotogerçekçi Unreal render değildir. RTX 4060/gerçek Windows kabul testi, gerçek ajan bağlantısı ve bağımsız QA bekler.

## v7 — üç denetim modülü, doğal oturuş düzeltmesi
Caner 09:43'te canlı istasyon, müdür odası, test/sunum odasının üçünü onayladı. 09:46'da karakter oturuşunda sakil noktaları tekrar iyileştirme istedi.
- İstasyon: monitör/masa veya "Canlı iş istasyonu" düğmesi, gerçek görev durumu, role göre sorumluluk, tarihli olaylar, bağımlılık/engel, bağlı kanıt görseli ve test dosyası. Son gerçek yerel gözlem varsa sağlayıcı durumunu ayrı ve zaman damgalı gösterir. Kuyrukta aktif olmak gerçek modelin çalıştığını kanıtlamaz.
- Müdür odası: fiziksel yeni oda, en fazla aktif görev kapasitesi, uygun görev, review/karar listesi, gerçek görevlerden proje önceliği, güvenli JSON görev/öncelik taslağı. Gerçek görev yürütme, değişiklik onayı veya harcama yapmaz.
- Sunum/test odası: altı proje seçici, v2–v7 gerçek arşiv ekranları ve test çıktıları, önceki/sonraki sürüm karşılaştırması; güncel ofis/klasik ofis/klasik pano açılabilir. Ebru CPU damlama matematiği ve Elif Avatar sentetik genlik modülü izinli mevcut kaynaklardan hazırlanmış yerel teknik deneylerdir; oyun/gerçek avatar ürünü değildir. Pack List ve diğer projelerin bağlanmış yerel demosu bulunmadığı açıkça gösterilir.
- Doğal oturuş: rig dönüşümünde üst bacaklar Hips yerine Spine'a bağlıydı; eğilme kaynaklı ayak drift'i giderildi, hareket üst omurgaya uygulandı. 10 gerçek GLB'de taban yüksekliği .018 m, 18 örnek harmanda ayak konumu 1 mm içinde sabit. Eller her insanın kıyafetli uyluk yüksekliğine uyarlanır; sandalyeler .367–.434 m oturak yüksekliği, 1.140–1.158 m sırtlık aralığına ayrı uydurulur. Yüz morfları, idle, güvenli kol geçişleri ve kamera çarpışması korunur.
- 40/40 Node/HTTP test; node --test tests/rig/fit-human.test.mjs ayrıca 10 gerçek GLB geometri testi (çalıştırmak için studio-src içinde npm ci gerekir). 14 dokulu insan, 8 oda, 5 malzeme, 392 poz/geçiş ve 573188 örnek mesh noktasında test edilen derin masa/klavye/oturak/sırtlık/aksesuar kesişmesi sıfır; gerçek Chromium yeni üç modül, iki teknik demo, iskelet ve izole CLI gerçek zamanlı gözlem testi geçti; sayfa hatası, harici tarayıcı isteği veya uyarı yok. Gerçek Windows/GPU kabulü ve gerçek sağlayıcı/ajan entegrasyonu bekler.
- Paket observations.json dosyasını boş olarak içerir. Kaydedilmiş gerçek ölçüm yoksa token ve maliyet "Ölçülmedi" gösterilir. CLI yalnız yerel dosyaya açıkça verilen, şema ve görev doğrulamalı kayıt ekler; asla ajan komutu çalıştırmaz. node src/observer-cli.mjs portfolio-state.json observations.json brief mevcut ölçümleri gösterir. record parametresi açık yetkili ajan/izleyicinin kümülatif ölçülmüş runId, taskId, source, status, observedAt, inputTokens, outputTokens, cachedInputTokens ve yalnız sağlayıcıdan bildirilen reportedCostMicros/currency/costBasis alanlarını kabul eder. Eksik alan null; kaynak bilgisi yerel kaydın iddiasıdır, bağımsız sağlayıcı doğrulaması değildir. Aynı koşu için son kümülatif kayıt sayılır; eski kayıt güncel görünmez. Kaynak bağlantısı otomatik yüklenmez, Codex oturum dosyalarına erişilmez. Gerçek olmayan test ölçümü sadece geçici kopyada kullanıldı, üretim dosyasında yoktur.

## v8 — birleşik Elif Ops kontrol merkezi (28 Aralık 2026)

Caner, GitHub ofis depolarından uyumlu bileşenlerin alınmasını ve içeriğin zenginleştirilmesini onayladı. V7 korunarak özgün, bağımsız modüller eklendi. 3B sahne ve 10 gerçek rigli görünüm, 15 görev istasyonu, 8 oda ve kanıt/sunum arşivi korunur. Yazılım sağlayıcıları yeniden kurulmaz.

### Başlat
Windows üzerinde ZIP'i aç, `Baslat-Elif-Office.cmd` çalıştır, ardından `Ofisi-Ac.cmd` veya `Cep-Ofisi-Ac.cmd` düğmesine bas. Node.js 20+ gerekir. Önceden derlenmiş 3B ve 2B arayüzler için npm kurulumu gerekmez. Tarayıcı: http://127.0.0.1:4786/studio/ veya http://127.0.0.1:4786/lite/. Telefon görünümü WebGL gerektirmez; yerel adres yalnız aynı makinede çalışır (telefonun gerçek yerel ağ erişimi bu sürümde açılmadı). 

### Yeni modüller
- **Canlı olay köprüsü:** Codex CLI, Claude Code, OpenBot, Cursor ve açık izinli kaynaklar için normalleştirilen olaylar, görev/koşu eşleştirmesi, zaman, test olayları ve mesaj hedefleri. Sayılar yalnız gerçek sağlayıcı kaydı olarak açıkça sağlandığında tutulur; iki ayrı gözlem defteri birbiriyle toplanmaz. Kaynak etiketi bağlantının bağımsız kanıtı değildir. Boş defterde "bağlı değil" yazılır. 3B masalar taze, test olmayan kayıtların fazına tepki verir; kuyruk durumu ayrı gösterilir. 
- **Kalite:** tekrar eden hatalar, QA redleri, kayıtlı kaynak çakışmaları, kümülatif token/cache/maliyet oranları, gerçek arşiv testleri ve ayrı sağlayıcı test olayları. Otomatik proses öldürme, kontrol ele geçirme, komut çalıştırma veya engelleme yok.
- **Proje asansörü:** fiziksel kontrol tabelasından veya Projeler menüsünden altı proje seçilebilir; her proje için durum, ön koşul/bağımlı işler, onay, geçmiş ve GitHub depo/issue/PR kısayolları. Issue/iş ağacı/PR/onay taslakları yalnız JSON üretir. GitHub'daki uzak issue/PR sayıları sorgulanmadı.
- **Cep ofisi:** küçük ekrana göre optimize edilmiş 2B görev odaları, arama, proje filtresi, görev detayları, dikkat gerektiren kararlar, bağımlılık bağlantıları, geçmiş ve kanıtlar. 390×844 tarayıcı emülasyonu test edildi; gerçek telefon ve ağ erişimi doğrulanmadı.
- **İşbirliği:** açık izinli olaylar arasındaki doğrulanmış hedef bağlantısı, mesaj metni olmadan; ayrı görev bağımlılık görünümü. Ajanlar yalnız kanıtlı gerçek olay veya kuyruk durumu ile temsil edilir.
- **Klavye N:** kayıtlı karar/engel için istasyon açar. Eski gerçekçi karakterler, kemik/oturma ve temas çözümü korunur.
- **Gizlilik:** localhost GET-only API; ağdan açık erişim, otomatik hook, ham sağlayıcı günlükleri/oturum dosyaları, komut veya secret aktarımı yok. Gerçek sağlayıcı olayları elle izinli girdi olarak içe alınabilir: [olay sözleşmesi](docs/v8-events.md). Üretim v8-events.json ve observations.json başlangıçta boş.

Kaynak yaklaşımı: Agent Floor ve OpenBot Agent Office MIT (olay protokolü ve durum); My Office MIT (tanılama ve test); Agent Office MIT (proje asansörü, Git iş akışı taslakları); OpenClaw Office MIT, OpenClaw Mission Control MIT ve Open Workspace Apache 2.0 (hafif kontrol/yetki/bağımlılık fikirleri). Ayrıntılar [v8 olay](docs/v8-events.md), [v8 kalite](docs/v8-diagnostics.md), [v8 proje](docs/v8-projects.md) belgelerinde. Bu sürümde kaynakların çalıştırılabilir, güvenlik açısından riskli sunucuları veya marka/karakter varlıkları kopyalanmadı. Agents Office Sahni.ai ek lisans koşulları nedeniyle alınmadı.

**Doğrulama:** `node --test tests/*.test.mjs` ve ayrı rig testi; gerçek uygulama üzerinden izole Chromium kabul senaryosu `tests/browser/v8-ops.py` (geçici görev ve olay dosyası gerekli, gerçek üretim kaydında çalıştırmayın). Sonuçlar `evidence/v8-unit.txt`, `v8-rig.txt` ve `v8-browser-test.json` dosyalarında. Windows RTX 4060 ve gerçek sağlayıcı bağlama/bağımsız QA hâlâ bekliyor. GitHub'a push yapılmamıştır, Ebru Atlası Unreal kaynakları değiştirilmemiştir.

## V9 · Canlı koordinasyon, toplantı ve yönetim merkezi

V8 muhafaza edilerek üç modül eklendi. `Baslat-Elif-Office.cmd` ve `Ofisi-Ac.cmd` ile açın. Yerel web sunucusu salt okunur ve yalnızca loopback bağlanır. Üretim olay defteri boş gönderilir: gerçek Codex/OpenBot hesabına otomatik bağlanılmaz.

- **Canlı:** Codex CLI'nin belgelenmiş `exec --json` çıktısını, kullanıcı tarafından yetkilendirilmiş açık ve sürekli stdin akışıyla alır. Ham metin, komut, gizli oturum, model yanıtı ve kimlikler tutulmaz. Görev kimliği kullanıcı tarafından seçilir. Kayıtlı fazlar istasyon hareketlerini ve LED'i günceller; test kayıtları gerçek koşu sayılmaz. Bir koşunun tamamlanması görev/QA onayı değildir. Ayrıntılar [V9 sağlayıcı köprüsü](docs/v9-provider.md).
- **Toplantı:** Bir proje ve kayıtlı görev sahiplerini seç; gerçek bağımlılıklardan gündem oluştur; insan yazımı karar ve atama önerisini yerel tarayıcı defterinde sakla, JSON dışa/içe aktar. Gerçek ajan toplantısı, mesaj, görevi devretme veya dış sistem değişikliği yok. [Toplantı modülü](docs/v9-meetings.md).
- **Yönetim:** Açık iş zincirleri, bağımlılıklar, engeller, gerçek kayıtlı görev rolleri, ölçülebilen kaynak bazında token bütçesi taslağı, kanıt ve zaman çizelgesi. Bütçeler yürütmeyi otomatik engellemez; ölçülmeyen değer sıfır değildir. [Yönetim modülü](docs/v9-management.md).
- **3B:** Fiziksel masa kapasitesi korunur (Agent Office 8, diğer projeler 6). Daha çok görev varsa güncel izinli aktif koşular, kuyrukta çalışanlar ve son açık görevler öncelik alır; tamamı proje/görev panosunda erişilebilir. V8'in test edilmiş insan rigleri ve sahne materyalleri korunmuştur.
- **Güvenli çalışma:** Herhangi bir provider CLI'yi ya da model kullanımını yalnız kullanıcı kendi yetkili projesinde başlatır; ofis kendi başına CLI çalıştırmaz. OpenBot, Claude Code, Cursor için V8 normalize olay girişi mevcut; bu sürümde doğrudan hesap bağlantıları yoktur. Windows/RTX, gerçek hesap akışı ve bağımsız QA kabulü ayrıca gereklidir.

V9 browser testi: izole geçici kuyruk ve sentetik, belgelenmiş Codex JSONL olayları kullanarak uçtan uca alıcı→HTTP→3B gösterge kontrolü. Gerçek sağlayıcı oturumu değildir. Gerçek kullanıma dair sayaçlar ancak açık izinli kayıt geldiğinde görünür.


## Ajan HQ V10 — P0.1 güvenilirlik

V9 yedeğinden ayrı kopya. Çekirdek, en fazla aktif görev sayısı, running/review kaynak çakışması, tamamlanmamış önkoşullar, inceleme kanıtı ve eski engel durumlarını doğrular. V2 audit olayının son hash'i kanonik görev/politika snapshot özetini kapsar. Eski V1 kayıtları salt okunur; yerel CLI seal komutu ile açıkça V2'ye aktarılır. Bu hash zinciri imza değildir, yerel dosyaları yazabilen kötü niyetli kişiye karşı güvenlik sınırı oluşturmaz. Gerçek sağlayıcı çağrısı henüz yok; P0.2–P0.5 bekliyor.

P0 işlem katmanı: `node src/cli.mjs portfolio-state.json revision` ile revizyon alınır, yerel değişikliklerde `--expect-revision=<revision>` kullanılır. Eski revizyonda yazma reddedilir; kilit sahibi dış süreç tarafından rastgele kaldırılmaz. Dosya flush ve atomik rename ile saklanır; elektrik kesintisine karşı tam disk dayanıklılığı ve gerçek sağlayıcı attempt/lease/outbox henüz doğrulanmadı.
