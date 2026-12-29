# V12 — biyomekanik yürüyüş

## Kaynak ve lisans
Human in Motion (https://human-in-motion.ai/) davranış referansıdır. [Kullanım şartları](https://human-in-motion.ai/terms) özel kod, gövde, kıyafet ve hareket verisinin yeniden kullanımına izin vermiyor. Bu projeye o siteden kod, mesh, animasyon, müzik veya başka dosya kopyalanmadı.

Hareketin ölçüm temeli: Fukuchi CA, Fukuchi RK, Duarte M (2018), *A public dataset of overground and treadmill walking kinematics and kinetics in healthy individuals*, PeerJ 6:e4640, https://doi.org/10.7717/peerj.4640 ; kaynak veri https://doi.org/10.6084/m9.figshare.5722711 . CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
PhysioGaitNorm / Matsui Lab, Nagoya University, adult_reference 2.0.0, [sabit kaynak revizyonu](https://github.com/x-biosignal/physiogaitnorm/tree/d0515106eb093134aa9afce99a087d0b4b6af86a/inst/extdata), adult_reference_bands_101.csv, CC BY 4.0. 24 sağlıklı yetişkinin (21–37 yaş) konforlu yerde yürüyüşüne ait 101 noktalı sağ taraf ortalamalarından 51 örnek, yuvarlama ve döngü uçları birleştirilerek türetildi. Ham bireysel kayıtlar kullanılmadı. Kaynak verinin SHA-256 değeri JSON içinde. Yeniden üretmek için `python tools/extract-gait-reference.py <adult_reference_bands_101.csv> shared-src/gait-reference.json`. Gait reference JSON CC BY 4.0 altında paylaşılır. Bu veri doğrudan antropometrik/klinik doğrulama değildir.

Demoda kullanılan [Écorché](https://github.com/Charleeh/ecorche), CC BY-SA 4.0 anatomik referans; pozlu/rigli yüzey insan modeli değildir. Ağır kemik/kas meshleri web ofise yüklenmedi. Fiziki kas/tendon simülasyonu ve yüksek kaliteli yeni insan gövdeleri gelecekte ayrı aşama; mevcut V12 kinematik ve temas uyarlamasıdır.

## Çalışan entegrasyon
- Taban yürüyüşünde %60 destek / %40 salınım, 0.62 m tam döngü ofis alanı için seçilmiş parametrelerdir (ölçüm kaynağında bu ofis karakterlerine ait adım uzunluğu ölçülmemiştir).
- Destekte ayak bileği hedefi hareket mesafesiyle eşleşir; salınım yüksekliği ve destek yüksekliği ölçülmüş diz eğrisi ile biçimlenir; ayak açısı ölçülmüş dorsifleksiyon ve ayak yönü farkları ile sınırlandırılır.
- Pelvis referansına göre küçük gövde/ağırlık aktarımı ve omurga karşı rotasyonu; mevcut lisanslı üst vücut animasyonları korunur. Her rig kendi segment uzunluğu ve ayakkabı geometrisiyle kalibre edilir.
- Gerçek navigasyon mesafesi ile aynı döngü sabiti kullanılır. Oturma, kalkma, durma, güvenli yol bulma, yüz ve el animasyonu korunur. 60 örnek/model, çevrim içi yalnız poz interpolasyonu. 
- Karakter stüdyosu: yan/ön kamera, durdurulabilir döngü ve destek/salınım gösterimi. Gösterilen destek ayak hedefinin fazıdır, kuvvet sensörü ölçümü değildir.

## Otomatik doğrulama
24/24 odaklı test: 10 gerçek GLB üzerinde vücut segment uzunluğu, zemine temas aralığı, destek ayak bileği kayması, mobilya ve navigasyon zarfı, otur/kalk ve yüz/ellerin teması; örneklenen derin çakışma sıfır. Maksimum yürüyüş zarfı 0.4382 m, mevcut 0.44 m sınır içinde. 902464 ayrı animasyonlu yüz/el/çalışma yüzeyi vertex kontrolü. Üretim Vite derlemesi başarılı.

Gerçek derlenmiş karakter stüdyosu Chromium headless/SwiftShader ile çalıştırıldı; Daniel ve Emma modelleri yüklendi, yan ve ön kamera, yürüyüş fazı kaydırıcısı, duraklatma ve model değiştirme denendi. Sayfa JS hatası: 0. Bu görsel kontrol, RTX 4060 performans testi ya da kullanıcı kabulü yerine geçmez.
