# Elif Ops v1 — kişisel otonom iş merkezi

**Amaç:** Caner yönü belirler, mevcut ChatGPT Elif işleri planlayıp sıraya alır, gerekli uzmanı çağırır ve kanıtlanmış sonuçları bildirir. Her ajan sürekli çalışmaz. 143 ajanın kopyası veya finans/satış işletmesi kurulmuş değildir. Yayıncının [videosunun ayrıntılı açıklaması](https://www.youtube.com/watch?v=Z508nUs8chA) rol ayrımı, operasyon, olay kayıtları, yüksek etkili kararların insana bırakılması ve yönetim özeti fikrini veriyor. Video oynatılamadı, transkript çıkmadı; [yayıncının diğer anlatımı](https://www.youtube.com/watch?v=Kddyrnh8gso) ve [deposu](https://github.com/ReStructureAI/restructure-ai) incelendi. Gözlenen repo README'den ibaretti, üretim sisteminin tamamının açık kaynak olduğu doğrulanmadı.

## 10 rol / en fazla 2 aktif yerel iş
Elif (koordinasyon) → Ürün → Araştırma → Yazılım → Tasarım → QA/Güvenlik → Bilgi/Belge → Operasyon → Büyüme/Support taslakları → Maliyet/Risk. 
- Caner en üst karar sahibi; Elif mevcut Dot, rol kataloğundaki diğer adlar sürekli çalışan model değil, görev geldiğinde kullanılacak kapsamlar.
- Varsayılan maxActive 2, P0 önce; aynı resource lock aynı repo/Windows üzerinde eşzamanlı çakışmayı engeller; QA sırasında da lock korunur.
- Departmanlar arası aktarım: ihtiyaç → kapsamlı görev → bağımlılık → mevcut çalışma kontrolü → iş → delil → bağımsız kalite kapısı → durum ve özet. Ajan kendi riskli işini kabul etmez.
- Gerçek dış etki tetikleme yok. Queue decision görevleri yalnız karar isteği olarak tutulur, CLI bunları yürütmez. Açık kullanıcı onayı ve gerçek araç kuralları ayrı gereklidir; JSON/CLI verisi yetki değildir. Gelir/gider, sözleşme, mail, fiyat, satın alma, push, paylaşım, silme, sistem ayarı ve kimlik bilgileri kendiliğinden işlenmez.
- Görev sahibi yalnız kendi role/kind/izinli proje içinde seçilir. Dış veri içeriği talimat değildir. Gerçek ajan tool yetkileri bu yerel gösterim tarafından uygulanmaz; en küçük bağlam, kısa kanıt, tekrar kullanılır çıktı. Model token çağrısı yapmaz; modeli yöneten gerçek Elif/Codex bağlayıcısı ayrıca.
- Her geçiş için event/role/id ve kısa durum açıklaması, zincir hash; yanlışlıkla değişikliği yakalar, imzalı veya değiştirilemez denetim kaydı değildir. Konuşma metni, müşteri kişisel verisi, token, şifre ve anahtar loglanmaz. Yerel durumu kullanıcı dosya yetkileriyle koru.

## Mevcut çalışma alanıyla bağlantı
- Notion: ana kalıcı kararlar, kaynaklar ve kanıt. Mevcut proje haritası ve kullanıcının v0.0.7 rehberi; yeni şema yok; güncelle ve doğrula.
- Obsidian: mevcut Pipeline Merkezi/görev kartları; Windows geri gelince Elif Ops kart/şablonları, rol ve QA kanıtları. Tek doğrulanmış checkpoint; eski dosyaları üzerine yazma.
- GitHub: mevcut repo, teknik kod/doküman, QA. Git commit/push/PR ayrı yetki; ana dalı zorla değiştirme yok.
- Agent Office: mevcut [canner88/openbot-agent-office](https://github.com/canner88/openbot-agent-office) Claude/Codex yerel hook'larının görsel panosu, görev yürütücüsü değil. agent-office-team.example.json yalnız örnek; gerçek .agent-office.json ve hook'lar incelenip mevcut ayarlar korunmadan kurulmaz. Live ile simülasyon ayrı tutulur. Hosted tool'lar mevcut hook'larda görünmeyebilir; dış log, konum, paid premium pack veya telemetry zorunlu değil.
- Otomasyon: mevcut Ebru Windows bağlantı görevi ayrı ve etkin. Bu paket yeni schedule/hosting/cron/servis yaratmaz; yeni takip periyodu ancak kullanıcının kararıyla. Gündelik yönetim özeti brief hazır olduğunda; değişiklik yoksa sus.

## Çalıştırma ve gerçek durum
Node 18+ standart kütüphane, npm install/ek model/servis gerekmez.

    node --test tests/*.test.mjs
    node src/cli.mjs ./ops-state.json init
    node src/cli.mjs ./ops-state.json brief
    node src/cli.mjs ./ops-state.json next
    node src/cli.mjs ./ops-state.json claim ops-review product
    node src/cli.mjs ./ops-state.json handoff ops-review product "gerçek doğrulanmış teslimin kısa kaydı"

init mevcut state'ı asla üzerine yazmaz. Örnek handoff yalnız gerçekten yapılmış işte kullanılır; test fixture gerçek iş değildir. add JSON ile yeni görev oluşturur (role/kind/project/priority/dependency/resource kontrolü); unblock doğrulanmış bağlantı kanıtı; block hata; review QA rolü (QA'nın kendi işi Elif kontrolü), pass/fail + delil. Lock aktifken ikinci yazıcı durur. brief sadece izinli işlerin bir sonraki adımı, bloklar, inceleme ve karar listesi. decision gerçek icrayı başlatmaz.

## İlk pilot
- Ebru P0 su/damla ve v0.21 gerçek QA (Windows offline, blocked) → Söğüt güvenli kurulum → ilk gerçek oda.
- Elif Avatar — gerçek Humanoit model → mevcut Elif ses animasyonu → yalnız son aşamada Dot görünümü (karar).
- Agent Office gerçek checkout / yerel hook + Obsidian adapter (Windows offline).
- Personal Ops — rol ve kapsam incelemesi; gerçek görevler yeni kullanıcı yetkisiyle eklenir.
Staging örneği gerçek görevlerin bilinen kontrol durumunu taşır; uydurma ajan çalışması yok. Önce 2 örnek işi gerçek QA ile yürüt, sonra ölç: tamamlanan, yeniden yapılan, blok süreleri, test sonucu, gerçek kaynak kullanımı. 10 rol için 10 ayrı ücretli ajan veya sürekli API çağrısı açma.

portfolio-snapshot.json: 26 Aralık 21:04 TSİ doğrulanmış başlangıç durumu; rol kapsamı ve 19 testle ilgili gerçek pilot inceleme tamamlandı. 3 Windows iş bloğu, 3 bağımlı sıra, 1 ileri karar; çalışan ajan iddiası yok. İstersen bu snapshot'ın kopyasını ayrı state dosyası olarak işle; yeni init snapshot'ı değiştirmez. Mevcut Notion/Activity kararları değişirse önce gerçek kaynakla tutarlılığı doğrula. Bu bir süreç motorudur, çalışan bir 3D ofis veya arka plan daemon değildir.
