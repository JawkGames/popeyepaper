// Oyun mantığı + çizim (Phaser sahnesi).
// İzometrik liman sokağı: u = ileri (ekranda sağ yukarı), v = evlere doğru (ekranda sol yukarı), z = yükseklik.
// Popeye bisikletle sokakta ilerler, abone evlerine (mavi flamalı) gazete atar: posta kutusu > kapı > bahçe.
// Aboneyi kaçırmak ya da abonenin camını kırmak aboneliği iptal ettirir. Bölüm sonunda iskele bonusu.
import { C, G, K, S, THEMES, HOUSE_COLORS, stageSpec } from './config.js';
import {
  SHEETS, F, UNIT, seaTile, lotGround, backColor, houseTex, brokenWindow, mailboxTex, hydrantTex, lampTex, crateTex,
  bushTex, treeTex, manholeTex, puddleTex, crabTex, bundleTex, paperTex, paperFlatTex, shadowTex, poleTex, finishTex,
  splashTex, glowCanvas, bikeTex,
} from './art.js';

const L = G.lot;
// Ekrandaki boylar (px)
const SIZE = { ride: 112, fall: 110, win: 112, pirate: 94, gull: 58, barrel: 46, ball: 36, spinach: 40, coin: 32, buoy: 44 };
const SOLID = { mailbox: 10, hydrant: 12, lamp: 8, crate: 20, tree: 12, bush: 16, manhole: 16, pirate: 18, crab: 14, barrel: 18, ball: 15, gull: 16 };
const SMASH = new Set(['hydrant', 'crate', 'pirate', 'crab', 'barrel', 'ball', 'gull', 'bush']);
const HIT = new Set(['pirate', 'gull', 'crab', 'target']); // gazeteyle vurulabilenler
const FLAT = new Set(['manhole', 'puddle', 'paperFlat']);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);
/** Çizim sırası: önde (ekranda aşağıda) olan üste */
const dep = (u, v) => -(u + v) * 0.01;

export class GameScene extends Phaser.Scene {
  constructor(hooks) {
    super('game');
    this.hooks = hooks; // { input, audio, save, images, t, ui(state), ready(scene) }
    this.state = 'menu';
    this.score = 0;
    this.stage = 1;
    this.lives = C.lives;
    this.subs = C.subs;
    this.papers = C.papers;
    this.spec = null;
    this.progress = 0;
  }

  // ---------- kurulum ----------
  create() {
    const { images } = this.hooks;
    for (const k of Object.keys(SHEETS))
      if (images[k] && !this.textures.exists(k))
        this.textures.addSpriteSheet(k, images[k], { frameWidth: SHEETS[k].cell, frameHeight: SHEETS[k].cell });
    this.anchor = {};
    this.tex('sea', seaTile);
    this.tex('shadow', shadowTex);
    this.tex('paper', paperTex);
    this.tex('paperFlat', paperFlatTex);
    this.tex('bundle', bundleTex);
    this.tex('hydrant', hydrantTex);
    this.tex('lamp', lampTex);
    this.tex('crate', crateTex);
    this.tex('manhole', manholeTex);
    this.tex('puddle', puddleTex);
    this.tex('crab0', () => crabTex(0));
    this.tex('crab1', () => crabTex(1));
    this.tex('pole', poleTex);
    this.tex('finish', finishTex);
    this.tex('splash', splashTex);
    this.tex('broken', brokenWindow);
    this.tex('mail1', () => mailboxTex(true));
    this.tex('mail0', () => mailboxTex(false));
    this.tex('glowG', () => glowCanvas('rgba(140,255,110,0.85)', 160));
    for (let i = 0; i < 4; i++) this.tex('bike' + i, () => bikeTex(i));
    this.sea = this.add.tileSprite(0, 0, 2000, 720, 'sea').setOrigin(0, 0).setDepth(-3e5);
    this.backG = this.add.graphics().setDepth(-2e5);
    this.tint = this.add.rectangle(0, 0, 2000, 720, 0xffffff, 0).setOrigin(0, 0).setDepth(1e4);
    // Popeye + bisiklet
    this.pShadow = this.add.image(0, 0, 'shadow').setDepth(-999).setScale(1.3, 1.1);
    this.bike = this.img('bike0');
    this.hero = this.sprite('hero', SIZE.ride);
    this.glow = this.add.image(0, 0, 'glowG').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.world = []; // bölümle birlikte silinecek görüntüler
    this.ents = [];
    this.papersFly = [];
    this.fx = [];
    this.layout();
    this.scale.on('resize', () => this.layout());
    this.hooks.ready(this);
  }

  /** Doku (bir kez üretilir); tuvalin ax / ay alanı görüntünün dayanak noktası olur */
  tex(name, make) {
    if (!this.textures.exists(name)) {
      const cv = make();
      this.textures.addCanvas(name, cv);
      this.anchor[name] = [cv.ax !== undefined ? cv.ax / cv.width : 0.5, cv.ay !== undefined ? cv.ay / cv.height : 1];
    }
    return name;
  }
  /** Dayanak noktasıyla görüntü */
  img(name) {
    const im = this.add.image(0, 0, name);
    const a = this.anchor[name];
    if (a) im.setOrigin(a[0], a[1]);
    return im;
  }
  /** Sprite sayfası karesi; boy = ekrandaki boy, round: ortadan */
  sprite(kind, size, round = false) {
    const sheet = kind === 'hero' ? 'hero' : 'items';
    const im = this.add.image(0, 0, this.textures.exists(sheet) ? sheet : '__DEFAULT');
    im.setOrigin(0.5, round ? 0.5 : SHEETS[sheet].base / SHEETS[sheet].cell);
    im.setScale(size / UNIT);
    return im;
  }

