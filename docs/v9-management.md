# V9 Yönetim Merkezi

Özgün, salt okunur yönetim modeli ve Three.js ofisin yeni çalışma yüzeyi. Dış işlem, ajan başlatma, otomatik onay, Git işlemi, ham ajan dosyası erişimi veya bütçe kısıtlaması yapmaz.

## Entegrasyon
```js
import {renderManagement} from './v9-management.js';
renderManagement(root,data,{onTask:openTask,onProject:openProject});
```
Stiller modülden yüklenir. `data` mevcut `/api/portfolio` şeması; sunucu veya kuyruk şeması değişikliğine ihtiyaç yok. İsteğe bağlı veri (diagnostics/telemetry/providerEvents) yoksa ölçüm ve uygunluk bilinmiyor.

## Özellik ve dürüstlük sınırları
- **Bağımlılık haritası**: Topolojik katman, önkoşul → görev, proje filtreleriyle diğer projelerden gelen önkoşulları da görünür tutar. Tamamlanmış görevler yalnız bağlam için tutulabilir. En uzun açık zincir görev adedidir, süre/CPM tahmini değildir. Kayıtlı uç veya döngü sorunu varsa zincir tahmini yapılmaz.
- **Kritik engeller**: P0 ve açık alt görev sayısı (benzersiz görevler), gerçek kuyrukta engel/karar/QA/çalışma ve doğrudan önkoşullar. Tamamlanmış görev üzerinden etki yayılmaz. Kök işin gerçek uygunluğu mevcut `next` listesinden; engelin kaldırılması önerilse dahi işlem yapmaz.
- **Rol uzmanlık matrisi**: Proje bazında gerçek atanmış, tamamlanmış, kanıt kayıt adedi; sayısal uzmanlık puanı üretilmez. Kuyruk kapasitesi ve uygun görevler ile gerçek sağlayıcı uygunluğu ayrıdır. Yalnız son 120 saniye içinde durum bildiren ve test olmayan açık yerel gözlemler "güncel kayıt"; sağlayıcı oturumuna bağlanma garantisi değildir. 'manual-test' gerçek rol uygunluğuna sayılmaz.
- **Token bütçesi**: Kullanıcı kaynak ve defter seçip pozitif tam sayı sınırını yerel taslak olarak kaydeder; tarayıcı localStorage'da yalnız sınır, kaynak ve defter bilgisi tutulur. Dış erişim, hesap API'si, otomatik durdurma ya da uygulanan kota yok. İki defter toplamı birbirine eklenmez. Kümülatif giriş + çıkış token'ı; cache token'ları yeniden eklenmez. Tüm kaynak koşu satırları mevcut ve her iki sayaçla eşleşirse sadece eldeki kayıtlar için tam kapsama denir; aksi halde bilinen değer alt sınır, sınır içinde olma doğrulanamaz. Ölçümler yoksa sıfır değil "ölçülmedi". Manual-test kaynağı ayrıdır.
- **Kanıta bağlı zaman çizelgesi**: Kayıtlı görev olayları / izinli sağlayıcı olayları, hata uyarısı ve tarih. Kanıt bağlantıları sadece mevcut görev kimliğiyle eşleşmiş yerel arşiv yolları. Görev düzeyinde kayıt; belirli bir olayın kanıtı olarak yorumlanmaz. Uyarının eski olması veya uyarı yokluğu sistemin hatasız olduğu anlamına gelmez.

`node --test tests/v9-management.test.mjs` — bağımsız model testleri ve gerçek portföy dosyasıyla bütünleşik doğrulama.
