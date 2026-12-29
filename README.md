# Ajan HQ — Web Light

Tek bir ortak 3B ofiste ajanları, görevleri, kararları ve test kanıtlarını yönetmek için yerel çalışma alanı. Three.js, iskeletli karakterler, FPS/üstten kamera, 3×4 çalışma adası, toplantı ve yaşam alanları, ajan yönetimi, mesajlar ve bildirimler. OpenBot bağlantısı isteğe bağlıdır; görsel hareket, gerçek sağlayıcı işi anlamına gelmez.

## Başlatma

1. Node.js 22 veya üzerini kurun: https://nodejs.org/
2. Bu depoyu ZIP olarak indirin veya git clone https://github.com/canner88/Ajan-HQ.git ile alın.
3. Windows'ta Baslat-Ajan-HQ.cmd dosyasını çalıştırın; diğer sistemlerde proje dizininden:

~~~sh
node tools/start.mjs
~~~

Tarayıcı: http://127.0.0.1:4796/shared-office/

İlk kullanım için npm kurulumu, ücretli API veya OpenBot hesabı gerekmez. Önceden derlenmiş UI ve izinli modeller dahildir. İlk çalıştırmada boş yerel kayıtlar ve örnek görev şablonları oluşturulur; gerçek ajan veya tamamlanmış iş uydurulmaz.

- Karakter laboratuvarı: http://127.0.0.1:4796/shared-office/character-lab.html
- Kararlar: http://127.0.0.1:4796/decisions/
- Hafif görünüm: http://127.0.0.1:4796/lite/
- Özel port: node tools/start.mjs --port 4798

## OpenBot bağlantısı

OpenBot kendi cihazınızda kurulu olmalıdır. Windows için Baslat-Ajan-HQ-Canli.cmd, terminal için node tools/start.mjs --live. Özel veritabanı konumu: node tools/start.mjs --openbot-db "/path/to/openbot.db". Gerçek sohbet ve iş yürütme için kendi yerel OpenBot izniniz gerekir. TinyASR ve ses dosyaları isteğe bağlıdır; [model manifesti](integrations/tinyasr-local/manifest.json).

Sunucu yalnızca 127.0.0.1'e bağlanır. Doğrudan internet veya yerel ağa açmayın; uzaktan yayın ayrı kimlik doğrulama ve erişim kontrolü gerektirir. Kişisel görevler, ajan veritabanı, konuşma ve anahtarlar bu depoya koyulmaz.

## Geliştirme ve doğrulama

~~~sh
npm ci --prefix shared-src
npm run build --prefix shared-src
node --test tests/public-portable-smoke.test.mjs
~~~

[Doğrulama sonuçları ve bilinen temiz kurulum sınırları](docs/public-release-validation.md). [Hareket doğrulaması](docs/character-motion-v11.md), [yerleşim](docs/office-layout-v13.md), [mobilya/malzeme](docs/office-realism-v14.md), [yerel onay ve olay metadatası](docs/agent-workspace.md). Humanoit ayrı yardımcı uygulamadır: [kurulum](docs/humanoit-helper.md). Unreal PC sürümü ayrı native istemci olarak geliştirilir.

## Lisans

[Rocketbox](docs/ROCKETBOX-NOTICES.md), [Avatar Studio](docs/AVATAR-STUDIO-LICENSE.txt), [NVIDIA SimReady](shared-assets/ATTRIBUTION.txt), [üçüncü taraf bildirimleri](docs/third-party/). TinyASR ikili/model dosyaları ve dağıtım izni olmayan hareketler dahil değildir.

## Unreal PC - native sürüm

[Unreal 5.9 kaynakları ve Windows kurulum adımları](unreal/README.md). Web Light yerinde kalır; native istemci aynı yerel veriyi salt okunur kullanır. 10 farklı insan geometrisiyle 20 ajan rolü (9 gezen, 11 oturan) ve görsel Elif; özgün oturma/yürüme hareketleri ve yeni yüzey malzemeleri gerçek Windows paketinde doğrulandı. RTX 4060: 1080p, 430 örnek, 60 FPS sınırlı medyan. [Doğrulama ve sınırlar](unreal/Docs/PUBLIC-VALIDATION.md). 20 benzersiz yüz, canlı ses/mimik ve VR ayrı aşamalardır.