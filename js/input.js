// Girdi: dokunmatik yön düğmeleri (↖ evlere, ↘ yola, ↗ hızlan, ↙ yavaşla), atış düğmesi,
// sol yarıda sürükleme kolu (main.js -> stick), sağ yarıya dokunma = atış, klavye.
import { platform } from './platform.js';

const KEYS = {
  ArrowUp: 'up', KeyW: 'up', Numpad8: 'up',
  ArrowDown: 'dn', KeyS: 'dn', Numpad2: 'dn',
  ArrowRight: 'fw', KeyD: 'fw', Numpad6: 'fw',
  ArrowLeft: 'bk', KeyA: 'bk', Numpad4: 'bk',
  Space: 'th', KeyJ: 'th', KeyK: 'th', Enter: 'th',
};

export async function fullscreen() {
  if (platform.isNativeApp()) return;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      screen.orientation?.unlock?.();
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const root = document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      await screen.orientation?.lock?.('landscape');
    }
  } catch {}
}

export class Input {
  /** buttons: { up, dn, fw, bk, th } DOM düğmeleri */
  constructor(buttons, back, unlock) {
    this.buttons = buttons;
    this.queue = [];
    this.held = new Set();
    this.stick = { f: 0, l: 0 }; // sürükleme kolu: f ileri(+)/geri(-), l evlere(+)/yola(-)
    for (const [act, el] of Object.entries(buttons)) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        unlock();
        el.classList.add('pressed');
        if (act === 'th') this.tap('th');
        else this.held.add(act);
      });
      const up = () => {
        el.classList.remove('pressed');
        this.held.delete(act);
      };
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, up);
    }
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.code;
      if (k in KEYS) e.preventDefault();
      if (e.repeat) return;
      unlock();
      if (k === 'KeyO') fullscreen();
      if (k === 'Escape' || k === 'KeyP') back();
      if (k in KEYS) {
        const act = KEYS[k];
        if (act === 'th') this.tap('th');
        else this.held.add(act);
        this.light(act, true);
      }
    });
    window.addEventListener('keyup', (e) => {
      if (!(e.code in KEYS)) return;
      const act = KEYS[e.code];
      this.held.delete(act);
      this.light(act, false);
    });
  }
  light(act, on) {
    const el = this.buttons[act];
    if (el) el.classList.toggle('pressed', on);
  }
  /** Ekseni (-1..1): f = ileri/geri, l = evlere/yola */
  axes() {
    const h = this.held;
    let f = (h.has('fw') ? 1 : 0) - (h.has('bk') ? 1 : 0) + this.stick.f;
    let l = (h.has('up') ? 1 : 0) - (h.has('dn') ? 1 : 0) + this.stick.l;
    return { f: Math.max(-1, Math.min(1, f)), l: Math.max(-1, Math.min(1, l)) };
  }
  tap(act) {
    if (this.queue.length < 2) this.queue.push(act);
  }
  take() {
    return this.queue.length ? this.queue.shift() : null;
  }
  reset() {
    this.queue.length = 0;
    this.held.clear();
    this.stick.f = this.stick.l = 0;
    for (const el of Object.values(this.buttons)) el.classList.remove('pressed');
  }
}
