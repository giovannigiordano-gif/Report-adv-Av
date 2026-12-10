/*!
 * Thinking Orbs for plain JavaScript: a canvas binding that needs no framework.
 * Geometry and tuned presets: "thinking-orbs" by Jakub Antalik, MIT licence
 * https://github.com/Jakubantalik/thinking-orbs
 */
// This file does what the library's own React component does (one shared clock, a pause when the orb is off
// screen or the tab is hidden, a still frame for prefers-reduced-motion, dark/light ink picked from the page) and
// adds two things the component does not have:
//   box  the size on screen, when it is not exactly 64 or 20 px (the tuned drawing is scaled, never redrawn);
//   ink  one colour for the dots (any CSS colour, or "currentColor"), for orbs that sit on a coloured surface.
import { MODE_FRAMES, resolvePreset, paintFrame } from './engine.js';

/** The nine states, in the library's order. */
export const ORB_STATES = ['working', 'searching', 'solving', 'listening', 'connecting', 'weaving', 'composing', 'breathing', 'shaping'];

/** What a screen reader says when no label is given (the library's own words). */
export const ORB_LABELS = {
  working: 'Working…',
  searching: 'Searching…',
  solving: 'Solving…',
  listening: 'Listening…',
  connecting: 'Connecting…',
  weaving: 'Weaving…',
  composing: 'Composing…',
  breathing: 'Thinking…',
  shaping: 'Shaping…',
};

const STILL_AT = 0.6; // the instant shown when nothing may move (the library's representative frame)
const hasDom = typeof window !== 'undefined' && typeof document !== 'undefined';
const media = (query) => (hasDom && window.matchMedia ? window.matchMedia(query) : null);
const reducedMq = media('(prefers-reduced-motion: reduce)');
const darkMq = media('(prefers-color-scheme: dark)');
const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);

const live = new Set(); // every mounted orb
let looks = 0; // goes up whenever the page may have changed its colours
let watching = false;

// One set of listeners for all the orbs of the page, installed with the first one.
function watch() {
  if (watching) return;
  watching = true;
  const each = (fn) => () => live.forEach(fn);
  const onChange = (mq, fn) => {
    if (!mq) return;
    if (mq.addEventListener) mq.addEventListener('change', fn);
    else if (mq.addListener) mq.addListener(fn);
  };
  const relook = () => {
    looks++;
    live.forEach((orb) => orb.poke());
  };
  onChange(reducedMq, each((orb) => orb.restart()));
  onChange(darkMq, relook);
  document.addEventListener('visibilitychange', each((orb) => orb.sync()));
  // a theme switch of the app: a class or data-theme changed somewhere above an orb
  if (window.MutationObserver) {
    new MutationObserver(relook).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'], subtree: true });
  }
  // the zoom, or a window moved to a screen with another pixel density
  let fitting = 0;
  window.addEventListener('resize', () => {
    if (fitting) return;
    fitting = requestAnimationFrame(() => {
      fitting = 0;
      live.forEach((orb) => orb.fit());
    });
  });
}

// data-theme="dark|light" or a "dark" / "light" class on an ancestor (the Tailwind and shadcn convention).
function ancestorTheme(el) {
  let node = el;
  while (node) {
    if (node.getAttribute) {
      const attr = node.getAttribute('data-theme');
      if (attr === 'dark') return true;
      if (attr === 'light') return false;
      if (node.classList.contains('dark')) return true;
      if (node.classList.contains('light')) return false;
    }
    // out of a shadow tree through its host
    node = node.parentElement || (node.getRootNode && node.getRootNode().host) || null;
  }
  return null;
}

