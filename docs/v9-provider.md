# Elif Studio v9 — Codex CLI canlı olay köprüsü

Bu köprü, resmi Codex CLI'nin JSONL çıktısını **stdin üzerinden**, açıkça operatörün seçtiği bir iş sırasında kabul eder. Olaylar yerel `v8-events.json` dosyasına işlem sırasında kaydedilir; ofis mevcut API üzerinden değişiklikleri görür. Sağlayıcı çalıştırma, hook kurma veya ayar değiştirme bu köprünün yetkisinde değildir.

## Gerçek bağlantıyı kullanma

Windows bilgisayarında Node.js ve Codex CLI zaten kullanılabilir olmalıdır. Codex girişini, aboneliğini veya çalıştırma yetkisini köprü kontrol etmez; anahtar istemez veya okumaz.

1. Elif Office'i her zamanki gibi aç. Gerçek görev kimliğini mevcut görev panosundan seç; sanal test olayları gerçek görevde kullanılmamalıdır.
2. Codex'i çalıştırmak istediğin güvenilir Git proje klasörünü PowerShell'de aç. Aşağıdaki örnekte `$office` değerini **kendi çıkardığın v9 klasörünün gerçek konumuyla** değiştir.
3. Sadece açıkça çalıştırmak istediğin taze, tek turlu, salt okunur bir Codex görevini başlat. Bu komut çalışan Codex aboneliğine/kotasına bağlı kullanım oluşturabilir; otomatik olarak çalıştırılmaz. İşlem başladıktan ve veri geldikten sonra ofis güncellenir.

```powershell
$office = 'C:\KendiKlasorun\Elif-Ops-Office-v9'
(Get-Content -Raw "$office\portfolio-state.json" | ConvertFrom-Json).tasks |
  Select-Object id,title

# Kendi onaylı görevini ve listeden gerçek görev kimliğini yaz.
$task = 'office-source-review'
$prompt = 'Bu deponun yapısını salt okunur olarak incele; dosya değiştirme.'
codex exec --json --sandbox read-only --ephemeral $prompt |
  node "$office\src\v9-provider-cli.mjs" "$office\portfolio-state.json" "$office\v8-events.json" $task --accept-codex-json
```

Aynı komutu Git proje klasörü içinde Bash'te çalıştırmak için:

```bash
office=/absolute/path/to/Elif-Ops-Office-v9
task=office-source-review
codex exec --json --sandbox read-only --ephemeral "Onayladığın gerçek salt okunur görev" |
  node "$office/src/v9-provider-cli.mjs" "$office/portfolio-state.json" "$office/v8-events.json" "$task" --accept-codex-json
```

- `--ephemeral`, CLI'nin kendi oturum kaydını diske yazmamasına yardımcı olan resmi seçenektir. Köprünün kendisi hiçbir oturum dosyasına erişmez veya taramaz.
- Yalnız yeni bir Codex thread'inde tek tur kullan. `resume`, başka bir akışın ortasından gelen kayıtlar, karma çoklu thread akışları veya başkasının geçmiş kayıtları desteklenmez. Kullanıcı kendi görevini ayrı olarak çağırır; köprü izinli süreçten gelmeyen veriyi doğrulayamaz.
- Her yeni thread için anonim yerel koşu ID'si türetilir; ham sağlayıcı thread ID'si dosyaya yazılmaz. Her koşu tek bir portföy görevine bağlıdır.
- Ham JSONL girdisini `Tee-Object`, `tee` veya dosya yönlendirmesiyle kaydetmen gerekmez: transcript, komut ve hassas çıktı içerebilir. Köprüde yalnız izinli özet alanları tutulur. Stderr'deki doğrudan Codex çıktısının gizliliği yine kullanıcının kendi terminal ortamına bağlıdır.
- Kayıt bitince mevcut v8 gözlem özeti açılabilir: `node src/v8-events-cli.mjs portfolio-state.json v8-events.json brief`.
- Yazılım `codex` çalıştırmasa da yukarıdaki boru hattının sol tarafını **sen** çalıştırırsan gerçek bir model görevi başlar. Token kotası/ücret oluşabilir. Sadece onaylı görev, mevcut erişim ve en dar izinle çalıştır; ağ erişimini veya sandbox'ı genişletme, otomatik güven tanımlama, izin atlama ya da kullanıcı yapılandırmasını değiştirme.