  layout() {
    const w = this.scale.width;
    this.cx = w * 0.45;
    this.cy = 440;
    this.sea.setSize(w, 720);
    this.tint.setSize(w, 720);
  }

  /** Dünya -> ekran */
  sx(u, v) {
    return this.cx + K * (u - this.cu - (v - this.cv));
  }
  sy(u, v, z = 0) {
    return this.cy - S * (u - this.cu + (v - this.cv)) - z;
  }

  // ---------- oyun akışı ----------
  start() {
    this.score = 0;
    this.lives = C.lives;
    this.stage = 1;
    this.subs = C.subs;
    this.nextLife = C.extraLifeEvery;
    this.used = false; // reklamla devam hakkı kullanıldı mı
    this.beginStage();
  }
  next() {
    this.stage++;
    this.beginStage();
  }
  /** Ödüllü reklamla devam: can bittiyse 1 can, aboneler bittiyse 3 abone */
  continueGame() {
    this.used = true;
    if (this.overWhy === 'subs') {
      this.subs = 3;
      this.next();
      return;
    }
    this.lives = 1;
    this.respawn();
    this.mode('intro');
    this.timer = 1;
  }

  beginStage() {
    const s = (this.spec = stageSpec(this.stage));
    const th = s.theme;
    this.theme = th;
    this.clearAll();
    // dokular (tema başına bir kez)
    const tn = s.themeNo;
    for (const kind of ['house', 'park', 'pier']) this.tex(`g${tn}${kind}`, () => lotGround(th, kind, tn));
    this.tex('bush' + tn, () => bushTex(th));
    this.tex('tree' + tn, () => treeTex(th));
    this.backInt = Number(backColor(th).match(/\d+/g).reduce((a, n) => a * 256 + Number(n), 0));
    const tc = th.tint ? th.tint.match(/[\d.]+/g).map(Number) : null;
    if (tc) this.tint.setFillStyle(Phaser.Display.Color.GetColor(tc[0], tc[1], tc[2]), tc[3]);
    else this.tint.setFillStyle(0xffffff, 0);
    // arsa düzeni: -1..1 park, evler, park, iskele, bitiş
    const H = s.houses;
    this.lots = [];
    this.houses = [];
    this.firstLot = -1;
    const addLot = (i, kind) => {
      const lot = { i, u: i * L, kind, house: null };
      lot.img = this.keep(this.img(`g${tn}${kind}`).setDepth(-1e5));
      this.lots.push(lot);
      return lot;
    };
    for (let i = -1; i < 2; i++) addLot(i, 'park');
    const subIdx = new Set();
    const nSubs = Math.min(this.subs, H);
    while (subIdx.size < nSubs) subIdx.add(Math.floor(Math.random() * H));
    for (let h = 0; h < H; h++) {
      const lot = addLot(2 + h, 'house');
      const sub = subIdx.has(h);
      const col = (h * 3 + this.stage) % HOUSE_COLORS.length,
        varn = (h + this.stage) % 2;
      const tname = this.tex(`h${col}${sub ? 1 : 0}${varn}`, () => houseTex(col, sub, varn));
      const u0 = lot.u + G.houseU;
      const house = {
        no: h, lot, sub, u0, u1: u0 + G.houseW, delivered: null, lostWindow: false, broken: [false, false], checked: false,
        img: this.keep(this.img(tname).setDepth(dep(u0 + G.houseW, G.front + 1))),
      };
      lot.house = house;
      this.houses.push(house);
      house.mailbox = this.ent('mailbox', u0 + G.mailU, G.mailV, sub ? 'mail1' : 'mail0', { house });
      this.decorate(lot, h);
    }
    this.pierU = (3 + H) * L;
    addLot(2 + H, 'park');
    for (let k = 0; k < C.pierLots + 2; k++) {
      const lot = addLot(3 + H + k, 'pier');
      if (k < C.pierLots) this.pierLot(lot, k);
    }
    this.finishU = (3 + H + C.pierLots) * L + 40;
    this.finish = this.keep(this.img('finish').setDepth(1000));
    // park ağaçları
    for (const lot of this.lots)
      if (lot.kind === 'park') {
        this.ent('tree', lot.u + 90, rand(110, 170), 'tree' + tn);
        this.ent('tree', lot.u + 300, rand(250, 330), 'tree' + tn);
        this.ent('bush', lot.u + 220, rand(90, 120), 'bush' + tn);
      }
    this.ents.sort((a, b) => a.u - b.u);
    this.papers = C.papers;
    this.delivered = 0;
    this.targets = 0;
    this.pierDone = false;
    this.onPier = false;
    this.livesAtStart = this.lives;
    this.respawn(true);
    this.mode('intro');
    this.timer = this.stage === 1 && !this.hooks.save.data.seenTips ? 7 : 2.2;
    this.hooks.audio.play('bell');
  }

  keep(o) {
    this.world.push(o);
    return o;
  }
  /** Dünya nesnesi */
  ent(kind, u, v, tex, extra = {}) {
    const e = { kind, u, v, z: 0, alive: true, r: SOLID[kind] || 0, ...extra };
    if (tex) {
      e.img = this.keep(this.img(tex));
      if (FLAT.has(kind)) e.flat = true;
    }
    this.ents.push(e);
    return e;
  }
  spriteEnt(kind, u, v, sheetKind, frame, size, round, extra = {}) {
    const e = this.ent(kind, u, v, null, extra);
    e.img = this.keep(this.sprite(sheetKind, size, round).setFrame(frame));
    e.size = size;
    e.shadow = this.keep(this.img('shadow').setScale(size / 70, size / 90));
    return e;
  }

