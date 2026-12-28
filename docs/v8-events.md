# Elif Studio v8 — izinli olay adaptörü

## Gerçek bağlantı ile örnek veri arasındaki sınır

Bu modül Agent Floor ve OpenBot Agent Office'in olay bazlı izleme fikrinden esinlenen, özgün Node.js kodudur. Tamamen yerel ve salt gözlem amaçlıdır:

- Codex CLI, Claude Code, OpenBot veya Cursor tarafından **açıkça yetkilendirilerek dışa verilen** olayları, kullanıcının belirlediği gerçek görev kimliğine bağlar.
- Sağlayıcı adı, kullanıcı tarafından belirlenmiş yerel kayıt kaynağıdır; bu işlem sağlayıcının kimliğini, aktif aboneliğini veya çalışan süreç varlığını kendi başına doğrulamaz.
- Hiçbir hook kurmaz, başlatmaz, değiştirmez; süreç veya ajan çalıştırmaz. Özel oturum/veritabanı dosyaları, API anahtarları, ham transcript, komut ve çıktılar okunmaz. Herhangi bir ağ isteği yapmaz.
- Paketle örnek/uydurma olay gönderilmemiştir. Başlangıçta olay dosyası yoksa durum **bağlı değil**, token ve maliyet **bilinmiyor**. Eski ölçümler korunur, ancak iki dakika içinde yeni durum olayı yoksa ajan canlı gösterilmez.
- `manual-test` yalnız test/öğrenme içindir. Test kayıtları gerçek `v8-events.json` içinde saklanmaz.

## Kullanım (Windows / PowerShell)

Paket klasöründe çalıştır. Önce gerçek görev kimliklerini incele (yeni görev oluşturmaz):

```powershell
(Get-Content -Raw .\portfolio-state.json | ConvertFrom-Json).tasks | Select-Object id,title
node src/v8-events-cli.mjs portfolio-state.json v8-events.json brief
```

İzinli olaya ait dosyayı kullanıcı oluşturduğunda (ve yalnız olay şemasına uygun, sır içermeyen bilgi dışa verildiğinde) **açık import**:

```powershell
Get-Content -Raw .\authorized-event.json | node src/v8-events-cli.mjs portfolio-state.json v8-events.json import
```

`authorized-event.json` dosyası tek olay nesnesi veya en çok 200 nesnelik bir dizidir. Ham sağlayıcı günlüğü değildir. Olayı üretirken kimlikleri **takma, projeye özgü ve gizli olmayan** ID olarak seç; gerçek görev kimliği ile eşleştirme zorunludur. Örnek biçim aşağıdadır (bu yalnız şema örneğidir, gerçek ölçüm değildir):

```json
{
  "source": "manual-test",
  "eventId": "example-event-01",
  "runId": "example-run-01",
  "taskId": "office-source-review",
  "kind": "start",
  "observedAt": "2026-12-28T00:00:00.000Z"
}
```

İstersen deneme dosyasını ayrı klasörde tut (`New-Item -ItemType Directory .\event-sandbox`), yukarıdaki örneği **gerçek dosyaya değil** `event-sandbox/v8-events.json` dosyasına import et. Kaynak sağlayıcıdan izinli gerçek olay gelirse `source` olarak `codex-cli`, `claude-code`, `openbot` ya da `cursor` seç. `providerEvent` sözleşmesindeki bilinen yerel olay adları (`SessionStart`, `PreToolUse`, `agent-turn-complete` vb.) `kind` yerine verilebilir; yalnız sistemden gerçekten gözlenen olay adı kullanılmalıdır. Örneğin `agent-turn-complete` doğrulanmış turn bitişi, görev/QA onayı olarak yorumlanmaz.

## Şema ve durum

