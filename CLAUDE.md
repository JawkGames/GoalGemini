# GoalGemini — Geliştirme Kuralları

## Mimari & Motor
- Oyun motoru: **Phaser 4** (`vendor/phaser.min.js`, WebGL 2D sprite renderer).
- Three.js, Unity veya gerçek zamanlı 3D model kullanılmaz.
- Referans çözünürlük: **1920x1080** (yatay ekran), `Phaser.Scale.ENVELOP` / dinamik uyum ile siyah kenar boşluğu bırakılmaz.
- 2.5D koordinat sistemi: `x` (sağ-sol saha uzunluğu), `y` (derinlik / yukarı-aşağı), `z` (yerden yükseklik).

## Görsel & Sprite Kuralları
- Tüm futbolcular, top, kale, stadyum, efektler, portreler ve UI öğeleri yüksek kaliteli 3D-cartoon stilinde 2D transparan PNG sprite olarak hazırlanır.
- Phaser Graphics ile karakter, top, kale, buton veya özel şut görseli üretilmez.
- Sprite'larda arka plan tamamen şeffaf alpha kanalına sahip olmalıdır; zemine düşen sabit gölge gömülmez, gölgeler ayrı sprite ile yönetilir.
- Tüm oyun dengesi ve içerik verileri `js/config.js` ve `data/` altındaki modüler dosyalardan yönetilir.

## Kontroller & Oynanış
- Mobil öncelikli: sol altta 8 yönlü analog joystick, sağ altta yalnızca **A** ve **B** tuşları.
- Klavye desteği: Yön tuşları / WASD + Z/J (A) + X/K (B), `O` tuşu tam ekran, `Esc`/`P` duraklatma.
- Kaptanlık sistemi: oyuncu seçtiği futbolcuyu kontrol eder, takım arkadaşlarına A/B ile komut verir.
- Hoparlör düğmesi 3 modludur: Müzik+Efekt → Sadece Efekt → Sessiz.
- Tam ekran düğmesi yalnızca tarayıcıda sağ üstte görünür, native Capacitor uygulamasında otomatik gizlenir.
