// Popeye Paper — tüm ayarlar tek yerde.
import { deviceLanguage } from './lang/index.js';
export const DEFAULT_SETTINGS = { lang: deviceLanguage(), musicOff: false, muted: false };

// AdMob kimlikleri (tek merkez). appId Android manifestine scripts/hazirla.js ile yazılır.
export const AD_CONFIG = {
  appId: 'ca-app-pub-7983529419004158~7413830703',
  interstitialId: 'ca-app-pub-7983529419004158/2979440878',
  rewardedId: 'ca-app-pub-7983529419004158/7894368973',
  rewardedInterstitialId: 'ca-app-pub-7983529419004158/1854061462',
  isTestMode: false,
  interstitialCooldown: 100, // sn: iki geçiş reklamı arası en az
  afterRewardQuiet: 60, // sn: ödüllü reklamdan sonra geçiş reklamı yok
};

// İzometrik izdüşüm (2:1). Dünya: u = sokak boyunca ileri, v = yandan evlere doğru, z = yukarı.
// ekran x = K * (u - v), ekran y = -S * (u + v) - z
export const K = 0.8944,
  S = 0.4472;

// Sokak kesiti (v değerleri) ve ev ölçüleri (u, v, z birimleri = px)
export const G = {
  lot: 400, // bir ev arsasının sokak boyu
  va: -300, // rıhtım kenarı (altı deniz)
  road: -280, // yol başı
  curb: -20, // kaldırım taşı
  walk: 0, // kaldırım
  lawn: 60, // ön bahçe
  front: 220, // ev cephesi
  vb: 420, // arka bahçe sonu
  houseU: 80, // evin arsa içindeki başlangıcı
  houseW: 240,
  houseD: 150,
  houseH: 116,
  roofH: 76,
  door: [102, 138], // kapı (eve göre u)
  wins: [
    [28, 70],
    [170, 212],
  ], // pencereler (eve göre u)
  winZ: [44, 92],
  mailU: 62, // posta kutusu (eve göre u), v = mailV
  mailV: 74,
  minV: -250, // Popeye'nin gidebileceği aralık
  maxV: 196,
};

export const C = {
  surum: '0.02',
  lives: 3,
  papers: 10, // bölüm başında gazete
  maxPapers: 20,
  bundle: 8, // gazete destesi
  subs: 7, // oyun başında abone sayısı
  speed: { base: 230, fast: 380, slow: 110, side: 240 },
  throwCd: 0.26, // iki atış arası (sn)
  paper: { vu: 70, vv: 560, vz: 250, z: 48, g: 1100 }, // atış hızı (ileri hız eklenir)
  intro: 1.2,
  deathPause: 1.7,
  safeTime: 2.2,
  power: 7, // ıspanak gücü (sn)
  extraLifeEvery: 15000,
  pierLots: 6, // bölüm sonu iskele bonusu (arsa)
  scores: {
    mail: 250, door: 150, lawn: 75, window: 100, mailbox: 50,
    pirate: 250, gull: 150, crab: 100, smash: 100, coin: 250, spinach: 100, bundle: 50,
    target: 200, pierEnd: 500, perfect: 1000, perHouse: 100,
  },
};

// Sokak görünümleri (bölüme göre döner)
export const THEMES = [
  { name: 'spring', grass: '#5fae4a', grass2: '#4b9a3c', road: '#8a8476', stone: '#a39d8c', walk: '#d9cfb8', bed: '#6b4a2e', flowers: ['#ff6b8a', '#ffd54a', '#ffffff', '#c77dff'], leaf: '#3f8f3a', tint: null },
  { name: 'summer', grass: '#79b84a', grass2: '#689f3c', road: '#7d7a72', stone: '#9b978c', walk: '#e3d6b6', bed: '#5a3d26', flowers: ['#ff8a3d', '#ff4f5e', '#fff07a', '#ffffff'], leaf: '#4f9a35', tint: null },
  { name: 'autumn', grass: '#a5a04a', grass2: '#8f7d36', road: '#7a7468', stone: '#958c7c', walk: '#d6c6a4', bed: '#5c3a22', flowers: ['#e8692c', '#c0392b', '#f2b134', '#8e3b1f'], leaf: '#d8752a', tint: 'rgba(255,150,60,0.10)' },
  { name: 'winter', grass: '#e9f1f6', grass2: '#d3e2ec', road: '#8d929a', stone: '#a7adb6', walk: '#e7ecf0', bed: '#f4f8fb', flowers: ['#d6304a', '#ffffff', '#2e6d3f', '#ffffff'], leaf: '#2f6b4a', tint: 'rgba(170,200,255,0.10)' },
];

// Ev renkleri: abone (canlı) ve abone değil (soluk) aynı şekilden üretilir
export const HOUSE_COLORS = [
  { wall: '#f2d16b', trim: '#ffffff', roof: '#c44b3b', door: '#2f6db5' },
  { wall: '#8fd0e0', trim: '#ffffff', roof: '#3f5a8a', door: '#c0392b' },
  { wall: '#f4a7a0', trim: '#fff6ea', roof: '#6b3e2e', door: '#2e7d4f' },
  { wall: '#b9e08f', trim: '#ffffff', roof: '#8a3b5c', door: '#7a4a1e' },
  { wall: '#f6ecd6', trim: '#2c5b8a', roof: '#2f7a6a', door: '#d8862b' },
];

export function stageSpec(stage) {
  const i = stage - 1;
  const hard = Math.min(1, i / 10); // 0..1 zorluk
  return {
    themeNo: i % THEMES.length,
    theme: THEMES[i % THEMES.length],
    houses: Math.min(20, 10 + i * 2),
    speed: C.speed.base + hard * 50,
    statics: 0.6 + hard * 0.9, // arsa başına sabit engel (ortalama)
    pirates: 0.35 + hard * 0.45, // arsa başına yürüyen korsan olasılığı
    crabs: stage >= 2 ? 0.2 + hard * 0.3 : 0,
    barrels: stage >= 2 ? 0.18 + hard * 0.3 : 0,
    balls: stage >= 4 ? 0.12 + hard * 0.25 : 0,
    gulls: stage >= 3 ? 0.16 + hard * 0.28 : 0,
    hedges: 0.25 + hard * 0.35, // arsa sınırında çalı sırası
    buoy: stage % 3 === 0, // her 3. bölümün iskelesinde can simidi
  };
}
