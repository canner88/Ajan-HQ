# V13 — ortak çalışma adaları

- 3 adet 4 kişilik karşılıklı çalışma adası: 12 ortak koltuk, ayrı yönetim odasındaki mevcut boss masası korunarak toplam 13 fiziksel istasyon.
- Her çalışma masası 1.90 × 0.98 m, iki karşılıklı ikili sıra. Adalar arasında 1.12 m yatay geçiş; batı giriş tarafında ~1.60 m boşluk. Çalışma merkezleri tek tanımda: shared-src/office-layout.mjs. Yönetim masası 2.10 m.
- Ahşap tabla bevel/kenar bitişi, kumaş dokulu açık gri akustik paneller, ortak kablo kanalı ve ada numarası, PC kasası/çekmece detayları, siyah kollu sandalye ve oturak kabuğu. Mevcut lisanslı monitor, klavye ve fare objeleri korunur. Ek mobilya detayları orijinal düşük poligon geometrileridir.
- Gerçek OpenBot profilleri 12'li sayfalanır; boss kendi masasında kalır; bağlantı yoksa boş istasyonlar görünür, uydurma ajan oluşturulmaz.
- Dolaşım, sandalye hareketi, yerden yükseklik uyumu ve V12 rig animasyonu korunur. 10 mevcut model 12 ortak koltuğa atanabilir; yeni insan meshleri eklenmedi.
- Kaynak düzeyi test: bütün adalardan batı çıkışına güvenli rota, 9 bölüm erişimi, 13 fiziksel istasyon ve gerçek 12'li ajan sayfalaması. 10 gerçek rig üzerinde kolçak ve otur/kalk: 2.650.988 vertex kontrolü, sıfır derin penetrasyon.
- Üst kontrol çubuğundaki **Adalar** kamerası üç grubu tek kadrajda gösterir. Ahşap rengi daha nötr ve doğal meşeye yaklaştırıldı; dokular yerel ve prosedürel kaynaklardan üretilir.
- 34 farklı odaklı test başarılı (rota, yerleşim, sayfalama, arayüz, mobilya, gerçek rig ve V12 hareket koruması). Derlenmiş ofis Chromium/SwiftShader tarayıcısında 3 ada, 12 ortak + 1 yönetim istasyonu ve Adalar kamerasıyla açıldı, sayfa JS hatası 0. Canlı OpenBot veya RTX 4060 testi henüz yapılmadı.
