const SOUNDS = 'pump gem pickup treat warp die crash squash wobble clear gameover click life victory harbor'.split(' ');
// Kodla üretilen kısa sesler (dosya gerekmez): atış hışırtısı, cam kırılması, bisiklet zili, suya düşme
function noise(ctx, dur) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = b;
  return s;
}
function env(ctx, out, vol, a, dur) {
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}
const SYNTH = {
  whoosh(ctx, out, vol) {
    const n = noise(ctx, 0.25),
      f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(600, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.2);
    n.connect(f);
    f.connect(env(ctx, out, 0.5 * vol, 0.04, 0.24));
    n.start();
  },
  glass(ctx, out, vol) {
    const n = noise(ctx, 0.5),
      f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 3000;
    n.connect(f);
    f.connect(env(ctx, out, 0.7 * vol, 0.005, 0.45));
    n.start();
    for (let i = 0; i < 6; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 2500 + Math.random() * 3500;
      const g = ctx.createGain(),
        t = ctx.currentTime + 0.03 + Math.random() * 0.3;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.setValueAtTime(0.18 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g);
      g.connect(out);
      o.start(ctx.currentTime);
      o.stop(t + 0.15);
    }
  },
  bell(ctx, out, vol) {
    for (const [d, fq] of [
      [0, 2350],
      [0.16, 2350],
    ]) {
      for (const h of [1, 2.76]) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = fq * h;
        const g = ctx.createGain(),
          t = ctx.currentTime + d;
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.setValueAtTime((h === 1 ? 0.22 : 0.06) * vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(g);
        g.connect(out);
        o.start(ctx.currentTime);
        o.stop(t + 0.55);
      }
    }
  },
  splash(ctx, out, vol) {
    const n = noise(ctx, 0.6),
      f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2200, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.5);
    n.connect(f);
    f.connect(env(ctx, out, 0.6 * vol, 0.02, 0.55));
    n.start();
  },
};
const format = new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.raw = new Map();
    this.buffers = new Map();
    this.track = null;
    this.hidden = false;
  }

  /** Efekt dosyalarını indirir; her dosyada onProgress(0..1) çağrılır */
  async preload(onProgress) {
    let done = 0;
    await Promise.all(
      SOUNDS.map(async (name) => {
        try {
          const res = await fetch(`./assets/audio/${name}.${format}`);
          if (res.ok) this.raw.set(name, await res.arrayBuffer());
        } catch (_) {
          /* ses inemezse oyun sessiz devam eder */
        }
        done++;
        if (onProgress) onProgress(done / SOUNDS.length);
      }),
    );
    if (this.ctx) this._decode();
  }

  _decode() {
    for (const [name, ab] of this.raw) {
      if (this.buffers.has(name)) continue;
      this.buffers.set(name, null);
      try {
        this.ctx.decodeAudioData(
          ab.slice(0),
          (buf) => {
            this.buffers.set(name, buf);
            if (name === 'harbor') this.music(buf);
          },
          () => {},
        );
      } catch (_) {
        /* yok say */
      }
    }
  }

  /** İlk dokunuşta ses motorunu açar */
  unlock() {
    if (this.hidden) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.applyVolumes();
      this._decode();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.sfxGain.gain.value = this.settings.muted ? 0 : 0.9;
    this.musicGain.gain.value = this.settings.muted || this.settings.musicOff ? 0 : 0.29;
  }

  /** 0 = hepsi açık, 1 = müzik kapalı, 2 = hepsi kapalı */
  get soundState() {
    return this.settings.muted ? 2 : this.settings.musicOff ? 1 : 0;
  }

  cycleSound() {
    const s = (this.soundState + 1) % 3;
    this.settings.musicOff = s >= 1;
    this.settings.muted = s === 2;
    this.applyVolumes();
    return s;
  }

  setBackground(hidden) {
    this.hidden = hidden;
    if (!this.ctx) return;
    try {
      if (hidden) this.ctx.suspend();
      else this.ctx.resume();
    } catch (_) {
      /* yok say */
    }
  }

  play(name, vol = 1, rate = 1) {
    if (!this.ctx || this.settings.muted || this.hidden) return;
    if (SYNTH[name]) return SYNTH[name](this.ctx, this.sfxGain, vol);
    const buf = this.buffers.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  music(buf) {
    if (this.track) return;
    const s = (this.track = this.ctx.createBufferSource());
    s.buffer = buf;
    s.loop = true;
    s.connect(this.musicGain);
    s.start();
  }
}
