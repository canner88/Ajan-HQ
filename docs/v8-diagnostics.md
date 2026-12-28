# V8 güvenli tanılama / kalite merkezi

Bu modül özgün uygulamadır; fikir kaynağı MIT lisanslı [canner88/my-office](https://github.com/canner88/my-office) (`server/loops.mjs`, `server/otel.mjs`, `server/overlap.mjs`, `server/testrun.mjs`, `src/shared/timeline.js`).

## Sunucu sözleşmesi

```js
import {buildDiagnostics,loadArchivedTestReports} from './v8-diagnostics.mjs';
const archivedTests=await loadArchivedTestReports(root,proofRegistry());
const diagnostics=buildDiagnostics({state,observations,events,archivedTests});
```

- `state` v7'nin doğrulanmış gerçek ham kuyruk nesnesi (görev kaynak kapsamları ve audit olay kodları); istemciye ham audit detail gönderilmez.
- `observations`: v7 `validateObservationFile` çıktısı.
- `events`: ayrı v8 `validateProviderEventFile` çıktısı, yalnız açık olay kayıtları. İki veri kaynağının token/maliyet toplamı ayrı görünür; aynı koşu iki kez sayılıp tek bir toplam üretilmez.
- `archivedTests`: yalnız sabit arşiv dosya listesi ve proofRegistry'de kayıtlı gerçek test özetleri. Bir test raporunun sonucu bilinmiyorsa sayısal değer uydurulmaz. V8 son test kaydını görüntülemek için mevcut allowlist'e `/studio-proof/evidence/v8-unit.txt` v8 sürümüyle eklemek yeterli.
- API'ye yalnız hesaplanmış `diagnostics` nesnesi eklenir; hiçbir işlem tetiklemez. UI `renderDiagnostics(root,data,{onTask:id=>...})` çağırır. `data.diagnostics` bekler.

## Gerçek veri kuralları

- Son kümülatif ölçüm, kaynak+koşu kimliği başına bir kere sayılır. Cache oranı sadece giriş ve cache ölçümü birlikte olan koşulardan. Eksik ölçüm sıfır değildir; sağlayıcının bildirmediği ücret gösterilmez. Kullanım olayının gelmesi tek başına eski çalışma durumunu güncellemez.
- En az üç ardışık ayrı hata koşusu; veya 30 dakika içindeki aynı hata kodundan üç açık sağlayıcı hata bildirimi; veya son QA kabulünden sonra en az iki QA reddi. Bunlar uyarı, otomatik durdurma veya engelleme değildir.
- Çakışmalar yalnız doğrulanmış görev kaynak kimlikleri, kuyrukta running/review kilitleri ve ayrı v8 sağlayıcı gözlemi ile eşlenen güncel çalışma kapsamları üzerinden. Ham dosya yolu, dosya taraması, süreç müdahalesi yok.
- Test arşivinin geçmiş sürüme ait olduğu açıkça yazılır. Sağlayıcı test bildirimi yalnız açık kategoride sonuç olayı olduğunda görünür; test sayısı bildirilmemişse bilinmiyor. Test kategorisi yoksa görev bitişi test başarısı değildir.
- Zaman çizelgesi yalnız tarih, görev kimliği, sabit olay türü ve kaynak. Prompt, cevap, terminal, parola, dosya yolu yok.

`node --test tests/v8-diagnostics.test.mjs` ile bağımsız test.