// One colour for every dot: what the library says with a shade of grey is said here with transparency, so the
// same drawing sits on any surface. On pure white or pure black the result is the library's own picture.
function paintInk(ctx, frame, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  for (let i = 0; i < frame.lines.length; i++) {
    const l = frame.lines[i];
    ctx.globalAlpha = clamp01((1 - clamp01(l.white)) * (l.a == null ? 1 : l.a));
    ctx.lineWidth = l.w;
    ctx.beginPath();
    ctx.moveTo(l.x1, l.y1);
    ctx.lineTo(l.x2, l.y2);
    ctx.stroke();
  }
  for (let i = 0; i < frame.dots.length; i++) {
    const d = frame.dots[i];
    ctx.globalAlpha = clamp01((1 - clamp01(d.white)) * (d.a == null ? 1 : d.a));
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Put an orb on the page.
 *
 * @param {Element|string} target A <canvas> to draw on, or any element (or its selector) to append a canvas to.
 * @param {object} [options]
 * @param {string}  [options.state='working'] One of ORB_STATES.
 * @param {64|20}   [options.size=64]   The tuned drawing: 64 (avatar scale) or 20 (inline scale). Two designs, not a zoom.
 * @param {number}  [options.box]       Size on screen in CSS px, when it is not `size` itself.
 * @param {'auto'|'dark'|'light'} [options.theme='auto'] dark = light dots for a dark surface. Ignored when `ink` is set.
 * @param {string}  [options.ink]       A CSS colour for the dots, or 'currentColor' (follows the text colour).
 * @param {number}  [options.speed=1]   Multiplier on the preset's own speed.
 * @param {boolean} [options.paused=false] Hold the current frame.
 * @param {boolean} [options.still=false]  Show the representative still frame, as with reduced motion.
 * @param {string|false} [options.label] Accessible name. false or '' = decorative (hidden from screen readers).
 * @param {Element} [options.themeFrom] Where the search for the theme starts (default: the canvas).
 * @returns {{canvas: HTMLCanvasElement, update: Function, pause: Function, play: Function, refresh: Function, destroy: Function}|null}
 */
export function mountOrb(target, options) {
  if (!hasDom) return null; // on a server there is nothing to draw on
  const host = typeof target === 'string' ? document.querySelector(target) : target;
  if (!host) return null;
  const given = host.tagName === 'CANVAS';
  const canvas = given ? host : document.createElement('canvas');
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return null;

  const o = { state: 'working', size: 64, box: 0, theme: 'auto', ink: '', speed: 1, paused: false, still: false, label: undefined, themeFrom: null };
  let preset = null;
  let draw = null;
  let dpr = 1;
  let dark = true;
  let color = '';
  let followsText = false;
  let seen = -1;
  let ticks = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let frozen = null;
  let dead = false;
  let io = null;

  const now = () => (performance.now() / 1000) * preset.speed * o.speed;
  const still = () => o.still || !!(reducedMq && reducedMq.matches);

  // The colours the orb is drawn with: read from the page, so that a change of theme is followed.
  const look = () => {
    seen = looks;
    followsText = false;
    if (o.ink) {
      followsText = /^currentcolor$/i.test(o.ink);
      // (a canvas that is not in the page yet has no colour to read: it is read again when it shows up)
      color = followsText ? getComputedStyle(canvas).color || color : o.ink;
      if (color) return;
    }
    color = '';
    if (o.theme === 'dark') dark = true;
    else if (o.theme === 'light') dark = false;
    else {
      const fromTree = ancestorTheme(o.themeFrom || canvas);
      dark = fromTree === null ? !darkMq || darkMq.matches : fromTree;
    }
  };

  const paintAt = (t) => {
    const k = (o.box / o.size) * dpr;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, o.size, o.size);
    const frame = draw(o.size, t, preset.opts);
    if (color) paintInk(ctx, frame, color);
    else paintFrame(ctx, frame, dark);
  };

  // The frame for this instant, whatever the orb is doing.
  const paintNow = () => paintAt(still() ? STILL_AT : frozen !== null ? frozen : now());

  const loop = () => {
    raf = 0;
    if (!running) return;
    // a text colour can change without any signal (a hover, a state of the button): looked at twice a second
    if (seen !== looks || (followsText && ++ticks % 30 === 0)) look();
    paintAt(now());
    raf = requestAnimationFrame(loop);
  };

  const sync = () => {
    const should = !dead && !o.paused && !still() && visible && document.visibilityState !== 'hidden';
    if (should && !running) {
      running = true;
      cancelAnimationFrame(raf); // a single redraw may be waiting: the loop takes its place
      raf = requestAnimationFrame(loop);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const restart = () => {
    if (dead) return;
    paintNow(); // one frame at once, even when the orb may not run
    sync();
  };

  const fit = () => {
    if (dead) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(o.box * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
      paintNow();
    }
  };

  const apply = (next) => {
    if (next) {
      Object.keys(o).forEach((key) => {
        if (!(key in next)) return;
        // undefined leaves an option as it is, except the label, where it means «the default words»
        if (next[key] !== undefined || key === 'label') o[key] = next[key];
      });
    }
    if (ORB_STATES.indexOf(o.state) < 0) o.state = 'working';
    o.size = Number(o.size) === 20 ? 20 : 64;
    o.box = Number(o.box) > 0 ? Number(o.box) : o.size;
    o.speed = Number.isFinite(Number(o.speed)) && Number(o.speed) >= 0 ? Number(o.speed) : 1;
    o.theme = o.theme === 'dark' || o.theme === 'light' ? o.theme : 'auto';
    o.ink = typeof o.ink === 'string' ? o.ink.trim() : '';
    o.paused = !!o.paused;
    o.still = !!o.still;

    preset = resolvePreset(o.state, o.size);
    draw = MODE_FRAMES[preset.mode];
    frozen = o.paused ? (frozen === null ? now() : frozen) : null;

    canvas.style.width = `${o.box}px`;
    canvas.style.height = `${o.box}px`;
    if (o.label === false || o.label === '') {
      canvas.setAttribute('aria-hidden', 'true');
      canvas.removeAttribute('role');
      canvas.removeAttribute('aria-label');
    } else {
      canvas.removeAttribute('aria-hidden');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', o.label || ORB_LABELS[o.state]);
    }
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(o.box * dpr));
    if (canvas.width !== px) canvas.width = px;
    if (canvas.height !== px) canvas.height = px;
    look();
    restart();
  };

  const self = {
    restart,
    sync,
    fit,
    // The page may have changed its colours. A running orb sees it at its next frame; one that is not running is
    // drawn again, once, and only if its own colours did change (classes change all the time on a lively page).
    poke() {
      if (dead || running || raf || !visible) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (dead || seen === looks) return;
        const before = `${color}|${dark}`;
        look();
        if (before !== `${color}|${dark}`) paintNow();
      });
    },
  };

  const api = {
    canvas,
    /** The options in force. */
    get options() {
      return Object.assign({}, o);
    },
    /** Change any option: the orb keeps its place in time. */
    update(next) {
      if (!dead) apply(next);
      return api;
    },
    pause() {
      return api.update({ paused: true });
    },
    play() {
      return api.update({ paused: false });
    },
    /** Read the colours again (after a change this file cannot see). */
    refresh() {
      if (dead) return api;
      look();
      if (!running) paintNow();
      return api;
    },
    /** Stop, release everything and, if the canvas was made here, take it out of the page. */
    destroy() {
      if (dead) return;
      dead = true;
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      if (io) io.disconnect();
      live.delete(self);
      if (!given && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    },
  };

  if (!given) {
    canvas.style.display = 'block';
    host.appendChild(canvas);
  }
  watch();
  live.add(self);
  apply(options || {});
  if (window.IntersectionObserver) {
    io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      // back on screen: the colours may have changed meanwhile (or could not be read before it was in the page)
      if (visible && (seen !== looks || followsText)) {
        look();
        if (!running) paintNow();
      }
      sync();
    });
    io.observe(canvas);
  }
  return api;
}

