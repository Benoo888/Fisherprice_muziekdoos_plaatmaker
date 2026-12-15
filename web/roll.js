import { noteName } from '../src/core/player.js';

const GUTTER = 46;
const AXIS = 22;
const LANE = 20;

// Piano-roll style "notenbalk": one lane per playable tone, notes over time, selectable section.
export class Roll {
  constructor(canvas, onSelect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelect = onSelect;
    this.data = null;
    this.zoom = 0;
    this.t0 = 0;
    this.drag = null;
    this.playhead = null;
    this.limitLabel = 'limiet plaat';
    this.onView = null;
    canvas.addEventListener('pointerdown', (e) => this.#down(e));
    canvas.addEventListener('pointermove', (e) => this.#move(e));
    canvas.addEventListener('pointerup', () => (this.drag = null));
    canvas.addEventListener('pointercancel', () => (this.drag = null));
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.data) return;
        e.preventDefault();
        this.setPosition(this.t0 + ((e.deltaX || e.deltaY) / this.pxPerSec) * 1.5);
      },
      { passive: false },
    );
    new ResizeObserver(() => this.draw()).observe(canvas.parentElement);
  }

  // data: { duration, tones, notes (mapped), droppedSet, selection: { start, end, limitEnd } }
  set(data) {
    const fresh = !this.data || this.data.duration !== data.duration;
    this.data = data;
    if (fresh) {
      this.zoom = 0;
      this.t0 = 0;
    }
    this.draw();
  }

  setZoom(percent) {
    const center = this.t0 + this.visibleSeconds / 2;
    this.zoom = percent;
    this.t0 = center - this.visibleSeconds / 2;
    this.draw();
  }

  setPosition(t) {
    this.t0 = t;
    this.draw();
  }

  setPositionFraction(f) {
    this.setPosition(f * this.maxT0);
  }

  get width() {
    return Math.max(300, this.canvas.parentElement.clientWidth);
  }

  get fitPx() {
    return (this.width - GUTTER) / Math.max(1, this.data?.duration ?? 1);
  }

  get pxPerSec() {
    const max = Math.max(this.fitPx, 250);
    return this.fitPx * (max / this.fitPx) ** (this.zoom / 100);
  }

  get visibleSeconds() {
    return (this.width - GUTTER) / this.pxPerSec;
  }

  get maxT0() {
    return Math.max(0, (this.data?.duration ?? 0) - this.visibleSeconds);
  }

  #clampView() {
    this.t0 = Math.min(this.maxT0, Math.max(0, this.t0));
    this.onView?.(this.maxT0 > 0 ? this.t0 / this.maxT0 : 0, this.maxT0 > 0);
  }

  #x(t) {
    return GUTTER + (t - this.t0) * this.pxPerSec;
  }

  #eventT(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = this.t0 + (x - GUTTER) / this.pxPerSec;
    return { x, t: Math.min(this.data.duration, Math.max(0, t)) };
  }

  #down(e) {
    if (!this.data) return;
    this.canvas.setPointerCapture(e.pointerId);
    const { x, t } = this.#eventT(e);
    const sel = this.data.selection;
    if (Math.abs(x - this.#x(sel.start)) < 7) this.drag = { mode: 'start' };
    else if (Math.abs(x - this.#x(sel.end)) < 7) this.drag = { mode: 'end' };
    else this.drag = { mode: 'new', anchor: t, moved: false };
  }

  #move(e) {
    if (!this.data) return;
    const { x, t } = this.#eventT(e);
    const sel = this.data.selection;
    if (!this.drag) {
      const near = Math.abs(x - this.#x(sel.start)) < 7 || Math.abs(x - this.#x(sel.end)) < 7;
      this.canvas.style.cursor = near ? 'ew-resize' : 'crosshair';
      return;
    }
    const d = this.drag;
    if (d.mode === 'start') this.onSelect(Math.min(t, sel.end - 0.1), sel.end);
    else if (d.mode === 'end') this.onSelect(sel.start, Math.max(t, sel.start + 0.1));
    else {
      if (!d.moved && Math.abs(t - d.anchor) * this.pxPerSec < 3) return;
      d.moved = true;
      const lo = Math.min(d.anchor, t);
      this.onSelect(lo, Math.max(d.anchor, t, lo + 0.1));
    }
  }

  draw() {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = this.width;
    const lanes = this.data?.tones.length ?? 16;
    const h = AXIS + lanes * LANE;
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    const g = this.ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!this.data) return;
    this.#clampView();
    const { tones, notes, droppedSet, selection: sel, duration } = this.data;

    g.font = '11px system-ui';
    g.textBaseline = 'middle';
    for (let slot = 0; slot < lanes; slot++) {
      const y = AXIS + (lanes - 1 - slot) * LANE;
      g.fillStyle = slot % 2 ? '#fbf6ea' : '#fffdf7';
      g.fillRect(GUTTER, y, w - GUTTER, LANE);
      g.strokeStyle = '#d8d2c4';
      g.beginPath();
      g.moveTo(GUTTER, y + LANE / 2);
      g.lineTo(w, y + LANE / 2);
      g.stroke();
    }

    g.fillStyle = '#555';
    g.textAlign = 'center';
    const step = [1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * this.pxPerSec >= 60) ?? 300;
    for (let t = Math.ceil(this.t0 / step) * step; t <= Math.min(duration, this.t0 + this.visibleSeconds); t += step) {
      const x = this.#x(t);
      g.fillText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, x, 10);
      g.strokeStyle = '#e3dccb';
      g.beginPath();
      g.moveTo(x, AXIS - 4);
      g.lineTo(x, h);
      g.stroke();
    }

    const x1 = this.#x(sel.start);
    const x2 = this.#x(sel.end);
    const xl = this.#x(sel.limitEnd);
    g.fillStyle = 'rgba(28,126,214,0.13)';
    g.fillRect(x1, AXIS, Math.min(x2, xl) - x1, h - AXIS);
    if (x2 > xl) {
      g.fillStyle = 'rgba(201,42,42,0.22)';
      g.fillRect(xl, AXIS, x2 - xl, h - AXIS);
    }

    g.save();
    g.beginPath();
    g.rect(GUTTER, AXIS, w - GUTTER, h - AXIS);
    g.clip();
    for (const n of notes) {
      const x = this.#x(n.t);
      const width = Math.max(3, (n.d ?? 0.1) * this.pxPerSec);
      if (x > w || x + width < GUTTER) continue;
      const y = AXIS + (lanes - 1 - n.slot) * LANE + 4;
      const inside = n.t >= sel.start && n.t < sel.limitEnd - 1e-9;
      const dropped = droppedSet.has(n);
      g.fillStyle = !inside ? '#c9c4b6' : dropped ? '#adb5bd' : n.exact ? '#1c7ed6' : '#f08c00';
      g.fillRect(x, y, width, LANE - 8);
      if (inside && dropped) {
        g.strokeStyle = '#c92a2a';
        g.strokeRect(x, y, width, LANE - 8);
      }
    }
    g.restore();

    g.strokeStyle = '#1c7ed6';
    g.lineWidth = 2;
    for (const x of [x1, x2]) {
      g.beginPath();
      g.moveTo(x, AXIS);
      g.lineTo(x, h);
      g.stroke();
    }
    g.strokeStyle = '#c92a2a';
    g.setLineDash([6, 4]);
    g.beginPath();
    g.moveTo(xl, AXIS);
    g.lineTo(xl, h);
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 1;
    g.fillStyle = '#c92a2a';
    const flip = xl > w - 80;
    g.textAlign = flip ? 'right' : 'left';
    g.fillText(this.limitLabel, xl + (flip ? -4 : 4), AXIS + 8);

    if (this.playhead !== null) {
      const x = this.#x(this.playhead);
      g.strokeStyle = '#2b2b2b';
      g.beginPath();
      g.moveTo(x, AXIS);
      g.lineTo(x, h);
      g.stroke();
    }

    g.fillStyle = '#f6f1e7';
    g.fillRect(0, 0, GUTTER, h);
    g.fillStyle = '#333';
    g.textAlign = 'right';
    for (let slot = 0; slot < lanes; slot++) {
      g.fillText(noteName(tones[slot]), GUTTER - 6, AXIS + (lanes - 1 - slot) * LANE + LANE / 2);
    }
  }
}
