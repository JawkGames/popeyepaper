// Görseller: sprite sayfaları (assets/sprites) + kodla çizilen izometrik sokak, evler, nesneler, bisiklet, kapak.
// Her çizim fonksiyonu tuval döndürür; tuvalin ax / ay alanı dünya noktasının (ayak / köşe) tuvaldeki yeridir.
import { C, G, K, S, THEMES, HOUSE_COLORS } from './config.js';

// Sprite sayfaları: 4 sütun x 3 satır, kare hücre (tools/sprites.py üretir)
export const SHEETS = {
  hero: { file: 'hero.webp', cell: 256, base: 244 },
  items: { file: 'items.webp', cell: 256, base: 244 },
};
export const UNIT = 220; // tools/sprites.py: grubun en büyük karesinin boyu
export const F = {
  hero: { stand: 0, ride: 1, jump: 2, fall: 8, dizzy: 9, spinach: 10, win: 11 },
  ball: 0, spinach: 1, barrel: 2, buoy: 3,
  pirate: { walk: [4, 5], fall: 7 },
  gull: { sit: 8, fly: 9 },
  coin: 11,
};

export const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
/** Rengi gri tona çeker (abone olmayan evler) */
const dull = (hex, k = 0.72) => {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16,
    g = (n >> 8) & 255,
    b = n & 255,
    l = r * 0.3 + g * 0.59 + b * 0.11;
  const f = (v) => Math.round((v + (l - v) * k) * 0.78);
  return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
};
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvas(w, h, ax, ay) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w);
  cv.height = Math.ceil(h);
  cv.ax = ax;
  cv.ay = ay;
  return cv;
}
/** İzdüşüm: tuvaldeki (ox, oy) noktası dünya (0,0,0) */
const iso = (ox, oy) => (u, v, z = 0) => [ox + K * (u - v), oy - S * (u + v) - z];
function poly(g, pts, fill, stroke, lw = 2) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.lineJoin = 'round';
    g.stroke();
  }
}
const quad = (p, a, b, c, d) => [p(...a), p(...b), p(...c), p(...d)];
/** İzometrik kutu: görünen yüzler -u (sol), -v (ön) ve üst */
function box(g, p, u0, u1, v0, v1, z0, z1, col, line = '#2a1a10') {
  poly(g, quad(p, [u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1]), shade(col, -0.25), line, 1.5);
  poly(g, quad(p, [u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1]), col, line, 1.5);
  poly(g, quad(p, [u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]), shade(col, 0.25), line, 1.5);
}
/** (u, z) düzleminde daire noktaları (v sabit) */
function ring(p, cu, cz, r, v = 0, n = 24) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(p(cu + Math.cos(a) * r, v, cz + Math.sin(a) * r));
  }
  return pts;
}
/** Zemin elipsi (u, v düzleminde) */
function floorEllipse(g, p, cu, cv, r, fill, stroke) {
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push(p(cu + Math.cos(a) * r, cv + Math.sin(a) * r, 0));
  }
  poly(g, pts, fill, stroke, 2);
}

// ---------------- sprite sayfaları ----------------
export async function loadSheets(onProgress) {
  const names = Object.keys(SHEETS);
  const out = {};
  let done = 0;
  await Promise.all(
    names.map(
      (n) =>
        new Promise((res) => {
          const img = new Image();
          const url = './assets/sprites/' + SHEETS[n].file + '?v=' + C.surum;
          const end = () => {
            if (img.naturalWidth) out[n] = img;
            done++;
            onProgress?.(done / names.length);
            res();
          };
          img.onload = end;
          // Test sunucusu (raw.githack) görselleri başka kökenden verir: CORS ile istenmezse tuval kirlenir ve sahne açılmaz.
          img.onerror = () => {
            if (img.crossOrigin) {
              img.crossOrigin = null;
              img.src = url;
            } else end();
          };
          img.crossOrigin = 'anonymous';
          img.src = url;
        }),
    ),
  );
  return out;
}
/** Sprite karesini tuvale çizer: (x, y) = ayak noktası, hh = ekrandaki boy */
export function putFrame(g, img, frame, x, y, hh, { flip = false, rot = 0, round = false } = {}) {
  if (!img) return;
  const cell = 256,
    sx = (frame % 4) * cell,
    sy = Math.floor(frame / 4) * cell,
    k = hh / UNIT;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (flip) g.scale(-1, 1);
  g.drawImage(img, sx, sy, cell, cell, (-cell / 2) * k, round ? (-cell / 2) * k : -244 * k, cell * k, cell * k);
  g.restore();
}

// ---------------- deniz ----------------
/** Döşenebilir deniz dokusu (TileSprite) */
export function seaTile() {
  const cv = canvas(256, 128);
  const g = cv.getContext('2d');
  g.fillStyle = '#2b78b8';
  g.fillRect(0, 0, 256, 128);
  seed = 11;
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 256,
      y = rnd() * 128,
      w = 14 + rnd() * 26;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(170,220,255,0.55)' : 'rgba(20,70,130,0.45)';
    g.lineWidth = 2.5;
    g.beginPath();
    for (const dx of [0, 256, -256])
      for (const dy of [0, 128, -128]) {
        g.moveTo(x + dx, y + dy);
        g.quadraticCurveTo(x + dx + w / 2, y + dy - 4, x + dx + w, y + dy);
      }
    g.stroke();
  }
  return cv;
}