/**
 * Register <thinking-orb state="weaving" size="20" ink="currentColor" label="Loading…"></thinking-orb>.
 * Attributes: state, size, box, theme, ink, speed, paused, still, label (label="" = decorative).
 */
export function defineThinkingOrb(tag) {
  const name = tag || 'thinking-orb';
  if (!hasDom || !window.customElements || customElements.get(name)) return;
  const CSS = ':host{display:inline-block;line-height:0;vertical-align:middle}:host([hidden]){display:none}canvas{display:block}';
  let sheet = null;

  class ThinkingOrbElement extends HTMLElement {
    static get observedAttributes() {
      return ['state', 'size', 'box', 'theme', 'ink', 'speed', 'paused', 'still', 'label'];
    }

    connectedCallback() {
      if (!this.shadowRoot) {
        const root = this.attachShadow({ mode: 'open' });
        try {
          sheet = sheet || new CSSStyleSheet();
          if (!sheet.cssRules.length) sheet.replaceSync(CSS);
          root.adoptedStyleSheets = [sheet];
        } catch (e) {
          const style = document.createElement('style');
          style.textContent = CSS;
          root.appendChild(style);
        }
        this._canvas = root.appendChild(document.createElement('canvas'));
      }
      if (!this._orb) this._orb = mountOrb(this._canvas, this._read());
    }

    disconnectedCallback() {
      if (this._orb) this._orb.destroy();
      this._orb = null;
    }

    attributeChangedCallback() {
      if (this._orb) this._orb.update(this._read());
    }

    _read() {
      const get = (n) => this.getAttribute(n);
      const has = (n) => this.hasAttribute(n);
      return {
        state: get('state') || 'working',
        size: Number(get('size')) || 64,
        box: Number(get('box')) || 0,
        theme: get('theme') || 'auto',
        ink: get('ink') || '',
        speed: has('speed') ? Number(get('speed')) : 1,
        paused: has('paused'),
        still: has('still'),
        label: has('label') ? get('label') : undefined,
        themeFrom: this,
      };
    }
  }
  customElements.define(name, ThinkingOrbElement);
}
