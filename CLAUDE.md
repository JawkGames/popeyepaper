# Popeye Paper

JawkGames/popeyepaper, ana dal main. Klasik gazete dağıtma (paper route) oyunu: Popeye bisikletle izometrik liman sokağında ilerler, abone evlerine (bacada mavi flama, posta kutusu mavi) gazete atar; korsanlardan, yengeçlerden, yuvarlanan fıçı ve güllelerden, açık rögarlardan, dalan martılardan kaçar. Her sokağın sonunda iskele bonusu (hedef direkleri). Mobil (Android, yatay) oyun; tarayıcı sürümü yalnız test içindir.

- Her değişiklikte `js/config.js` `C.surum` artırılır; `index.html` içindeki `?v=` değerleri de aynı sürüme getirilir. NOTLAR.md sürüm geçmişi güncellenir.
- Sözdizimi denetimi: `for f in js/*.js js/lang/*.js scripts/*.js; do node --check $f; done`.
- İzdüşüm (config.js `K`, `S`): ekran x = K(u - v), y = -S(u + v) - z. u = ileri (ekranda sağ yukarı), v = evlere doğru (sol yukarı). Çizim sırası `dep(u, v) = -(u+v)*0.01`. Sokak kesiti ve ev ölçüleri `G` tablosunda.
- Yapı: `js/config.js` (ayarlar, `G`, `THEMES`, `HOUSE_COLORS`, bölüm kuralı `stageSpec`, `AD_CONFIG`), `js/game.js` (Phaser sahnesi: sürüş, gazete fiziği, teslim / kırık cam / kaçırma, düşmanlar, iskele, çizim), `js/art.js` (arsa zemini, ev, posta kutusu, nesneler, bisiklet, kapak; tuvalin `ax/ay` alanı dayanak noktası), `js/main.js` (menü, HUD, sürükleme kolu, yükleme ekranı), `js/input.js` (yön düğmeleri, atış, klavye), `js/ads.js` (AdMob), `js/audio.js` (3 dokunuşlu ses düğmesi; atış, cam, zil, su sesleri kodla üretilir), `js/lang/*` (16 dil).
- Görseller: Popeye Cube'un ChatGPT sayfaları (`assets/src/hero.png`, `assets/src/items.png`), `python3 tools/sprites.py` ile `assets/sprites/` altına kesilir. Sokak, evler, bisiklet, nesneler kodla çizilir. Simge: `python3 tools/ikon.py`.
- Android: `scripts/hazirla.js` (paket com.jawk.popeyepaper), `.github/workflows/derle.yml` (elle ya da `mobil` dalı). AdMob kimlikleri yalnız `AD_CONFIG` içinde.
