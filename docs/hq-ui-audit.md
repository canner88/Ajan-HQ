# Ajan HQ — Kurumsal arayüz incelemesi / 29.12.2026

## Acımasız inceleme
- Önceki sürüm işlemleri olan bir demo: 3B içine kamera, kalite, sıfırlama ve duraklatma yığılmıştı; sağ panel aynı anda alan, görev, hareket ve ajan kartlarını gösteriyordu. Dar görünümde sahne aşağı kayıyor, menüler çalışma alanını boğuyordu.
- Başlık/marka karışık, eski stüdyo ve ilgisiz proje kartları ana navigasyona sızıyor, benzer görev/karar görünümü ayrı stil kullanıyordu. Durum, hedef FPS ve gerçek ölçüm ayrımı zayıf; aktif seçili menü/sekme işareti tutarlı değildi.
- Önceki estetik yaklaşık 4/10: koyu ton iyi ama yoğunluk, hiyerarşi, konum ve görev bağlamı zayıf. Bu değerlendirme tasarım görüşüdür, kullanıcı puanı değildir.

## Birleşik bilgi mimarisi
- Üst çubuk: marka, gerçek bağlantı, tek Ayarlar.
- Sol gezinme: Çalışma alanı (3B Ofis, Ajanlar, Görevler, Canlı hareketler), Yönetim (Karar merkezi, 2B görev panosu). Masaüstünde daraltılabilir, dar ekranda çağrılan menü.
- Orta çalışma alanı: yalnız sahne, bağlamsal kamera araç çubuğu ve alt durum satırı. Ayarlar sahne üzerine yığılmaz. İlk dar ekranda panel kapalı.
- Sağ bilgi paneli: tek seferde yalnız seçilen kategori; görevler 11 HQ kaydı, bağımlılıklar, gerçek ajan, kanıt, onaylı olmayan taslak ve bağlantı durumu. Ajan dizini arama/filtre/sayfa. Hareketler oturum gözlemi.
- Ayarlar: Görüntü ve performans (grafik profili, gerçek FPS/GPU, sahne duraklatma), Gezinme (kamera sıfırlama, kısayol), Bağlantı ve kaynaklar. Eski stüdyo sadece arşiv. Görev devirleri kullanıcı gönderimi gerektirir.
- Karar merkezi ve 2B panoda aynı marka, renk, sol kategori ve Ayarlar bağlantısı; diğer ürünler UI'dan filtrelenir, kayıtlar silinmez. Token sayısı yalnız HQ karar kartlarındaki son ölçümler olarak etiketlenir, yaşam boyu maliyet iddiası yok.
- Fluent/Material/Atlassian referansları: https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview ; https://learn.microsoft.com/en-us/windows/apps/design/app-settings/guidelines-for-app-settings ; https://fluent2.microsoft.design/components/web/react/core/toolbar/usage/ ; https://atlassian.design/components/navigation-system/migration-guide ; https://m3.material.io/foundations/desktop/components . Kaynaklar bilgi mimarisi ilkeleri; birebir arayüz kopyası yok.

## Kabul
1440×900, 650×686 ve 390×844 boyutlarında yatay taşma yok hedefi; dar ekranda bir pane, masaüstünde üç sütun; kamera, panel, ayar, arama, Boss/ajan taslağı, QA, 2B bağımlılıklar; yeni model çağrısı yok. Gerçek ekran görsel/UX kullanıcı kabulü ayrıca.