// ---------------- zemin (bir arsa) ----------------
const L = G.lot,
  VA = G.va,
  VB = G.vb;
/** Arsa zemini. kind: 'house' (yolu, kaldırımı, bahçesi, kapı yolu), 'park' (ağaçlık), 'pier' (iskele, kenarı deniz) */
export function lotGround(theme, kind, variant = 0) {
  const w = K * (L + VB - VA),
    h = S * (L + VB - VA);
  const cv = canvas(w + 2, h + 2, K * VB + 1, S * (L + VB) + 1);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  const strip = (a, b, fill, u0 = -1, u1 = L + 1) => poly(g, quad(p, [u0, a], [u1, a], [u1, b], [u0, b]), fill);
  seed = 101 + variant * 31 + (kind === 'pier' ? 500 : 0);
  if (kind === 'pier') {
    // tahta iskele: v -262..182 arası, uzunlamasına kalaslar
    strip(-262, 182, '#a8794a');
    for (let u = 0; u < L; u += 20) {
      poly(g, quad(p, [u + 1, -262], [u + 19, -262], [u + 19, 182], [u + 1, 182]), rnd() < 0.5 ? '#b8875a' : '#9c6d40', '#6b4527', 1.5);
      for (const v of [-200, -60, 80]) {
        const [x, y] = p(u + 10, v + rnd() * 30);
        g.fillStyle = '#5a3a20';
        g.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
    // kenar kirişleri ve direkler
    strip(-272, -262, '#6b4527');
    strip(182, 192, '#6b4527');
    for (let u = 20; u < L; u += 100)
      for (const v of [-267, 187]) {
        const [x, y] = p(u, v);
        g.fillStyle = '#4a2f1a';
        g.beginPath();
        g.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#7a5532';
        g.beginPath();
        g.ellipse(x, y - 2, 7, 3.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    return cv;
  }
  // rıhtım taşı
  strip(VA, G.road, '#b9ad96');
  for (let u = 0; u < L; u += 50) poly(g, quad(p, [u, VA], [u, G.road], [u + 50, G.road], [u + 50, VA]), null, '#8a7f6a', 1.5);
  // yol (arnavut kaldırımı)
  strip(G.road, G.curb, theme.road);
  for (let u = 4; u < L; u += 20)
    for (let v = G.road + 6; v < G.curb - 4; v += 13) {
      const [x, y] = p(u + (Math.floor(v / 13) % 2) * 10 + rnd() * 3, v + rnd() * 3);
      g.fillStyle = rnd() < 0.5 ? theme.stone : shade(theme.road, -0.08);
      g.beginPath();
      g.ellipse(x, y, 8.5, 4.6, 0, 0, Math.PI * 2);
      g.fill();
    }
  // yol ortası kesik çizgi
  for (let u = 10; u < L; u += 80) poly(g, quad(p, [u, -146], [u + 44, -146], [u + 44, -138], [u, -138]), '#f2ecd8');
  // bordür + kaldırım
  strip(G.curb, G.walk, '#cfc6b2');
  strip(G.curb, G.curb + 4, '#8d8574');
  strip(G.walk, G.lawn, theme.walk);
  for (let u = 0; u < L; u += 40) poly(g, quad(p, [u, G.walk], [u, G.lawn], [u + 40, G.lawn], [u + 40, G.walk]), null, shade(theme.walk, -0.18), 1.5);
  poly(g, quad(p, [0, 30], [L, 30], [L, 30.5], [0, 30.5]), null, shade(theme.walk, -0.18), 1.5);
  // çim (ön bahçe + ev altı + arka bahçe)
  strip(G.lawn, VB, theme.grass);
  for (let i = 0; i < 420; i++) {
    const u = rnd() * L,
      v = G.lawn + 4 + rnd() * (VB - G.lawn - 8);
    const [x, y] = p(u, v);
    g.strokeStyle = rnd() < 0.5 ? theme.grass2 : shade(theme.grass, 0.18);
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rnd() * 3 - 1.5, y - 4 - rnd() * 4);
    g.stroke();
  }
  // arka çit
  for (let u = 4; u < L; u += 16) {
    const [x, y] = p(u, VB - 14);
    g.fillStyle = '#f3ead6';
    g.fillRect(x - 2.5, y - 26, 5, 26);
    g.strokeStyle = '#8a7a5a';
    g.lineWidth = 1;
    g.strokeRect(x - 2.5, y - 26, 5, 26);
  }
  poly(g, [p(0, VB - 14, 18), p(L, VB - 14, 18)], null, '#cfc3a6', 3);
  if (kind === 'house') {
    const hu = G.houseU,
      d0 = hu + G.door[0] - 2,
      d1 = hu + G.door[1] + 2;
    // kapı yolu
    poly(g, quad(p, [d0, G.lawn], [d1, G.lawn], [d1, G.front], [d0, G.front]), shade(theme.walk, -0.06));
    for (let v = G.lawn; v < G.front; v += 20) poly(g, quad(p, [d0, v], [d1, v], [d1, v + 20], [d0, v + 20]), null, shade(theme.walk, -0.25), 1.2);
    // çiçek tarhı (cephe önü)
    for (const [a, b] of [
      [hu - 6, d0 - 4],
      [d1 + 4, hu + G.houseW + 6],
    ]) {
      poly(g, quad(p, [a, G.front - 20], [b, G.front - 20], [b, G.front], [a, G.front]), theme.bed);
      for (let u = a + 6; u < b - 4; u += 9) {
        const [x, y] = p(u + rnd() * 4, G.front - 14 + rnd() * 10);
        g.fillStyle = theme.leaf;
        g.beginPath();
        g.arc(x, y - 3, 4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = theme.flowers[Math.floor(rnd() * theme.flowers.length)];
        g.beginPath();
        g.arc(x + 1, y - 6, 2.6, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    // park: patika
    poly(g, quad(p, [150, G.lawn], [190, G.lawn], [230, VB - 30], [190, VB - 30]), shade(theme.walk, -0.06));
  }
  return cv;
}

/** Arka bahçenin ötesi (ekranın üst solu) için düz renk */
export const backColor = (theme) => shade(theme.grass, -0.12);

// ---------------- ev ----------------
const HW = G.houseW,
  HD = G.houseD,
  HH = G.houseH,
  RH = G.roofH;
/** Ev dokusu. ax / ay = evin sol-ön-alt köşesi (u=0, v=0, z=0; cephe v=0'da). */
export function houseTex(colorNo, sub, variant = 0) {
  const pal = HOUSE_COLORS[colorNo % HOUSE_COLORS.length];
  const c = sub ? pal : { wall: dull(pal.wall), trim: dull(pal.trim, 0.5), roof: dull(pal.roof), door: dull(pal.door) };
  const minX = K * (-12 - (HD + 14)),
    maxX = K * (HW + 12 + 14),
    minY = -S * (HW + 12 + HD + 14) - (HH + RH + 46),
    maxY = S * 26 + 4;
  const cv = canvas(maxX - minX, maxY - minY, -minX, -minY);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  const line = '#2b1d14';
  const rz = HH + RH,
    rv = HD / 2;
  // arka çatı yüzü
  poly(g, quad(p, [-10, rv, rz], [HW + 10, rv, rz], [HW + 10, HD + 12, HH - 4], [-10, HD + 12, HH - 4]), shade(c.roof, -0.35), line);
  // sol duvar + üçgen alın
  poly(g, [p(0, 0, 0), p(0, HD, 0), p(0, HD, HH), p(0, rv, rz - 4), p(0, 0, HH)], shade(c.wall, -0.22), line);
  // alın penceresi (yuvarlak)
  {
    const pts = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      pts.push(p(0, rv + Math.cos(a) * 14, HH + 26 + Math.sin(a) * 14));
    }
    poly(g, pts, sub ? '#ffe9a0' : '#4a5563', c.trim, 3);
  }
  // ön duvar + yatay tahta çizgileri
  poly(g, quad(p, [0, 0, 0], [HW, 0, 0], [HW, 0, HH], [0, 0, HH]), c.wall, line);
  g.save();
  g.globalAlpha = 0.18;
  for (let z = 10; z < HH; z += 11) poly(g, [p(0, 0, z), p(HW, 0, z)], null, '#000', 1);
  g.restore();
  // temel
  poly(g, quad(p, [0, 0, 0], [HW, 0, 0], [HW, 0, 8], [0, 0, 8]), '#8d8478', line, 1.2);
  poly(g, quad(p, [0, 0, 0], [0, HD, 0], [0, HD, 8], [0, 0, 8]), '#6f675c', line, 1.2);
  // pencereler
  const [z1, z2] = G.winZ;
  for (const [u1, u2] of G.wins) {
    poly(g, quad(p, [u1 - 4, 0, z1 - 5], [u2 + 4, 0, z1 - 5], [u2 + 4, 0, z2 + 4], [u1 - 4, 0, z2 + 4]), c.trim, line, 1.5);
    const glass = sub ? '#ffe28a' : '#3d4756';
    poly(g, quad(p, [u1, 0, z1], [u2, 0, z1], [u2, 0, z2], [u1, 0, z2]), glass, line, 1.2);
    if (sub) {
      // perde
      poly(g, quad(p, [u1, 0, z2], [u1 + 11, 0, z2], [u1 + 6, 0, z1], [u1, 0, z1]), '#d9584a');
      poly(g, quad(p, [u2 - 11, 0, z2], [u2, 0, z2], [u2, 0, z1], [u2 - 6, 0, z1]), '#d9584a');
    } else {
      // kapalı jaluzi
      g.save();
      g.globalAlpha = 0.45;
      for (let z = z1 + 5; z < z2; z += 7) poly(g, [p(u1, 0, z), p(u2, 0, z)], null, '#1d232c', 2);
      g.restore();
    }
    poly(g, [p((u1 + u2) / 2, 0, z1), p((u1 + u2) / 2, 0, z2)], null, c.trim, 3);
    poly(g, [p(u1, 0, (z1 + z2) / 2), p(u2, 0, (z1 + z2) / 2)], null, c.trim, 3);
    // panjurlar
    poly(g, quad(p, [u1 - 14, 0, z1 - 3], [u1 - 4, 0, z1 - 3], [u1 - 4, 0, z2 + 2], [u1 - 14, 0, z2 + 2]), shade(c.door, -0.1), line, 1.2);
    poly(g, quad(p, [u2 + 4, 0, z1 - 3], [u2 + 14, 0, z1 - 3], [u2 + 14, 0, z2 + 2], [u2 + 4, 0, z2 + 2]), shade(c.door, -0.1), line, 1.2);
  }
  // kapı + basamak + saçak
  const [d0, d1] = G.door;
  poly(g, quad(p, [d0 - 5, 0, 0], [d1 + 5, 0, 0], [d1 + 5, 0, 92], [d0 - 5, 0, 92]), c.trim, line, 1.5);
  poly(g, quad(p, [d0, 0, 4], [d1, 0, 4], [d1, 0, 86], [d0, 0, 86]), c.door, line, 1.5);
  poly(g, quad(p, [d0 + 5, 0, 52], [d1 - 5, 0, 52], [d1 - 5, 0, 78], [d0 + 5, 0, 78]), sub ? '#ffe9a6' : '#4d5868', line, 1);
  const [kx, ky] = p(d1 - 7, 0, 42);
  g.fillStyle = '#f3c74a';
  g.beginPath();
  g.arc(kx, ky, 2.8, 0, Math.PI * 2);
  g.fill();
  box(g, p, d0 - 12, d1 + 12, -16, 0, 0, 7, '#b4aa98', line);
  box(g, p, d0 - 8, d1 + 8, -9, 0, 7, 13, '#c4baa8', line);
  poly(g, quad(p, [d0 - 16, -22, 102], [d1 + 16, -22, 102], [d1 + 16, 0, 110], [d0 - 16, 0, 110]), shade(c.roof, 0.1), line, 1.5);
  // kapı lambası
  const [lx, ly] = p(d0 - 12, 0, 70);
  g.fillStyle = sub ? '#ffe680' : '#6d6a60';
  g.fillRect(lx - 4, ly - 8, 8, 11);
  g.strokeStyle = line;
  g.strokeRect(lx - 4, ly - 8, 8, 11);
  // ön çatı yüzü + kiremit çizgileri
  poly(g, quad(p, [-12, -14, HH - 6], [HW + 12, -14, HH - 6], [HW + 12, rv, rz], [-12, rv, rz]), c.roof, line, 2);
  g.save();
  g.globalAlpha = 0.25;
  for (let k = 1; k < 7; k++) {
    const t = k / 7,
      v = -14 + (rv + 14) * t,
      z = HH - 6 + (rz - HH + 6) * t;
    poly(g, [p(-12, v, z), p(HW + 12, v, z)], null, '#000', 1.4);
  }
  g.restore();
  // alın kenar tahtası
  poly(g, [p(-12, -14, HH - 6), p(-12, rv, rz), p(-12, HD + 14, HH - 6)], null, shade(c.roof, -0.3), 4);
  // baca
  const cu = variant % 2 ? HW * 0.22 : HW * 0.74;
  box(g, p, cu, cu + 22, rv - 26, rv - 6, rz - 30, rz + 26, '#a5503c', line);
  box(g, p, cu - 3, cu + 25, rv - 29, rv - 3, rz + 26, rz + 32, '#7b3a2c', line);
  if (sub) {
    // abone işareti: bacada mavi çapa flaması
    const [bx, by] = p(cu + 11, rv - 16, rz + 32);
    g.strokeStyle = '#3a2a1a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx, by - 44);
    g.stroke();
    g.fillStyle = '#2f6fd0';
    g.beginPath();
    g.moveTo(bx, by - 44);
    g.lineTo(bx + 34, by - 36);
    g.lineTo(bx, by - 26);
    g.closePath();
    g.fill();
    g.strokeStyle = '#0a1835';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(bx + 11, by - 41);
    g.lineTo(bx + 11, by - 30);
    g.moveTo(bx + 7, by - 32);
    g.quadraticCurveTo(bx + 11, by - 27, bx + 15, by - 32);
    g.stroke();
  }
  return cv;
}

/** Kırık pencere kaplaması. ax / ay = pencerenin sol-alt köşesi (u1, 0, z1) */
export function brokenWindow() {
  const ww = G.wins[0][1] - G.wins[0][0],
    wh = G.winZ[1] - G.winZ[0];
  const cv = canvas(K * ww + 8, S * ww + wh + 8, 4, S * ww + wh + 4);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  poly(g, quad(p, [0, 0, 0], [ww, 0, 0], [ww, 0, wh], [0, 0, wh]), '#1a1f28');
  // kalan cam parçaları
  g.fillStyle = 'rgba(200,235,255,0.75)';
  for (const tri of [
    [[0, 0], [14, 0], [0, 18]],
    [[ww, wh], [ww - 18, wh], [ww, wh - 22]],
    [[0, wh], [12, wh], [0, wh - 14]],
    [[ww, 0], [ww, 16], [ww - 10, 0]],
  ])
    poly(g, tri.map(([u, z]) => p(u, 0, z)), 'rgba(200,235,255,0.75)');
  g.strokeStyle = '#e8f6ff';
  g.lineWidth = 1.5;
  const [cx, cy] = p(ww / 2, 0, wh / 2);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 18);
    g.stroke();
  }
  return cv;
}

// ---------------- küçük nesneler (ax, ay = ayak noktası) ----------------
/** Posta kutusu. sub: abone (mavi, kırmızı bayrak kalkık) */
export function mailboxTex(sub) {
  const cv = canvas(60, 96, 24, 88);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  box(g, p, -3, 3, -3, 3, 0, 50, '#6b4a2e');
  const col = sub ? '#2f6fd0' : '#7d7f84';
  box(g, p, -12, 16, -8, 8, 50, 68, col);
  // yuvarlak kapak
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    pts.push(p(-12, Math.cos(a) * 8, 68 + Math.sin(a) * 7));
  }
  poly(g, pts, shade(col, 0.2), '#2a1a10', 1.5);
  if (sub) {
    box(g, p, 8, 10, 8, 10, 58, 82, '#d8342c');
    box(g, p, 8, 10, 8, 22, 76, 84, '#e8443a');
    const [x, y] = p(2, -8, 59);
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x, y + 4);
    g.moveTo(x - 4, y + 1);
    g.quadraticCurveTo(x, y + 6, x + 4, y + 1);
    g.stroke();
  }
  return cv;
}
export function hydrantTex() {
  const cv = canvas(40, 56, 20, 52);
  const g = cv.getContext('2d');
  g.fillStyle = '#c9302c';
  g.strokeStyle = '#3a0f0d';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(9, 14, 22, 36, 5);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(20, 14, 12, 9, 0, Math.PI, 0);
  g.fill();
  g.stroke();
  g.fillRect(3, 26, 34, 8);
  g.strokeRect(3, 26, 34, 8);
  g.fillStyle = '#ffd0c8';
  g.fillRect(13, 17, 4, 26);
  g.fillStyle = '#7a1b18';
  g.fillRect(7, 46, 26, 6);
  return cv;
}
export function lampTex() {
  const cv = canvas(56, 190, 28, 184);
  const g = cv.getContext('2d');
  g.fillStyle = '#25303f';
  g.strokeStyle = '#0d1219';
  g.lineWidth = 2;
  g.fillRect(24, 40, 8, 140);
  g.strokeRect(24, 40, 8, 140);
  g.fillRect(17, 170, 22, 14);
  g.strokeRect(17, 170, 22, 14);
  g.beginPath();
  g.moveTo(14, 40);
  g.lineTo(42, 40);
  g.lineTo(36, 14);
  g.lineTo(20, 14);
  g.closePath();
  g.fillStyle = '#fff1a8';
  g.fill();
  g.stroke();
  g.fillStyle = '#25303f';
  g.beginPath();
  g.moveTo(12, 16);
  g.lineTo(44, 16);
  g.lineTo(28, 2);
  g.closePath();
  g.fill();
  g.stroke();
  return cv;
}
export function crateTex() {
  const cv = canvas(80, 96, 34, 86);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  const wood = (u0, u1, v0, v1, z0, z1) => {
    box(g, p, u0, u1, v0, v1, z0, z1, '#c08a4a');
    g.save();
    g.globalAlpha = 0.35;
    poly(g, [p(u0, v0, z0), p(u1, v0, z1)], null, '#4a2c12', 2);
    poly(g, [p(u0, v0, z1), p(u0, v1, z0)], null, '#4a2c12', 2);
    g.restore();
  };
  wood(-16, 16, -16, 16, 0, 30);
  wood(-12, 14, -12, 12, 30, 56);
  return cv;
}
export function bushTex(theme) {
  const cv = canvas(64, 64, 32, 56);
  const g = cv.getContext('2d');
  const leaf = theme.name === 'winter' ? '#2f6b4a' : theme.leaf === '#d8752a' ? '#6f8a30' : '#3e8a36';
  for (const [x, y, r, k] of [
    [20, 40, 15, -0.15],
    [42, 40, 15, -0.15],
    [31, 30, 18, 0],
    [24, 26, 10, 0.2],
  ]) {
    g.fillStyle = shade(leaf, k);
    g.strokeStyle = '#173a18';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  if (theme.name === 'winter') {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(31, 16, 14, 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}
export function treeTex(theme) {
  const cv = canvas(130, 200, 65, 192);
  const g = cv.getContext('2d');
  g.fillStyle = '#6b4526';
  g.strokeStyle = '#2e1b0c';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(57, 192);
  g.lineTo(60, 96);
  g.lineTo(70, 96);
  g.lineTo(73, 192);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath();
  g.ellipse(65, 192, 34, 12, 0, 0, Math.PI * 2);
  g.fill();
  const leaf = theme.leaf;
  for (const [x, y, r, k] of [
    [40, 100, 30, -0.2],
    [90, 100, 30, -0.2],
    [65, 76, 40, 0],
    [42, 62, 26, 0.12],
    [88, 64, 26, 0.05],
    [64, 40, 28, 0.2],
  ]) {
    g.fillStyle = shade(leaf, k);
    g.strokeStyle = shade(leaf, -0.55);
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  if (theme.name === 'winter')
    for (const [x, y, w] of [
      [64, 18, 22],
      [42, 40, 16],
      [88, 42, 16],
    ]) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(x, y, w, 7, 0, 0, Math.PI * 2);
      g.fill();
    }
  return cv;
}
/** Açık rögar (yolda çukur, düz) */
export function manholeTex() {
  const cv = canvas(70, 40, 35, 20);
  const g = cv.getContext('2d');
  const p = iso(35, 20);
  floorEllipse(g, p, 0, 0, 22, '#5c5a55', '#2a2824');
  floorEllipse(g, p, 0, 0, 17, '#0d0d0f');
  return cv;
}
/** Su birikintisi (kaygan, yavaşlatır) */
export function puddleTex() {
  const cv = canvas(110, 60, 55, 30);
  const g = cv.getContext('2d');
  const p = iso(55, 30);
  floorEllipse(g, p, 0, 0, 40, 'rgba(70,130,190,0.65)', 'rgba(30,60,110,0.6)');
  g.strokeStyle = 'rgba(220,240,255,0.8)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(40, 26);
  g.lineTo(60, 22);
  g.stroke();
  return cv;
}
/** Yengeç (2 kare: bacak açık / kapalı) */
export function crabTex(frame) {
  const cv = canvas(70, 46, 35, 40);
  const g = cv.getContext('2d');
  g.strokeStyle = '#7a1a10';
  g.lineWidth = 3;
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const y = 28 + i * 4,
        sp = frame ? 4 : -2;
      g.beginPath();
      g.moveTo(35 + s * 12, y);
      g.lineTo(35 + s * (24 + i * 3), y + 6 + sp * (i % 2 ? 1 : -1));
      g.stroke();
    }
  g.fillStyle = '#e2462c';
  g.strokeStyle = '#5a140b';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(35, 26, 17, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(35 + s * 22, 12 + (frame ? -2 : 0), 7, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(35 + s * 12, 22);
    g.lineTo(35 + s * 20, 16);
    g.stroke();
  }
  g.fillStyle = '#fff';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(35 + s * 5, 14, 3.5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#111';
  for (const s of [-1, 1]) g.fillRect(35 + s * 5 - 1, 13, 2.4, 3);
  return cv;
}
/** Gazete destesi (iple bağlı) */
export function bundleTex() {
  const cv = canvas(70, 60, 32, 52);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  for (let i = 0; i < 4; i++) box(g, p, -16, 16, -11, 11, i * 6, i * 6 + 6, i % 2 ? '#f2efe6' : '#e2ddd0', '#5b5548');
  g.strokeStyle = '#c0392b';
  g.lineWidth = 2.5;
  poly(g, [p(0, -11, 0), p(0, -11, 24), p(0, 11, 24)], null, '#c0392b', 2.5);
  poly(g, [p(-16, 0, 24), p(-16, 0, 0)], null, '#c0392b', 2.5);
  poly(g, [p(-16, 0, 24), p(16, 0, 24)], null, '#c0392b', 2.5);
  return cv;
}
/** Uçan rulo gazete (döndürülerek çizilir, ortadan) */
export function paperTex() {
  const cv = canvas(44, 22, 22, 11);
  const g = cv.getContext('2d');
  g.fillStyle = '#f4f1e8';
  g.strokeStyle = '#3a3428';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(4, 4, 36, 14, 6);
  g.fill();
  g.stroke();
  g.fillStyle = '#9a9488';
  for (const x of [11, 16, 21, 26]) g.fillRect(x, 6, 2, 10);
  g.fillStyle = '#d8342c';
  g.fillRect(30, 4, 4, 14);
  return cv;
}
/** Yere düşmüş gazete (izometrik, düz) */
export function paperFlatTex() {
  const cv = canvas(46, 26, 23, 13);
  const g = cv.getContext('2d');
  const p = iso(23, 13);
  poly(g, quad(p, [-16, -5, 3], [16, -5, 3], [16, 5, 3], [-16, 5, 3]), '#f4f1e8', '#3a3428', 1.5);
  poly(g, [p(8, -5, 3), p(8, 5, 3)], null, '#d8342c', 3);
  return cv;
}
/** Zemin gölgesi (izometrik elips) */
export function shadowTex() {
  const cv = canvas(64, 34, 32, 17);
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(10,20,30,0.32)';
  g.beginPath();
  g.ellipse(32, 17, 30, 15, 0, 0, Math.PI * 2);
  g.fill();
  return cv;
}
/** Hedef direği (üstüne can simidi sprite'ı konur) */
export function poleTex() {
  const cv = canvas(30, 110, 15, 106);
  const g = cv.getContext('2d');
  g.fillStyle = '#7a5532';
  g.strokeStyle = '#3a2412';
  g.lineWidth = 2;
  g.fillRect(10, 10, 10, 96);
  g.strokeRect(10, 10, 10, 96);
  g.fillStyle = '#5a3a20';
  g.beginPath();
  g.ellipse(15, 10, 6, 3, 0, 0, Math.PI * 2);
  g.fill();
  return cv;
}
/** Bitiş kemeri (iskelenin sonu): ax / ay = (u=0, v=0, z=0), sol direk v=-270, sağ direk v=190 */
export function finishTex() {
  const va = -275,
    vb = 195,
    zt = 175;
  const minX = K * (0 - vb) - 20,
    maxX = K * (0 - va) + 20,
    minY = -S * vb - zt - 30,
    maxY = -S * va + 10;
  const cv = canvas(maxX - minX, maxY - minY, -minX, -minY);
  const g = cv.getContext('2d');
  const p = iso(cv.ax, cv.ay);
  for (const v of [va, vb]) box(g, p, -6, 6, v - 6, v + 6, 0, zt, '#f2ecd8', '#3a2c1a');
  const n = 12;
  for (let i = 0; i < n; i++) {
    const v0 = va + ((vb - va) * i) / n,
      v1 = va + ((vb - va) * (i + 1)) / n;
    poly(g, quad(p, [0, v0, zt - 40], [0, v1, zt - 40], [0, v1, zt - 6], [0, v0, zt - 6]), i % 2 ? '#d8342c' : '#ffffff', '#3a1a10', 1.5);
  }
  return cv;
}
/** Su sıçraması halkası */
export function splashTex() {
  const cv = canvas(80, 50, 40, 30);
  const g = cv.getContext('2d');
  g.strokeStyle = 'rgba(230,245,255,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(40, 30, 32, 15, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(230,245,255,0.9)';
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(14 + i * 10, 18 - (i % 2) * 8, 3, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}
/** Yumuşak parıltı (ıspanak gücü) */
export function glowCanvas(color, size = 96) {
  const cv = canvas(size, size, size / 2, size / 2);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return cv;
}

// ---------------- bisiklet ----------------
export const BIKE = { wheel: 21, rear: -36, front: 36, seat: [-12, 58], bar: [26, 66] };
/** Bisiklet (u-z düzleminde, sağa yukarı gider). phase 0..3 tekerlek / pedal dönüşü. ax, ay = arka-ön teker ortası yer noktası */
export function bikeTex(phase = 0, scale = 1) {
  const s = scale;
  const cv = canvas(110 * s, 128 * s, 52 * s, 100 * s);
  const g = cv.getContext('2d');
  const p0 = iso(cv.ax, cv.ay);
  const p = (u, v, z) => {
    const [x, y] = p0(u * s, v * s, z * s);
    return [x, y];
  };
  const { wheel: r, rear: ru, front: fu } = BIKE;
  const ink = '#1a1110';
  const wheel = (cu) => {
    poly(g, ring(p, cu, r, r), null, '#1b1b1f', 6 * s);
    poly(g, ring(p, cu, r, r - 3), null, '#505158', 1.5 * s);
    for (let i = 0; i < 4; i++) {
      const a = ((i + phase / 4) / 4) * Math.PI;
      poly(g, [p(cu + Math.cos(a) * (r - 3), 0, r + Math.sin(a) * (r - 3)), p(cu - Math.cos(a) * (r - 3), 0, r - Math.sin(a) * (r - 3))], null, '#c9ccd4', 1.3 * s);
    }
    const [x, y] = p(cu, 0, r);
    g.fillStyle = '#c9ccd4';
    g.beginPath();
    g.arc(x, y, 3 * s, 0, Math.PI * 2);
    g.fill();
  };
  wheel(ru);
  wheel(fu);
  const crank = [-2, 0, r + 1];
  const red = '#d23a2c';
  const tube = (a, b, w = 5) => {
    poly(g, [p(...a), p(...b)], null, ink, (w + 2.5) * s);
    poly(g, [p(...a), p(...b)], null, red, w * s);
  };
  const seat = [BIKE.seat[0], 0, BIKE.seat[1]];
  const head = [fu - 10, 0, 56];
  tube([ru, 0, r], crank);
  tube([ru, 0, r], [seat[0] + 2, 0, seat[2] - 6]);
  tube(crank, [seat[0] + 2, 0, seat[2] - 6]);
  tube(crank, head);
  tube([seat[0] + 2, 0, seat[2] - 8], head);
  tube(head, [fu, 0, r], 4);
  // sele + gidon
  poly(g, [p(seat[0] - 8, 0, seat[2]), p(seat[0] + 10, 0, seat[2] + 1)], null, '#2a1a12', 6 * s);
  poly(g, [p(head[0], 0, head[2]), p(BIKE.bar[0], 0, BIKE.bar[1])], null, '#9aa0aa', 3.5 * s);
  poly(g, [p(BIKE.bar[0], -9, BIKE.bar[1]), p(BIKE.bar[0], 9, BIKE.bar[1])], null, '#2a2a2a', 4.5 * s);
  // ön sepet (içinde gazeteler)
  const b0 = fu - 2,
    b1 = fu + 22;
  poly(g, quad(p, [b0, -10, 50], [b1, -10, 50], [b1, -10, 66], [b0, -10, 66]), null, '#6b4a2e', 2 * s);
  for (let i = 0; i < 3; i++) {
    const [x, y] = p(b0 + 5 + i * 7, -4, 70 + (i % 2) * 2);
    g.fillStyle = '#f4f1e8';
    g.strokeStyle = '#3a3428';
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.ellipse(x, y, 4.5 * s, 7 * s, -0.5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  poly(g, quad(p, [b0, -10, 46], [b1, -10, 46], [b1, -10, 60], [b0, -10, 60]), 'rgba(140,96,52,0.92)', '#4a2f1a', 2 * s);
  for (let k = 1; k < 4; k++) poly(g, [p(b0 + (k * (b1 - b0)) / 4, -10, 46), p(b0 + (k * (b1 - b0)) / 4, -10, 60)], null, '#4a2f1a', 1.5 * s);
  // pedal kolu
  const a = (phase / 4) * Math.PI * 2;
  const pd = [crank[0] + Math.cos(a) * 9, 0, crank[2] + Math.sin(a) * 9];
  poly(g, [p(...crank), p(...pd)], null, '#9aa0aa', 3 * s);
  poly(g, [p(pd[0] - 5, 0, pd[2]), p(pd[0] + 5, 0, pd[2])], null, '#222', 4 * s);
  return cv;
}

// ---------------- kapak (yükleme + ana menü) ----------------
export function drawCover(width, height, images) {
  const cv = document.createElement('canvas');
  cv.width = width;
  cv.height = height;
  const g = cv.getContext('2d');
  const th = THEMES[0];
  // deniz
  g.fillStyle = g.createPattern(seaTile(), 'repeat');
  g.fillRect(0, 0, width, height);
  // sokak: kamera bir evin önünde
  const k = height / 720;
  const cx = width * 0.36,
    cy = height * 0.6;
  const P = (u, v, z = 0) => [cx + K * (u - v) * k, cy - S * (u + v) * k - z * k];
  g.fillStyle = backColor(th);
  g.beginPath();
  for (const [u, v] of [
    [-3000, G.vb],
    [3000, G.vb],
    [3000, 4000],
    [-3000, 4000],
  ])
    g.lineTo(...P(u, v));
  g.fill();
  const lots = [];
  for (let i = -3; i <= 4; i++) lots.push(i);
  const ground = lotGround(th, 'house', 0);
  for (const i of lots) {
    const [x, y] = P(i * G.lot, 0);
    g.drawImage(ground, x - ground.ax * k, y - ground.ay * k, ground.width * k, ground.height * k);
  }
  for (const i of [...lots].reverse()) {
    const h = houseTex(i + 3, i % 3 !== 1, i & 1);
    const [x, y] = P(i * G.lot + G.houseU, G.front);
    g.drawImage(h, x - h.ax * k, y - h.ay * k, h.width * k, h.height * k);
    const m = mailboxTex(i % 3 !== 1);
    const [mx, my] = P(i * G.lot + G.houseU + G.mailU, G.mailV);
    g.drawImage(m, mx - m.ax * k, my - m.ay * k, m.width * k, m.height * k);
  }
  // Popeye bisiklette (büyük)
  const bs = 2.2 * k;
  const bike = bikeTex(1, bs);
  const [px, py] = P(-260, -120);
  g.fillStyle = 'rgba(10,20,30,0.3)';
  g.beginPath();
  g.ellipse(px, py, 80 * bs * 0.6, 30 * bs * 0.6, -0.46, 0, Math.PI * 2);
  g.fill();
  g.drawImage(bike, px - bike.ax, py - bike.ay);
  putFrame(g, images.hero, F.hero.ride, px - 6 * K * bs, py + 6 * S * bs - 22 * bs, 112 * bs, { rot: -0.1 });
  // uçan gazeteler
  const pt = paperTex();
  for (const [dx, dy, r, sz] of [
    [-40, -230, 0.6, 1.6],
    [-150, -330, -0.4, 1.3],
    [-250, -400, 1.2, 1.1],
  ]) {
    g.save();
    g.translate(px + dx * k, py + dy * k);
    g.rotate(r);
    g.drawImage(pt, -pt.width * sz * k * 0.5, -pt.height * sz * k * 0.5, pt.width * sz * k, pt.height * sz * k);
    g.restore();
  }
  putFrame(g, images.items, F.gull.fly, width * 0.56, height * 0.2, 70 * k, { flip: true });
  // logo
  const lx = width * 0.74,
    ly = height * 0.2,
    fs = height * 0.15;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const word = (text, y, size, c1, c2) => {
    g.font = size + 'px Lilita, Arial';
    g.lineWidth = size * 0.22;
    g.strokeStyle = '#0a1835';
    g.fillStyle = '#a8301f';
    g.strokeText(text, lx, y + size * 0.08);
    g.fillText(text, lx, y + size * 0.08);
    g.strokeText(text, lx, y);
    const gr = g.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    g.fillStyle = gr;
    g.fillText(text, lx, y);
  };
  word('POPEYE', ly, fs, '#fff3a6', '#ffb31f');
  word('PAPER', ly + fs * 0.98, fs * 1.1, '#ffffff', '#c9d6e8');
  putFrame(g, images.items, F.spinach, lx - fs * 2.05, ly + fs * 1.3, fs * 0.6);
  return cv;
}
