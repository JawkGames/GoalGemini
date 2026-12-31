# GoalGemini — Geliştirme Notları

## Aşama 1 (Tamamlandı — Temel Sürüm)
- **Altyapı:** Phaser 4.3.0 (`vendor/phaser.min.js`), 1920x1080 referans çözünürlük, 2.5D koordinat ve fizik motoru (`x, y, z`), Capacitor Android/iOS yapılandırması, `.github/workflows/android.yml`, `scripts/hazirla.js`.
- **Görseller:** 3D-cartoon stilinde özgün 2D sprite varlıkları (kapak görseli, profesyonel stadyum katmanları, sol/sağ kaleler ve ağlar, Türkiye & Japonya 12'şer oyuncu portre setleri, 8 yönlü hareket ve aksiyon sprite sheet'leri, top ve özel şut VFX sprite sheet'leri, 3D-cartoon UI buton/panel/ikon seti).
- **Veri Mimarisi:** Türkiye (12 oyuncu + Geri Dönüş Ruhu + 12 milli teknik), Japonya (12 oyuncu + Sakura Fırtınası), 32 dünya milli takımı kaydı, 50 farklı özel şut tanımı, 15 kaleci özel hareketi, 8 diziliş, ekipman ve tüketilebilir eşya verileri, 16 saha tanımı, kariyer/turnuva aşamaları, Türkçe dil paketi (`js/i18n.js`, `js/languages.js`).
- **Oynanış:**
  - 6'ya 6 maç (1 kaleci + 5 saha oyuncusu, 6 yedek), ayarlanabilir devre süresi, taç/korner/kale vuruşu/penaltı/uzatma/seri penaltılar.
  - Sol analog joystick + sağ A/B tuşları (çift dokunma depar/hyper depar, A+B top kaldırma/zıplama, havada B/zirvede B özel şut, geri+B röveşata, çift A/B sahte hareket, kayarak müdahale, omuz darbesi, takım arkadaşı komutları + konuşma balonları).
  - Bağımsız top fiziği (hız, z yükseklik, yerçekimi, sekme, falso, rüzgâr, zemin sürtünmesi, direk/kaleci çarpışmaları).
  - Gelişmiş kaleci sistemi (dayanıklılık, yakalama/yumruklama, özel şutla geriye savrulma, özel kurtarış).
  - Takım arkadaşı ve rakip yapay zekâsı (pozisyon alma, pas yolu kesme, boş alana koşu, kişilik etkileri, komut yanıtları).
  - Fiziksel mücadele (omuz darbesi, kayarak müdahale, savrulma, sersemleme, yıldız/toz efektleri).
  - Dinamik hava durumu motoru ve özel şut etkileşimleri.
  - 3 modlu ses düğmesi (Müzik+Efekt / Sadece Efekt / Sessiz), Türkçe oyuncu seslendirmeleri/efektleri, tarayıcıya özel sağ üst tam ekran düğmesi (`O` tuşu).
  - Klasik yükleme ekranı (kapak resmi siyah-beyazdan soldan sağa renklenerek dolar).

## v1.0.1 — Üretilmiş maç görselleri (31 Aralık 2026)
- 12 özel şut dönüşümü, 9 maç VFX'i, 9 arayüz ikonu ve 3 kale ağı durumu, gerçek alfa kanallı orijinal 3D-cartoon görsel setlerinden kesilerek kullanılır. Mevcut çelik kalkan (13. şut görseli) ve diğer mevcut varlıklar korunmuştur.
- Görsel kaynaklar: `art/generated/{special-shots,match-vfx,ui-icons,goal-net-states}.png`. Üretim: ImageGen; çalışma zamanı için `tools/generated_art.py` yalnızca şeffaf kesim, ölçekleme ve katman hizalaması yapar.
- Normal ve süper gollerde farklı ağ deformasyonu, sabit direk hizası ve normale dönüş; iki yön ve ön/arka katman korunur. Gol ekranı ağ tepkisinden sonra açılır.
- 55 tanımlı özel şut koleksiyonu dört sayfada görselleriyle erişilebilir. Ekipman, kupa, kaptan, hava, enerji ve milli takım ikonları bağlandı.
- Şut fiziği, kontrol düzeni, fiyatlar, oyuncular, kayıt ve ses sistemi korunmuştur. AAB hazırlanmadı.
- Test: `python tools/validate_generated_art.py`, `CHROME=/path/to/chromium node tools/art-browser.cjs` (Playwright), `npm run prepare-assets && npm run hazirla`.