| Alan | Değer |
| --- | --- |
| source | codex-cli, claude-code, openbot, cursor, manual-test, other-approved |
| eventId | her koşu içinde benzersiz, 2–80 karakter, harf/rakam/alt çizgi/tire |
| runId | her bağımsız koşu için sabit ve benzersiz yerel takma kimlik |
| taskId | mevcut Elif Ops görev kimliği |
| observedAt | gerçekten gözlenen UTC ISO zaman damgası; gelecek +60 saniye ile sınırlı |
| sequence | aynı zaman damgasındaki sıralama, isteğe bağlı 0–1 milyar |
| kind | join, think, start, tool, wait, finish, failure, leave, idle, usage, message, test-start, test-pass, test-fail |
| category | tool; read, edit, test, shell, search, agent, api, other; test-start/test-pass/test-fail otomatik test kategorisi |
| errorCode | yalnız failure/test-fail; repeat, timeout, resource, auth, provider, failed, unknown |
| severity | yalnız failure/test-fail; minor, moderate, major, critical |
| targetRunId / targetSource | yalnız message; bilinen, farklı, izinli hedef koşu |
| usage | isteğe bağlı; aşağıdaki kümülatif ölçüm nesnesi |

`usage` alanında ancak sağlayıcının **gerçek kümülatif** ölçümü varsa sayaç ekle: `basis: "provider-cumulative"`, `inputTokens`, `outputTokens`, `cachedInputTokens`. Eksik değerler `null` (bilinmiyor); sıfır yalnız gerçekten ölçüldüyse sıfırdır. Maliyetin yanı sıra `currency` (ör. USD) ve `costBasis: "provider-reported"` zorunlu; `reportedCostMicros` bir para biriminin milyonda biri olarak tamsayıdır. Farklı para birimlerini birleştirmez. İkinci gözlem aynı koşunun toplamını taşır (delta değil), bu nedenle aynı koşudaki önceki toplam ikinci kez sayılmaz. Sayaç gerilerse veri reddedilir; sağlayıcının yeni koşusuna yeni koşu kimliği verilir.

## Dayanıklılık ve gizlilik

- Kimlik, sağlayıcı, görev, tür, zaman, sayaç sınırları ve koşu-görev eşleştirmesi doğrulanır. Tanınmayan özellikler saklanmaz.
- Aynı olayın birebir tekrarı atlanır; aynı kimlik altında farklı içerik reddedilir. Tüm toplu aktarma önce doğrulanır, sonra tek bir atomik dosya değişimi gerçekleştirilir. Başka bir import kilitliyse beklenir/yeniden denenir; dosya elle zorla değiştirilmez.
- Sadece açıkça belirtilmiş `v8-events.json` adı yazılabilir; dosya boyutu ve kayıt sayısı sınırları vardır (2 MB, 2000 olay). Arşivleme veya silme otomatik değildir.
- Durum dosyası ve olay dosyası ayrıdır. `finish` bir gözlemin bitişidir, Elif Ops görevini tamamlamaz, QA'ya onay vermez. Test başlangıcı/sonucu ayrı test olaylarıdır; bunlar doğrulanmış test sonuçlarıyla beslenmeli, tüm koşuyu bitirmiş saymaz. Olası eski/çevrimdışı durumlar yeni olay bulunmadıkça canlı sayılmaz.
- Ham sağlayıcı transcript'i, dosya yolu, api anahtarı, tool input/output ve prompt alanlarına ihtiyaç yoktur; normalize edilen nesnede tutulmaz.
- Ölçümlerin v7 `observations.json` ile aynı koşu için tekrar eklenmesi durumunda bunları ayrı göster veya source+runId ile deduplicate et. İşlem hacmi ve maliyet hesaplamasını iki ayrı kayıt toplamını körlemesine toplayarak yapma.

## Kaynak yaklaşımı

- [Agent Floor (MIT)](https://github.com/canner88/agent-floor/blob/main/LICENSE), [olay sözleşmesi](https://github.com/canner88/agent-floor/blob/main/docs/protocol.md), [Codex adaptörü](https://github.com/canner88/agent-floor/blob/main/adapters/codex.mjs): olay protokolü ve sağlayıcı ayrımı.
- [OpenBot Agent Office (MIT)](https://github.com/canner88/openbot-agent-office/blob/main/LICENSE), [bridge](https://github.com/canner88/openbot-agent-office/blob/main/plugin/office/openbot-bridge.mjs): gerçek durum, görev ve onay gözlemi. Bu sürüm kaynak veritabanı köprüsünü kurmaz veya kullanmaz; izinli dışa verilen durumla sınırlıdır.

Özgün adaptör, bu depolardan doğrudan çalıştırılabilir kod, özel veritabanı erişimi, model/varlık veya gizli veri kopyalamaz. Sağlayıcı hook entegrasyonu ve Windows üzerinde gerçek olay üretimi ayrı kullanıcı kabul testi gerektirir.