  /** Ev arsasına engeller, düşmanlar ve toplanacaklar */
  decorate(lot, h) {
    const s = this.spec,
      tn = s.themeNo,
      u0 = lot.u;
    const taken = [{ u: u0 + G.houseU + G.mailU, v: G.mailV }];
    const free = (u, v, d = 70) => taken.every((t) => Math.hypot(t.u - u, t.v - v) > d);
    const place = (fn) => {
      for (let k = 0; k < 12; k++) {
        const r = fn();
        if (free(r.u, r.v)) {
          taken.push(r);
          return r;
        }
      }
      return null;
    };
    const early = h < 1; // ilk ev rahat
    let n = early ? 0 : Math.floor(s.statics + Math.random());
    while (n-- > 0) {
      const kind = pick(['crate', 'manhole', 'puddle', 'hydrant', 'lamp', 'tree', 'crate', 'puddle']);
      let r;
      if (kind === 'hydrant') r = place(() => ({ u: u0 + rand(20, 380), v: 22 }));
      else if (kind === 'lamp') r = place(() => ({ u: u0 + rand(20, 380), v: 6 }));
      else if (kind === 'tree')
        r = place(() => {
          const u = u0 + pick([rand(10, 70), rand(G.houseU + 20, G.houseU + 90), rand(G.houseU + 150, G.houseU + 225), rand(330, 390)]);
          return { u, v: rand(120, 170) };
        });
      else r = place(() => ({ u: u0 + rand(20, 380), v: rand(-230, -50) }));
      if (!r) continue;
      if (kind === 'tree') this.ent('tree', r.u, r.v, 'tree' + tn);
      else this.ent(kind, r.u, r.v, kind);
    }
    if (h > 0 && Math.random() < s.hedges) for (const v of [104, 142, 180]) this.ent('bush', u0 + 6, v, 'bush' + tn);
    if (!early) {
      if (Math.random() < s.pirates) {
        const r = place(() => ({ u: u0 + rand(100, 380), v: pick([rand(-220, -60), rand(10, 45)]) }));
        if (r) this.spriteEnt('pirate', r.u, r.v, 'items', F.pirate.walk[0], SIZE.pirate, false, { walk: rand(40, 70) });
      }
      if (Math.random() < s.crabs) this.ent('crab', u0 + rand(60, 360), -255, 'crab0', { dir: 1, speed: rand(70, 110) });
      if (Math.random() < s.barrels) {
        const e = this.spriteEnt('barrel', u0 + rand(40, 360), 150, 'items', F.barrel, SIZE.barrel, true);
        e.z = SIZE.barrel / 2;
      }
      if (Math.random() < s.balls) {
        const e = this.spriteEnt('ball', u0 + rand(40, 360), rand(-220, -60), 'items', F.ball, SIZE.ball, true);
        e.z = SIZE.ball / 2;
      }
      if (Math.random() < s.gulls) this.spriteEnt('gull', u0 + rand(0, 400), 0, 'items', F.gull.fly, SIZE.gull, true, { wait: true });
    }
    // toplanacaklar
    if (h % 3 === 1) {
      const r = place(() => ({ u: u0 + rand(40, 360), v: rand(-200, -40) }));
      if (r) this.ent('bundle', r.u, r.v, 'bundle');
    }
    if (h === Math.floor(this.spec.houses / 2)) {
      const r = place(() => ({ u: u0 + rand(40, 360), v: rand(-200, -40) }));
      if (r) this.pickup('spinach', r.u, r.v);
    }
    if (Math.random() < 0.3) {
      const r = place(() => ({ u: u0 + rand(40, 360), v: rand(-230, 30) }));
      if (r) this.pickup('coin', r.u, r.v);
    }
  }
  pickup(kind, u, v) {
    const frame = kind === 'spinach' ? F.spinach : kind === 'coin' ? F.coin : F.buoy;
    const e = this.spriteEnt(kind, u, v, 'items', frame, SIZE[kind], false);
    if (kind === 'spinach') e.glow = this.keep(this.add.image(0, 0, 'glowG').setBlendMode(Phaser.BlendModes.ADD).setScale(0.6));
    return e;
  }
  /** İskele arsası: hedef direkleri, birkaç sandık, altın çapalar */
  pierLot(lot, k) {
    const u0 = lot.u;
    const t = this.ent('target', u0 + 200, 150, 'pole', { hitR: 30 });
    t.buoy = this.keep(this.sprite('items', SIZE.buoy, true).setFrame(F.buoy));
    if (k > 0 && k % 2 === 0) this.ent('crate', u0 + rand(60, 340), rand(-200, 60), 'crate');
    for (let j = 0; j < 3; j++) this.pickup('coin', u0 + 80 + j * 90, -120 + Math.sin(j + k) * 80);
    if (this.spec.buoy && k === 2) this.pickup('buoy', u0 + 330, -150);
  }

  mode(s) {
    this.state = s;
    this.hooks.ui(s);
  }

  clearAll() {
    for (const o of this.world) o.destroy();
    for (const p of this.papersFly) p.img.destroy(), p.shadow.destroy();
    for (const f of this.fx) f.img.destroy();
    this.world = [];
    this.ents = [];
    this.papersFly = [];
    this.fx = [];
  }

  respawn(fresh = false) {
    if (fresh) this.p = { u: 160, v: -110 };
    const p = this.p;
    Object.assign(p, {
      speed: fresh ? 0 : C.speed.slow,
      phase: 0,
      safe: fresh ? 0 : C.safeTime,
      power: 0,
      cd: 0,
      throwT: 0,
      crashT: 0,
      tumble: 0,
    });
    p.v = Math.max(G.minV, Math.min(this.onPier ? 150 : G.maxV, p.v));
    this.cu = p.u + 110;
    this.cv = 10;
    this.hero.setFrame(F.hero.ride).setScale(SIZE.ride / UNIT).setRotation(-0.1).setAlpha(1);
    this.bike.setRotation(0).setAlpha(1);
  }

