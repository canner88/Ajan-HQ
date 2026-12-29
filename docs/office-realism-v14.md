# V14 — gerçek malzeme ve çalışma istasyonu ayrıntıları

3 × 4 çalışma adası, ayrı yönetim masası, OpenBot sayfalaması, öznitelik ve V12 biyomekanik animasyonlar değişmedi. Yalnız görsel mobilya/ortam katmanı geliştirildi.

## Gerçek CC0 kaynaklar
Poly Haven [CC0 1.0](https://polyhaven.com/license) varlıkları:
- [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01), Jenelle van Heerden.
- [Large Floor Tiles 02](https://polyhaven.com/a/large_floor_tiles_02), Rob Tuytel.
- [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone), colormass (çekim), Rico Cilliers (işleme).
- [Drawer Cabinet](https://polyhaven.com/a/drawer_cabinet), Ulan Cabanilla.

Kaynak URL, dosya boyutu ve doğrulanan MD5 değerleri [manifestte](v14-material-sources.json). Taranmış renk, normal ve pürüzlülük dokuları 512/1024 px WebP'ye küçültüldü; taş rengi nazikçe desatüre edildi ve platformdaki 0.6 m karoya eşlendi. Meşe kaplama yönü masa genişliğine uyarlanmıştır. Kaynak görsellerdeki lisanslar CC0 olarak korunur. Dolap modeli Blender 4.3.2 ile %22 üçgen oranına sadeleştirildi; 5.806 üçgen, 512 px kapalı dokular, 0.98 × 1.62 × 0.43 m çalışma alanına uyarlandı. Orijinal beş dolap alanında kullanılır. GPU bütçesi için düşük poligon, yerel ve tekrar kullanılabilir varlıklar.

## Özgün ayrıntılar
- Mat toz boyalı PC kasa yüzeyleri; havalandırma, girişler, LED ve vida ayrıntıları; mevcut NVIDIA monitor, klavye ve fare korunur. Ekran kenarındaki renkli test etiketi yerine gerçek koyu ekran yüzeyi.
- Kırtasiye, spiralli defter, mousepad, kalem, iş lambası, kupa; ergonomik gövdeye oturan mikro delikli mesh sandalye sırtı; mevcut kolçak ve temas kalibrasyonları korunur.
- Her adaya sarkıt LED çıta, daha nötr ışık, doğal büyük taş karolar, ayrı yakın plan kameraları. Yeni ışıklar görsel emissive geometrilerdir; fiziksel ışın izleme iddiası yoktur.

## Doğrulama
36/36 odaklı test: 13 fiziksel istasyon, 3 ada, 9 alan, gerçek rotalar, 10 rig üzerinde güvenli otur/kalk ve korunmuş hareket. Yeni aksesuarlar için 2.199.756, kolçaklar için 2.650.988 gerçek skinned vertex örneklemesinde derin çakışma sıfır. Dolap sınırları mevcut engellere uyar. Chromium/SwiftShader: 6 model, 12 malzeme haritası, 13 istasyon, yakın plan ve Adalar kamera kontrolü, sayfa JS hatası ve başarısız HTTP yanıtı 0. Canlı OpenBot ve RTX 4060 kabulü ayrıca bekliyor; Web Light görüntüsüdür, fotogerçekçi Unreal sahnesi değildir.