## Tam veri, sahte veri ve kesintiler

| Gerçek JSONL olayı | Ofis özeti |
| --- | --- |
| thread.started | Takma kimlikle yeni yerel koşu |
| turn.started | Tur çalışıyor |
| item.started, izinli tür | Araç sınıfı (okunan komut değil), etkinlik |
| item.completed, izinli tür | Araç tamamlandı; bir hata varsa yalnız kaba hata seviyesi |
| turn.completed | Tur tamamlandı; yalnız CLI'nin bildirdiği input/output/cache sayaçları |
| turn.failed | Tur başarısız; içeriksiz hata |
| error | Sağlayıcı uyarısı/hata gözlemi; tek başına görevi tamamlamaz |

MCP araç argümanları, tool sonuçları, reasoning metni, kullanıcı/ajan cevapları, shell komutları ve dosya yolları depolanmaz. Bilinmeyen tipler atlanır; kaba shell olayından test geçti/kaldı sonucu çıkarılmaz. Ayrı test kanıtı gerekir. Para maliyeti hesaplanmaz. Yarım kalan akış **tamamlandı** olarak kaydedilmez. 2 dakika durum olayı gelmediyse eski kayıt olarak gösterilir; sessiz bir sağlayıcıyı aktif göstermez.

JSONL protokolü doğrudan sağlayıcı tarafından yayınlanan içerik şeklidir, fakat stdin'den gelen verinin gerçek Codex sürecinden geldiği kriptografik olarak doğrulanmaz. Bu nedenle ofis gözlemi `local-records` durumunu kullanır. Modeli/sağlayıcıyı kurmuş veya çalıştırmış sayılmaz.

Yeni tur, görev, QA, onay veya branch durumunu otomatik değiştirmez; kayıt yalnız gözlem amaçlıdır. Kayıtlar yalnız mevcut yerel gözlem dosyasına gider, ayrı ajanlar için yeni komut oluşturmaz.

## Güvenli tarihsel oynatma (isteğe bağlı)

Kullanıcı kendisinin **zaten açıkça edinmiş ve bu amaçla paylaşmaya izin verdiği** taze tek turlu JSONL kaydını dışarıdan verirse, gerçek tarihini `--recorded-at YYYY-MM-DDTHH:mm:ss.sssZ` ile bildir. Tarih en az iki dakika eski olmalıdır; olaylar canlı sayılmaz. Bu özellik özel oturum dosyası okumaz, giriş yalnız stdin'dir. Tüm akış birebir yeniden verilirse, zaman damgaları korunur, yeni kayıt/çifte token oluşmaz. Aynı koşuda çelişen veya yeni olay kabul edilmez; kısmi akış üzerine resume yapılamaz. Kısmi kayıttan sonra yeni bir taze koşu açılabilir.

## Kanıt ve sınırlamalar

`node --test tests/v9-provider.test.mjs` ile ağsız, resmi protokole uygun sentetik fixture testleri. Testler sırasında yalnız geçici dizinler kullanılır: doğrudan CLI, kapanmamış stdin'de gerçek atomik dosya güncellemesi, gizli alanların atılması, yinelenen ve çelişen olaylar, yanlış görev, izin bayrağı, tarihsel eski olay, eksik tur ve sembolik bağ/doğrulama testleri. Gerçek model görevi başlatılmamıştır, Windows gerçek Codex/RTX kabulü yapılmamıştır. Mevcut kullanıcıya ait oturum veya abonelik verisine erişilmemiştir.

## Birincil kaynaklar (28 Aralık 2026 araştırması)

- [OpenAI Codex — Non-interactive mode](https://developers.openai.com/codex/noninteractive): JSONL, stdout, sandbox sınırı, ephemeral, fresh ve resume kullanımı.
- [OpenAI Codex — exec_events.rs](https://github.com/openai/codex/blob/main/codex-rs/exec/src/exec_events.rs): lifecycle, tool tipleri, kullanım sayaçları ve hata şeması.
- [OpenAI Codex — TypeScript event sözleşmesi](https://github.com/openai/codex/blob/main/sdk/typescript/src/events.ts): tip ve event adlarının karşılaştırılması.

Bu köprü açık protokolü takip eden özgün koddur; upstream dosya veya kod kopyalanmamıştır.