  addScore(n, u, v, z = 60, color) {
    if (!n) return;
    this.score += n;
    this.hooks.save.setHiScore(this.score);
    this.popup('+' + n, u, v, z, color);
    if (this.score >= this.nextLife) {
      this.nextLife += C.extraLifeEvery;
      this.lives++;
      this.hooks.audio.play('life');
      this.popup(this.hooks.t('extraLife'), this.p.u, this.p.v, 150, '#9dffb0');
    }
  }
  popup(text, u, v, z = 60, color = '#ffe27a') {
    const img = this.add
      .text(0, 0, text, { fontFamily: 'Lilita, Arial', fontSize: '32px', color, stroke: '#0a1835', strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(2e4);
    this.fx.push({ img, u, v, z, vz: 60, life: 1.1, t: 0, text: true });
  }

  // ---------- döngü ----------
  update(_, delta) {
    const dt = Math.min(0.05, delta / 1000);
    if (['play', 'intro', 'dying', 'clearing'].includes(this.state)) this.tick(dt);
    if (this.spec) this.draw(dt);
  }

  tick(dt) {
    const p = this.p;
    const inp = this.hooks.input;
    if (this.state === 'intro') {
      this.timer -= dt;
      if (inp.take() === 'th') this.timer = 0;
      if (this.timer <= 0) {
        this.hooks.save.data.seenTips = true;
        this.hooks.save.touch();
        this.mode('play');
      }
      this.fxTick(dt);
      return;
    }
    if (this.state === 'clearing') {
      this.timer -= dt;
      p.speed = Math.max(0, p.speed - 300 * dt);
      p.u += p.speed * dt;
      this.cu = p.u + 110;
      this.fxTick(dt);
      this.paperTick(dt);
      if (this.timer <= 0) this.mode('clear');
      return;
    }
    if (this.state === 'dying') {
      this.timer -= dt;
      p.crashT += dt;
      this.fxTick(dt);
      this.paperTick(dt);
      if (this.timer <= 0) this.afterCrash();
      return;
    }
    // ---- sürüş ----
    const a = inp.axes();
    const sp = C.speed;
    const base = this.onPier ? sp.base + 30 : this.spec.speed;
    let want = a.f >= 0 ? base + a.f * (sp.fast - base) : base + a.f * (base - sp.slow);
    if (this.inPuddle) want *= 0.55;
    p.speed += Math.sign(want - p.speed) * Math.min(Math.abs(want - p.speed), (want > p.speed ? 380 : 620) * dt);
    if (p.power > 0) p.speed = Math.max(p.speed, want * 1.15);
    p.u += p.speed * dt;
    p.v += a.l * sp.side * dt;
    p.v = Math.max(G.minV, Math.min(this.onPier ? 150 : G.maxV, p.v));
    p.phase += (p.speed * dt) / 22;
    p.safe = Math.max(0, p.safe - dt);
    p.cd = Math.max(0, p.cd - dt);
    p.throwT = Math.max(0, p.throwT - dt);
    if (p.power > 0) {
      p.power -= dt;
      if (p.power <= 0) this.hooks.audio.play('wobble', 0.4);
    }
    this.cu = p.u + 110;
    // ---- atış ----
    let act;
    while ((act = inp.take())) if (act === 'th') this.throwPaper();
    // ---- iskele / bitiş ----
    if (!this.onPier && p.u > this.pierU) {
      this.onPier = true;
      this.popup(this.hooks.t('pier'), p.u + 120, p.v, 170, '#9fe3ff');
      this.hooks.audio.play('bell');
    }
    if (p.u >= this.finishU) {
      this.pierDone = true;
      this.addScore(C.scores.pierEnd, p.u, p.v, 140, '#9dffb0');
      this.beginClear();
      return;
    }
    this.progress = Math.min(1, p.u / this.finishU);
    this.entTick(dt);
    this.paperTick(dt);
    this.houseCheck();
    this.fxTick(dt);
  }

  // ---------- gazete ----------
  throwPaper() {
    const p = this.p;
    if (p.cd > 0) return;
    if (this.papers <= 0) {
      if (!this.noPaperAt || performance.now() - this.noPaperAt > 1200) {
        this.noPaperAt = performance.now();
        this.popup(this.hooks.t('noPapers'), p.u, p.v, 130, '#ff9a8a');
        this.hooks.audio.play('wobble', 0.5);
      }
      return;
    }
    this.papers--;
    p.cd = C.throwCd;
    p.throwT = 0.16;
    const P = C.paper,
      boost = p.power > 0 ? 1.25 : 1;
    const paper = {
      u: p.u + 6, v: p.v + 8, z: P.z,
      vu: p.speed * 0.9 + P.vu, vv: P.vv * boost, vz: P.vz,
      rot: 0, done: false,
      img: this.add.image(0, 0, 'paper'),
      shadow: this.add.image(0, 0, 'shadow').setScale(0.5, 0.4),
    };
    this.papersFly.push(paper);
    this.hooks.audio.play('whoosh', 0.7);
  }

  paperTick(dt) {
    const P = C.paper;
    for (const q of this.papersFly) {
      if (q.done) continue;
      const pu = q.u,
        pv = q.v;
      q.u += q.vu * dt;
      q.v += q.vv * dt;
      q.z += q.vz * dt;
      q.vz -= P.g * dt;
      q.rot += 13 * dt;
      // posta kutuları ve vurulabilenler
      for (const e of this.ents) {
        if (!e.alive || Math.abs(e.u - q.u) > 60) continue;
        if (e.kind === 'mailbox' && q.z < 92 && this.segHit(pu, pv, q, e, 24)) {
          this.mailHit(q, e);
          break;
        }
        if (HIT.has(e.kind) && !e.down && !e.hitDone && this.segHit(pu, pv, q, e, e.hitR || e.r + 14) && q.z < this.height(e) + 10) {
          this.knock(e, q);
          break;
        }
      }
      if (q.done) continue;
      // cephe
      if (q.v >= G.front && pv < G.front) {
        const h = this.houseAt(q.u);
        if (h && q.u >= h.u0 - 10 && q.u <= h.u1 + 10 && q.z < G.houseH + G.roofH) {
          this.facadeHit(q, h);
          continue;
        }
      }
      // yere iniş
      if (q.z <= 0) this.land(q);
    }
    this.papersFly = this.papersFly.filter((q) => {
      if (q.done) {
        q.img.destroy();
        q.shadow.destroy();
      }
      return !q.done;
    });
  }
  /** Bu karede gazetenin yolu e'nin r yakınından geçti mi (u-v düzleminde) */
  segHit(pu, pv, q, e, r) {
    const du = q.u - pu,
      dv = q.v - pv,
      L2 = du * du + dv * dv || 1;
    const t = Math.max(0, Math.min(1, ((e.u - pu) * du + (e.v - pv) * dv) / L2));
    return Math.hypot(pu + du * t - e.u, pv + dv * t - e.v) < r;
  }
  height(e) {
    return { pirate: 90, gull: e.z + 22, crab: 26, target: 120 }[e.kind] || 50;
  }
  houseAt(u) {
    const i = Math.floor(u / L) - 2;
    return this.houses[i] || null;
  }

  mailHit(q, e) {
    q.done = true;
    const h = e.house,
      sc = C.scores,
      t = this.hooks.t;
    if (h.sub && !h.delivered) {
      h.delivered = 'mail';
      this.delivered++;
      this.addScore(sc.mail, e.u, e.v, 100, '#9dffb0');
      this.popup(t('pMail'), e.u, e.v, 140, '#ffffff');
      this.hooks.audio.play('treat');
      this.sparkle(e.u, e.v, 70, 0xfff3a0, 10);
    } else {
      if (!h.sub && !e.hit) {
        e.hit = true;
        this.addScore(sc.mailbox, e.u, e.v, 100);
      }
      this.hooks.audio.play('squash', 0.6);
      this.debris(e.u, e.v, 66, 0xf4f1e8, 5);
    }
    e.shake = 0.35;
  }

  facadeHit(q, h) {
    const lu = q.u - h.u0,
      t = this.hooks.t,
      sc = C.scores;
    const [z1, z2] = G.winZ;
    let w = -1;
    G.wins.forEach(([a, b], i) => {
      if (lu >= a - 4 && lu <= b + 4 && q.z >= z1 - 4 && q.z <= z2 + 4) w = i;
    });
    if (w >= 0 && !h.broken[w]) {
      q.done = true;
      h.broken[w] = true;
      const ov = this.keep(this.img('broken'));
      ov.setDepth(h.img.depth + 0.0005);
      h.overlays = h.overlays || [];
      h.overlays.push({ img: ov, u: h.u0 + G.wins[w][0], z: z1 });
      this.hooks.audio.play('glass');
      this.debris(q.u, G.front - 2, q.z, 0xd8f0ff, 9);
      if (h.sub) {
        h.lostWindow = true;
        this.popup(t('pWindow'), q.u, G.front - 10, q.z + 40, '#ff7a6a');
        this.hooks.audio.play('wobble', 0.6);
      } else this.addScore(sc.window, q.u, G.front - 10, q.z + 30);
      return;
    }
    // duvara / kapıya çarptı: aşağı düşer (abone evinde kapı teslimi)
    if (h.sub && !h.delivered && q.z < G.houseH) {
      h.delivered = 'door';
      this.delivered++;
      this.addScore(sc.door, q.u, G.front - 10, q.z + 30, '#9dffb0');
      this.popup(t('pDoor'), q.u, G.front - 10, q.z + 70, '#ffffff');
      this.hooks.audio.play('gem');
    } else this.hooks.audio.play('squash', 0.4);
    q.v = G.front - 3;
    q.vv = -70;
    q.vu *= 0.25;
    q.vz = Math.min(q.vz, 0);
  }

  land(q) {
    q.done = true;
    const sc = C.scores,
      t = this.hooks.t;
    // denize düştü
    const pier = q.u > this.pierU - 40;
    if (q.v < G.va + 4 || (pier && (q.v > 190 || q.v < -270))) {
      this.splash(q.u, q.v);
      return;
    }
    const h = this.houseAt(q.u);
    if (h && q.v >= G.lawn && q.v < G.front && q.u >= h.lot.u && q.u < h.lot.u + L && h.sub && !h.delivered) {
      h.delivered = 'lawn';
      this.delivered++;
      this.addScore(sc.lawn, q.u, q.v, 40, '#9dffb0');
      this.popup(t('pLawn'), q.u, q.v, 80, '#ffffff');
      this.hooks.audio.play('gem', 0.7, 0.9);
    } else this.hooks.audio.play('pump', 0.25);
    const e = this.ent('paperFlat', q.u, Math.min(q.v, G.front - 4), 'paperFlat');
    e.img.setRotation(Math.random() * 0.6 - 0.3);
  }

  /** Geçilen evlerin teslim kontrolü (kaçırılan aboneye uyarı) */
  houseCheck() {
    const pu = this.p.u;
    for (const h of this.houses) {
      if (h.checked || pu < h.u1 + 300) continue;
      h.checked = true;
      if (h.sub && !h.delivered) {
        this.popup(this.hooks.t('pMissed'), (h.u0 + h.u1) / 2, G.front, 160, '#ff7a6a');
        this.hooks.audio.play('wobble', 0.35);
      }
    }
  }

  // ---------- düşmanlar, engeller, toplanacaklar ----------
  entTick(dt) {
    const p = this.p;
    this.inPuddle = false;
    for (const e of this.ents) {
      if (!e.alive) continue;
      const ahead = e.u - p.u;
      if (ahead > 1300 || ahead < -700) continue;
      if (e.shake) e.shake = Math.max(0, e.shake - dt);
      if (e.down) {
        // devrilen düşman / hedef
        e.dt = (e.dt || 0) + dt;
        e.z += e.vz * dt;
        e.vz -= 900 * dt;
        e.u += (e.vu || 0) * dt;
        e.v += (e.vv || 0) * dt;
        if (e.dt > 1.1) this.kill(e);
        continue;
      }
      switch (e.kind) {
        case 'pirate':
          if (ahead < 950) {
            e.u -= e.walk * dt;
            e.anim = (e.anim || 0) + dt * 5;
            e.img.setFrame(F.pirate.walk[Math.floor(e.anim) % 2]);
          }
          break;
        case 'crab':
          if (ahead < 800) {
            e.v += e.dir * e.speed * dt;
            if (e.v > 40) e.dir = -1;
            if (e.v < -255) e.dir = 1;
            e.anim = (e.anim || 0) + dt * 8;
            e.img.setTexture('crab' + (Math.floor(e.anim) % 2));
          }
          break;
        case 'barrel':
          if (ahead < 540) {
            e.v -= 200 * dt;
            e.spin = (e.spin || 0) - 7 * dt;
            if (e.v < G.va - 10) {
              this.splash(e.u, e.v);
              this.kill(e);
              continue;
            }
          }
          break;
        case 'ball':
          if (ahead < 1050) {
            e.u -= 150 * dt;
            e.spin = (e.spin || 0) - 4 * dt;
          }
          break;
        case 'gull':
          if (e.wait) {
            if (ahead < 950) {
              e.wait = false;
              e.v = p.v + rand(-20, 20);
              e.z = 170;
              this.hooks.audio.play('warp', 0.35);
            } else continue;
          }
          e.u -= 230 * dt;
          e.z = Math.max(26, Math.min(170, 26 + Math.max(0, ahead - 60) * 0.35 + Math.max(0, -ahead) * 0.6));
          break;
        case 'puddle':
          if (Math.abs(e.u - p.u) < 34 && Math.abs(e.v - p.v) < 20 && !this.onPierGap) {
            this.inPuddle = true;
            if (Math.random() < 0.3) this.debris(p.u - 10, p.v, 4, 0x9ccff0, 1);
          }
          continue;
        case 'spinach':
        case 'coin':
        case 'buoy':
        case 'bundle':
          if (Math.abs(ahead) < 30 && Math.abs(e.v - p.v) < 30) this.collect(e);
          continue;
      }
      // çarpışma
      if (e.r && Math.abs(e.u - p.u) < 50 && dist(e, p) < e.r + 16 && (e.kind !== 'gull' || e.z < 60)) this.bump(e);
      if (this.state !== 'play') return;
    }
  }

  collect(e) {
    const sc = C.scores,
      p = this.p,
      a = this.hooks.audio;
    if (e.kind === 'coin') {
      this.addScore(sc.coin, e.u, e.v, 50);
      a.play('treat', 0.8);
    } else if (e.kind === 'bundle') {
      this.papers = Math.min(C.maxPapers, this.papers + C.bundle);
      this.addScore(sc.bundle, e.u, e.v, 40);
      this.popup('+' + C.bundle + ' 📰', e.u, e.v, 90, '#ffffff');
      a.play('gem');
    } else if (e.kind === 'spinach') {
      p.power = C.power;
      this.addScore(sc.spinach, e.u, e.v, 60);
      a.play('pickup');
      this.sparkle(e.u, e.v, 40, 0x9dff8a, 14);
    } else if (e.kind === 'buoy') {
      this.lives++;
      this.popup(this.hooks.t('extraLife'), e.u, e.v, 90, '#9dffb0');
      a.play('life');
    }
    this.sparkle(e.u, e.v, 30, 0xfff3a0, 6);
    this.kill(e);
  }

  /** Popeye bir şeye çarptı */
  bump(e) {
    const p = this.p;
    if (p.power > 0) {
      if (SMASH.has(e.kind)) {
        this.addScore(C.scores.smash, e.u, e.v, 60);
        this.hooks.audio.play('crash', 0.8);
        this.debris(e.u, e.v, 30, 0xc08a4a, 8);
        if (['pirate', 'crab', 'gull'].includes(e.kind)) this.knock(e, null, true);
        else this.kill(e);
      }
      return;
    }
    if (p.safe > 0) return;
    this.crash(e);
  }

  /** Gazete ya da ıspanaklı Popeye düşmana vurdu */
  knock(e, q, silent = false) {
    if (q) q.done = true;
    const sc = C.scores;
    if (e.kind === 'target') {
      e.hitDone = true;
      e.buoyFly = true;
      this.targets++;
      this.addScore(sc.target, e.u, e.v, 120, '#9dffb0');
      this.hooks.audio.play('crash', 0.7);
      this.sparkle(e.u, e.v, 110, 0xffffff, 10);
      return;
    }
    e.down = true;
    e.vz = 420;
    e.vu = rand(120, 220);
    e.vv = 160;
    e.r = 0;
    if (e.kind === 'pirate') e.img.setFrame(F.pirate.fall);
    if (!silent) {
      this.addScore(sc[e.kind] || 100, e.u, e.v, 90);
      this.hooks.audio.play('squash');
    }
  }

  kill(e) {
    e.alive = false;
    for (const k of ['img', 'shadow', 'glow', 'buoy']) if (e[k]) e[k].setVisible(false);
  }

  crash(e) {
    const p = this.p;
    this.mode('dying');
    this.timer = C.deathPause;
    p.crashT = 0;
    p.speed = 0;
    this.hooks.audio.play('die');
    this.hooks.audio.play('crash', 0.7);
    if (e && ['pirate', 'crab', 'barrel', 'ball', 'gull'].includes(e.kind)) e.killAfter = true;
    this.crashedInto = e;
    // gazeteler saçılır
    for (let i = 0; i < 4; i++) this.debris(p.u, p.v, 40, 0xf4f1e8, 1, true);
  }
  afterCrash() {
    const e = this.crashedInto;
    if (e && e.killAfter) this.kill(e);
    this.crashedInto = null;
    if (this.onPier) {
      // iskelede düşmek can götürmez, bonus biter
      this.respawn();
      this.beginClear();
      return;
    }
    this.lives--;
    if (this.lives <= 0) {
      this.overWhy = 'lives';
      this.mode('over');
      return;
    }
    this.respawn();
    this.mode('play');
  }

  beginClear() {
    const sc = C.scores;
    const subs = this.houses.filter((h) => h.sub);
    const lost = subs.filter((h) => !h.delivered || h.lostWindow).length;
    this.result = {
      delivered: subs.filter((h) => h.delivered).length,
      total: subs.length,
      lost,
      perfect: lost === 0 && subs.length > 0,
      targets: this.targets,
      pierDone: this.pierDone,
    };
    let bonus = this.result.delivered * sc.perHouse;
    if (this.result.perfect) bonus += sc.perfect;
    this.clearBonus = bonus;
    this.score += bonus;
    this.hooks.save.setHiScore(this.score);
    this.subs = Math.min(20, this.subs - lost + (this.result.perfect ? 1 : 0));
    this.hero.setFrame(F.hero.win).setScale(SIZE.win / UNIT).setRotation(0);
    this.hooks.audio.play(this.result.perfect ? 'victory' : 'clear');
    if (this.subs <= 0) {
      this.overWhy = 'subs';
      this.mode('over');
      return;
    }
    this.mode('clearing');
    this.timer = 1.6;
  }

  // ---------- efektler ----------
  sparkle(u, v, z, color, n) {
    for (let i = 0; i < n; i++) {
      const img = this.add.circle(0, 0, 3 + Math.random() * 3, color).setDepth(1.5e4);
      this.fx.push({ img, u, v, z, vu: rand(-120, 120), vv: rand(-120, 120), vz: rand(120, 320), life: 0.7, t: 0, g: 500 });
    }
  }
  debris(u, v, z, color, n, paper = false) {
    for (let i = 0; i < n; i++) {
      const img = paper
        ? this.add.image(0, 0, 'paper').setScale(0.7).setDepth(1.5e4)
        : this.add.rectangle(0, 0, 4 + Math.random() * 6, 3 + Math.random() * 4, color).setDepth(1.5e4).setAngle(Math.random() * 180);
      this.fx.push({ img, u, v, z, vu: rand(-160, 160), vv: rand(-160, 160), vz: rand(150, 380), life: 0.9, t: 0, g: 900, spin: rand(-8, 8) });
    }
  }
  splash(u, v) {
    const img = this.add.image(0, 0, 'splash').setDepth(-998);
    this.fx.push({ img, u, v, z: 0, life: 0.6, t: 0, grow: true });
    this.hooks.audio.play('splash', 0.6);
  }
  fxTick(dt) {
    for (const f of this.fx) {
      f.t += dt;
      if (f.text) {
        f.z += f.vz * dt;
        continue;
      }
      if (f.g) {
        f.u += f.vu * dt;
        f.v += f.vv * dt;
        f.z += f.vz * dt;
        f.vz -= f.g * dt;
        if (f.z < 0) f.z = 0;
        if (f.spin) f.img.rotation += f.spin * dt;
      }
    }
    this.fx = this.fx.filter((f) => {
      if (f.t >= f.life) f.img.destroy();
      return f.t < f.life;
    });
  }

  // ---------- çizim ----------
  draw(dt) {
    const W = this.scale.width;
    const p = this.p;
    if (!p) return;
    const now = this.time.now / 1000;
    // deniz dokusu dünyayla kayar
    this.sea.tilePositionX = K * (this.cu - this.cv);
    this.sea.tilePositionY = -S * (this.cu + this.cv) + now * 6;
    // ev arkası çim (iskele öncesi)
    const g = this.backG;
    g.clear();
    g.fillStyle(this.backInt, 1);
    const ua = this.lots[0].u - 2000,
      ub = this.pierU - L * 0.0;
    g.fillPoints(
      [
        { x: this.sx(ua, G.vb - 2), y: this.sy(ua, G.vb - 2) },
        { x: this.sx(ub, G.vb - 2), y: this.sy(ub, G.vb - 2) },
        { x: this.sx(ub, 5000), y: this.sy(ub, 5000) },
        { x: this.sx(ua, 5000), y: this.sy(ua, 5000) },
      ],
      true,
    );
    const vis = (x, y, m = 260) => x > -m && x < W + m && y > -m && y < 720 + m * 1.6;
    // arsalar
    for (const lot of this.lots) {
      const x = this.sx(lot.u, 0),
        y = this.sy(lot.u, 0);
      const on = x > -1100 && x < W + 500 && y > -400 && y < 1300;
      lot.img.setVisible(on);
      if (on) lot.img.setPosition(x, y);
      const h = lot.house;
      if (h) {
        const hx = this.sx(h.u0, G.front),
          hy = this.sy(h.u0, G.front);
        const hon = hx > -500 && hx < W + 200 && hy > -100 && hy < 1100;
        h.img.setVisible(hon);
        if (hon) h.img.setPosition(hx, hy);
        if (h.overlays) for (const o of h.overlays) o.img.setVisible(hon).setPosition(this.sx(o.u, G.front), this.sy(o.u, G.front, o.z));
      }
    }
    // bitiş kemeri
    this.finish.setPosition(this.sx(this.finishU, 0), this.sy(this.finishU, 0));
    this.finish.setVisible(vis(this.finish.x, this.finish.y, 600));
    // nesneler
    for (const e of this.ents) {
      if (!e.alive || !e.img) continue;
      const x = this.sx(e.u, e.v),
        y = this.sy(e.u, e.v);
      const on = vis(x, y) && !e.wait;
      e.img.setVisible(on);
      if (e.shadow) e.shadow.setVisible(on && e.kind !== 'target');
      if (e.glow) e.glow.setVisible(on);
      if (e.buoy) e.buoy.setVisible(on);
      if (!on) continue;
      const d = dep(e.u, e.v);
      if (e.flat) {
        e.img.setPosition(x, y).setDepth(-1000 + d);
        continue;
      }
      let z = e.z;
      if (['coin', 'spinach', 'buoy', 'bundle'].includes(e.kind)) z = 8 + Math.sin(now * 4 + e.u) * 5;
      const sh = e.shake ? Math.sin(e.shake * 60) * 3 : 0;
      e.img.setPosition(x + sh, y - z).setDepth(d);
      if (e.spin !== undefined) e.img.setRotation(e.spin);
      if (e.kind === 'gull') e.img.setFlipX(true);
      if (e.down && e.kind !== 'target') e.img.setRotation((e.img.rotation || 0) + dt * 8).setAlpha(Math.max(0, 1 - e.dt));
      if (e.shadow) e.shadow.setPosition(x, y).setDepth(-999 + d);
      if (e.glow) e.glow.setPosition(x, y - z - 18).setDepth(d - 0.001).setAlpha(0.6 + Math.sin(now * 6) * 0.3);
      if (e.buoy) {
        if (e.buoyFly) {
          e.bz = (e.bz || 0) + dt;
          e.buoy.setPosition(x - e.bz * 90, y - 92 - e.bz * 160 + e.bz * e.bz * 420).setRotation(e.bz * 6).setDepth(d + 0.001);
          if (e.bz > 1.2) e.buoy.setVisible(false);
        } else e.buoy.setPosition(x, y - 100 + Math.sin(now * 3 + e.u) * 2).setDepth(d + 0.001);
      }
    }
    // gazeteler
    for (const q of this.papersFly) {
      const x = this.sx(q.u, q.v),
        y = this.sy(q.u, q.v);
      q.img.setPosition(x, y - q.z).setRotation(q.rot).setDepth(dep(q.u, q.v) + 0.002);
      q.shadow.setPosition(x, y).setDepth(-999 + dep(q.u, q.v));
    }
    // efektler
    for (const f of this.fx) {
      const x = this.sx(f.u, f.v),
        y = this.sy(f.u, f.v, f.z);
      f.img.setPosition(x, y);
      const k = f.t / f.life;
      if (f.text) f.img.setAlpha(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      else if (f.grow) f.img.setScale(0.6 + k).setAlpha(1 - k);
      else f.img.setAlpha(1 - k * k);
    }
    this.drawHero(now, dt);
  }

  drawHero(now, dt) {
    const p = this.p;
    const x = this.sx(p.u, p.v),
      y = this.sy(p.u, p.v);
    const d = dep(p.u, p.v);
    this.pShadow.setPosition(x, y).setDepth(-998 + d);
    const blink = p.safe > 0 && Math.floor(now * 12) % 2 === 0;
    if (this.state === 'dying') {
      const t = p.crashT;
      this.bike.setTexture('bike0').setPosition(x + t * 40, y - Math.max(0, 60 * t - 90 * t * t)).setRotation(t * 5).setDepth(d);
      const fly = Math.min(1, t / 0.6);
      if (t < 0.6) {
        this.hero.setFrame(F.hero.fall).setScale(SIZE.fall / UNIT);
        this.hero.setPosition(x + fly * 60, y - 40 - Math.sin(fly * Math.PI) * 70).setRotation(fly * 1.2);
      } else this.hero.setFrame(F.hero.dizzy).setScale(SIZE.fall / UNIT).setPosition(x + 60, y).setRotation(0);
      this.hero.setDepth(d + 0.002).setAlpha(1);
      this.glow.setVisible(false);
      return;
    }
    if (this.state === 'clearing') {
      this.bike.setTexture('bike0').setPosition(x - 30, y + 6).setRotation(0).setDepth(d);
      this.hero.setPosition(x + 14, y + 4).setRotation(0).setDepth(d + 0.002);
      this.glow.setVisible(false);
      return;
    }
    const ph = Math.floor(p.phase) % 4;
    this.bike.setTexture('bike' + ph).setPosition(x, y).setRotation(0).setDepth(d).setAlpha(blink ? 0.35 : 1);
    const bob = ph % 2 ? 1.5 : 0;
    const lean = -0.1 + (p.throwT > 0 ? -0.25 * (p.throwT / 0.16) : 0);
    this.hero
      .setFrame(F.hero.ride)
      .setScale(SIZE.ride / UNIT)
      .setPosition(x - 6 * K, y + 6 * S - 22 - bob)
      .setRotation(lean)
      .setDepth(d + 0.002)
      .setAlpha(blink ? 0.35 : 1);
    this.glow
      .setVisible(p.power > 0)
      .setPosition(x, y - 50)
      .setDepth(d - 0.001)
      .setAlpha(p.power < 1.5 ? (Math.floor(now * 10) % 2 ? 0.9 : 0.3) : 0.8);
  }
}
