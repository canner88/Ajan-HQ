# Ajan HQ — V16 Web Light
Tek bir ortak 3B ofiste ajanları, görevleri, kararları ve test kanıtlarını yöneten yerel çalışma alanı. Three.js, iskeletli insanlar, FPS ve üstten kamera, dokuz işlevsel alan, üç dörder kişilik çalışma adası ve ayrı yönetim masası, doğal dolaşım. OpenBot bağlantısı isteğe bağlıdır.

## Başlat
1. Güncel Node.js 22 veya üzerini kur: https://nodejs.org/
2. Bu deponun ZIP dosyasını indirip aç veya `git clone https://github.com/canner88/Ajan-HQ.git` kullan.
3. Windows'ta `Baslat-Ajan-HQ.cmd` dosyasını çift tıkla; macOS/Linux veya terminalde proje dizininde `node tools/start.mjs`.
4. Tarayıcıda **http://127.0.0.1:4796/shared-office/** aç.

Başlangıç için npm kurulumu, ücretli API ya da gerçek OpenBot hesabı gerekmez. Uygulama önceden derlenmiş UI ve lisanslı 3B modelleri içerir. İlk açılışta yalnız boş yerel kayıtlar ve örnek HQ görev şablonları hazırlanır; gerçek ajan veya tamamlanmış iş uydurulmaz. Mevcut kayıtlar üzerine yazılmaz.
- Karakter stüdyosu (10 rig / bağımsız hareket önizlemesi): http://127.0.0.1:4796/shared-office/character-lab.html
- Kararlar: http://127.0.0.1:4796/decisions/
- Hafif görünüm: http://127.0.0.1:4796/lite/
- Farklı port: `node tools/start.mjs --port 4797`

## Kendi OpenBot ajanlarını bağla
OpenBot kendi makinenizde kurulu olmalıdır. Windows varsayılan konumunda `Baslat-Ajan-HQ-Canli.cmd` veya `node tools/start.mjs --live`. Farklı konumda `node tools/start.mjs --openbot-db "/path/to/openbot.db"`. Ajan ve bağlantı bilgileri yalnız kendi cihazından okunur. Gerçek sohbet için OpenBot'un yerel otomasyon API'si ve yetkisi gerekir. Başka kullanıcıların hesabı, tokenı veya gerçek geçmişi paketlenmez. TinyASR ve ses dosyaları isteğe bağlıdır; [model manifesti](integrations/tinyasr-local/manifest.json). Yazılı kullanım için gerekli değildir.

**Güvenlik:** sunucu yalnız 127.0.0.1'e bağlanır. İnternete veya yerel ağa doğrudan açmayın. Bu depo herkese açık kaynak/kurulum içeriği oluşturmak için hazırlanmıştır, kendi yerel çalışma verileriniz açık değildir. Bulut için ayrı kimlik doğrulama, erişim denetimi ve sağlayıcı ayrımı yapılmadan canlı port yayımlanmaz.

## Geliştirme ve doğrulama
```sh
npm ci --prefix shared-src
npm run build --prefix shared-src
node tools/start.mjs
```
[V14 gerçekçi mobilyalar ve malzemeler](docs/office-realism-v14.md). [V13 3×4 oturma düzeni ve mobilya](docs/office-layout-v13.md). V12 biyomekanik yürüyüş: 24/24 odaklı test geçti. [V12 kaynakları ve doğrulama](docs/character-biomechanics-v12.md). V11 karakter ve animasyon turu: 21/21 odaklı test geçti. [Hareket doğrulaması](docs/character-motion-v11.md). Geçmiş V10 Windows koşusunda 195/195 test geçti. Temiz kaynak kurulumu temel olarak bağımsız çalışır. Gerçek sağlayıcı, RTX 4060 ön plan performansı ve mikrofon kabulü ayrı aşamalardır. Tam entegrasyon testleri mevcut yerel veri ve isteğe bağlı model dosyaları gerektirebilir. [Kalite kapıları](docs/hq-release-readiness.md), [test çıktısı](evidence/hq-final-quality-tests.txt).
## Lisans ve kaynaklar
Üçüncü taraf varlıkların lisansları korunur: [Rocketbox](docs/ROCKETBOX-NOTICES.md), [Avatar Studio](docs/AVATAR-STUDIO-LICENSE.txt), [NVIDIA SimReady](shared-assets/ATTRIBUTION.txt) ve [bağımlılık bildirimleri](docs/third-party/). TinyASR ikili/model dosyaları dağıtılmaz. Depo görünürlüğü, üçüncü taraf lisanslarının dışında yeni bir yeniden dağıtım lisansı verildiği anlamına gelmez.

## V16 operations
Read-only agent PC, explicit provider scope alerts, grouped attention queue and observed session lineage. [Local approval and event metadata guide](docs/agent-workspace.md). Humanoit remains separate: [helper setup](docs/humanoit-helper.md).
