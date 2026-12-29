# Yerel ses ve konuşma kişiliği adayları

## Gemma-4-31B-Persona-Voice-GGUF
Kaynak: https://huggingface.co/ego-ai/Gemma-4-31B-Persona-Voice-GGUF (model kartı, 29 Aralık 2026). Apache 2.0 ağırlık lisansı. 31B İngilizce kısa konuşma odaklı metin modeli; doğrudan TTS değildir. IQ4_XS 16.7 GB dosya, 16k bağlamda bildirilen GPU belleği 18.8 GiB; Q4_K_M 18.7 GB, bildirilen 20.6 GiB. RTX 4060 8 GB ile eşzamanlı 3B ofis için uygun değil. CPU/GPU offload teorik olarak mümkün olsa da gecikme ve RAM doğrulanmadı. Türkçe konuşma kalitesi test edilmedi.
- Durum: ağır sunucu için isteğe bağlı aday; indirilmedi, etkinleştirilmedi.
- Ajan HQ mevcut OpenBot görev/araç modelini korur. Konuşma katmanı farklı olabilir, ancak özgün görev yanıtı ve gerçek araç yetkisi değişmemelidir. Ses için bağımsız Türkçe TTS gereklidir.
- open-cascade kaynak mimarisi: https://github.com/egotv/open-cascade ; model kartına göre varsayılan Breeze sesi ticari kullanım için uygun değil. Sağlayıcı ses lisansı, gecikme ve Türkçe kalite ayrı doğrulama gerektirir. Ücretli API veya otomatik ağ gönderimi eklenmedi.
