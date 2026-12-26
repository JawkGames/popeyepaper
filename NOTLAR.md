# Popeye Paper — notlar

Tür: klasik gazete dağıtma (paper route) oyunu. Popeye bisikletle izometrik (çapraz) liman sokağında ilerler; sol yanda evler, sağ yanda rıhtım ve deniz.

## Kurallar (js/config.js)
- Sokak: 10 ev, her bölüm +2 (en çok 20). Başta 2 park arsası, sonda park + 6 arsalık iskele bonusu ve bitiş kemeri.
- Abone evleri: bacada mavi çapa flaması, mavi posta kutusu, ışıklı pencere. Abone olmayan: soluk renk, gri kutu, kapalı jaluzi. Oyun başı 7 abone.
- Teslim (abone evine, bir kez): posta kutusu +250, kapı / duvar +150, ön bahçe +75.
- Abone kaybı: teslim edilmeyen ya da camı kırılan abone evi bölüm sonunda iptal eder. Kusursuz sokak = +1 abone ve +1000. Aboneler biterse oyun biter.
- Abone olmayan evin camı +100, posta kutusu +50.
- Gazete: bölüm başı 10 (en çok 20). Yoldaki deste +8. Atış: 0,26 sn ara; gazete evlere doğru (v) 560 px/sn, ileri hız eklenir, yay çizer.
- Hız: normal 230 (+50 zorlukla), ↗ 380, ↙ 110; yana 240. Su birikintisi yavaşlatır.
- Engeller (çarpınca can gider): posta kutusu, yangın musluğu, sokak lambası, sandık, ağaç, çalı sırası, açık rögar; yürüyen korsan, yengeç (2. bölüm), yuvarlanan fıçı (2.), martı (3.), gülle (4.). Korsan / martı / yengeç gazeteyle devrilir (+250 / +150 / +100).
- Ispanak (sokağın ortasında): 7 sn yenilmezlik, hız, engelleri kırar (+100).
- Altın çapa +250. Her 3. bölümün iskelesinde can simidi (+1 can). 15.000 puanda bir +1 can.
- İskele bonusu: hedef direklerindeki can simitlerine gazete at (+200), bitiş kemeri +500. İskelede düşmek can götürmez, bonusu bitirir.
- Bölüm sonu bonusu: teslim edilen ev başına +100 (+ kusursuzsa +1000).
- Can gidince aynı yerden 2,2 sn dokunulmaz devam. Oyun bitince bir kez ödüllü reklamla devam (can bittiyse +1 can, aboneler bittiyse +3 abone).

## Kontroller
- Sol altta 4 çapraz ok: ↖ evlere, ↘ yola, ↗ hızlan, ↙ yavaşla. Sağ altta atış düğmesi. Tarayıcıda da görünür.
- Ekranın sol yarısında sürükleme = kol (yön), sağ yarısına dokunma = atış.
- Klavye: yukarı / W evlere, aşağı / S yola, sağ / D hızlan, sol / A yavaşla, boşluk / J / Enter at, P / Esc duraklat, O tam ekran.

## Reklam
Bölüm sonu geçiş reklamı (en az 100 sn arayla), oyun bitince devam için ödüllü reklam (hazır değilse ödüllü geçiş). Tarayıcıda reklam yok, devam ücretsiz.

## AdMob (ana yayıncı hesabı pub-7983529419004158)
| Birim | Kimlik |
|---|---|
| Uygulama (Android) | ca-app-pub-7983529419004158~7413830703 |
| Geçiş | ca-app-pub-7983529419004158/2979440878 |
| Ödüllü (1 Life) | ca-app-pub-7983529419004158/7894368973 |
| Ödüllü geçiş (1 Life) | ca-app-pub-7983529419004158/1854061462 |
AdMob'da uygulama "mağazada değil" olarak açıldı; Play'e çıkınca mağaza bağlanmalı ve app-ads.txt doğrulanmalı.

## Sürüm geçmişi
- v0.04 (2026-12-26): tarayıcıda (raw.githack) ana ekranda kalma düzeltildi: test sunucusu görselleri başka kökenden verdiği için tuval kirleniyor, sahne açılmıyordu; sprite sayfaları artık CORS ile (`crossOrigin`) yükleniyor.
- v0.03 (2026-12-26): Popeye bisiklette daha büyük, kamera evlere doğru kaydı, ev arkası rengi düzeltildi.
- v0.02 (2026-12-26): gerçek AdMob kimlikleri.
- v0.01 (2026-12-26): ilk sürüm. Görseller Popeye Cube'dan (ChatGPT sayfaları), sokak / evler / bisiklet / kapak kodla. Sesler Popeye Climb ile aynı (CC0) + kodla üretilen atış, cam, zil, su sesleri.
