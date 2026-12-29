# Yerel ajan kimlikleri

Her görünür OpenBot ajanı için Ajan HQ yerel profil kayıtları mevcut gerçek kimlik/rol/avatar/sağlayıcı ses kodunu korur. Kişilik ve renk alanları yalnız sunum metadatasıdır; OpenBot talimatlarını veya gerçek çalışma durumunu değiştirmez.

- GET /api/openbot-presence: her ajan için profile.persona, profile.identity (style, description, greeting, color, memoryPolicy, voiceStatus, voiceEngine) ve mevcut pitch/rate. Aktiflik yalnız yerel OpenBot kaydına dayanır.
- GET /agent-voices/<24-hex-id>.wav: yerel ve doğrulanmış tanıtım dosyası. "local-intro" durumunda dosya RIFF/WAVE olarak doğrulanmıştır. Bilgisayarda tek Türkçe Microsoft Tolga motoru mevcut olduğunda ton/hız farklılaşır; bu, ayrı ses klonları değildir.
- Seçili ajan > Kimlik, ses ve hafıza. Not defteri tarayıcı localStorage'da, yalnız açık kaydetme ile, her kimliğe özel ve 4000 karakter sınırında kalır. OpenBot veya Elif Pet'e gönderilmez, senkron değildir, otomatik model hafızası değildir.
- İsteğe bağlı yerel bakım: node tools/init-agent-identities.mjs; var olan kimlik alanlarını korur. tools/generate-agent-intros.ps1 yerel WinRT ses motorundaki Türkçe Tolga ile yalnız mevcut olmayan tanıtım dosyalarını üretir. node tools/init-agent-identities.mjs --verify-voice gerçek WAV varlığını doğrular.

Ücretli API, otomatik görev, model çağrısı, uzaktaki ses veya model indirme yoktur.
