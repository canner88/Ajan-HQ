# Ajan HQ — V11 character animation quality pass
- Quaternius Universal Animation Library Standard, CC0 1.0: https://quaternius.com/packs/universalanimationlibrary.html and https://quaternius.itch.io/universal-animation-library.
- Source file UAL1_Standard.glb SHA-256 69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997 (CC0 redistribution mirror https://github.com/WaviestSun/atelier-packs, release characters-1). Only Walk_Loop, Walk_Formal_Loop, Sitting_Idle_Loop and Idle_Loop are sampled; source mesh/raw animation pack and unrelated clips are not distributed. These are animator-authored curves, not claimed motion capture.
- Extraction: `node tools/extract-office-motion.mjs /path/UAL1_Standard.glb`; the result is a small normalized upper-body curve table. Retargeting bounds arm swing and blends it with the calibrated production rig. Foot contact, chair positions and navigation remain governed by Ajan HQ's geometric constraints rather than imported root motion.
- The character lab is an isolated visual preview; it does not open OpenBot or represent actual agent work. It offers all ten existing rigs, six motion modes, close-up camera, skeleton, playback controls. Face morphs are applied during seated and standing/walking states; speech mouth activity only reacts to local audio levels.
- Smooth near-camera animation, per-actor irregular posture holds, blink cycles, anatomy-aligned finger tapping, and shadow casting on opaque character meshes. Existing GLB character geometry remains the same; this is not a new photoreal human model or a measured RTX performance claim.

## Doğrulama (temiz Linux kaynak kopyası)
- 20 odaklı hareket, temas, ofis dolaşımı ve performans testi başarılı; ek dinamik temas testi de başarılı (902.464 gerçek mesh vertex kontrolü, ayak sabit, 0 derin masa/klavye çakışması). Toplam 21/21.
- On modelin iki yürüyüş tarzı seçimleri ve mevcut ayak tabanı/sandalye/mesafe sınırları doğrulandı.
- Build başarılı; iki sayfa ve tüm referans verilen JS/CSS HTTP 200, gerçek Daniel GLB HTTP 200.
- Tam temiz kaynak test koşusunda 187/199 geçti; ek dinamik temas testi ayrı 1/1. Önceki aynı temiz kaynak baz koşusunda 182/195 geçti, 13 başarısız; yeni koşuda 12 başarısızlık aynı yerel kayıtlar/isteğe bağlı varlıklar gerektiren testler. Kaynak/fit-cache doğrulaması artık geçti. Bu sonuçlar Windows üzerinde gerçek OpenBot ve GPU kabul testi yerine geçmez.
- Bulut tarayıcısı yerel sunucu portuna bağlanamadı; bu turda görsel oynatma ve RTX 4060 performansı doğrulanmış değildir.
