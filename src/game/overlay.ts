// A flat canvas above the 3D view: car timers, edge arrows, the throw line, score pops, rain and the touch stick.
import { C } from "./palette.ts";
import { DEPOT } from "./town.ts";
import type { Scene } from "./scene.ts";
import type { Sim } from "./sim.ts";

export const CANVAS_FONT = '"Grandstander", "Trebuchet MS", sans-serif';
export interface Pop { text: string; x: number; y: number; z: number; age: number; tone: "good" | "bad" }
export interface Stick { ox: number; oy: number; x: number; y: number }
/** Screen areas the interface covers. Markers move out of them. */
export interface Box { left: number; top: number; right: number; bottom: number }

/** A placed marker: where it is, and the way its pointer points, or null without one. */
interface Mark { x: number; y: number; a: number | null }
/** The disc and the pointer of a marker, as circles. */
const discs = (m: Mark) => (m.a === null ? [{ x: m.x, y: m.y, r: 22 }] : [{ x: m.x, y: m.y, r: 22 }, { x: m.x + Math.cos(m.a) * 25, y: m.y + Math.sin(m.a) * 25, r: 11 }]);
const touching = (m: Mark, n: Mark) => discs(m).some((p) => discs(n).some((q) => Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r));

export class Overlay {
  pops: Pop[] = [];
  private g: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private ratio = 1;
  private drops = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: 0.7 + Math.random() * 0.6 }));

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d")!;
  }

  resize(w: number, h: number) {
    this.ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.ratio);
    this.canvas.height = Math.round(h * this.ratio);
  }

  draw(sim: Sim, scene: Scene, dt: number, o: { playing: boolean; reduced: boolean; stick: Stick | null; covered: Box[]; time: number }) {
    const { g } = this;
    const w = scene.width, h = scene.height;
    g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.lineCap = "round";
    g.lineJoin = "round";
    if (!o.reduced) this.rain(w, h, dt, sim.stage);
    if (o.playing) {
      this.aim(sim, scene, o.time);
      this.markers(sim, scene, o.covered, o.time);
      this.engine(sim, scene);
      if (o.stick) this.stick(o.stick);
    }
    this.pop(scene, dt, o.reduced);
  }

  private rain(w: number, h: number, dt: number, stage: number) {
    const { g } = this;
    const n = Math.min(this.drops.length, 22 + stage * 8);
    g.strokeStyle = "rgba(255,255,255,0.34)";
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const d = this.drops[i];
      d.y += dt * 1.7 * d.s; d.x -= dt * 0.22 * d.s;
      if (d.y > 1.05) { d.y = -0.05; d.x = Math.random() * 1.2; }
      g.moveTo(d.x * w, d.y * h);
      g.lineTo(d.x * w - 3 * d.s, d.y * h + 22 * d.s);
    }
    g.stroke();
  }

  private label(text: string, x: number, y: number, size: number, fill: string, stroke: string = C.ink) {
    const { g } = this;
    g.font = `800 ${size}px ${CANVAS_FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = size * 0.3;
    g.strokeStyle = stroke;
    g.strokeText(text, x, y);
    g.fillStyle = fill;
    g.fillText(text, x, y);
  }

  private aim(sim: Sim, scene: Scene, time: number) {
    const c = sim.target();
    if (!c || sim.chain.length >= 3) return;
    const { g } = this;
    const a = scene.project(sim.truck.x, scene.carHeight(sim, sim.truck) + 1.6, sim.truck.z);
    const b = scene.project(c.x, scene.carHeight(sim, c) + 0.8, c.z);
    // A throw that takes all the rope ends the round, so it is not offered in yellow.
    const cost = sim.cost(c), ok = cost < sim.rope;
    g.setLineDash([9, 9]);
    g.lineDashOffset = -time * 26;
    g.lineWidth = 7; g.strokeStyle = C.ink;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.lineWidth = 3.5; g.strokeStyle = ok ? C.action : C.paper;
    g.stroke();
    g.setLineDash([]);
    // The label sits beside the line, on its upper side.
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, side = dx < 0 ? -1 : 1;
    this.label(ok ? `${cost} m` : cost === sim.rope ? "Last rope" : "Too far", (a.x + b.x) / 2 + (dy / len) * side * (ok ? 28 : 46), (a.y + b.y) / 2 - (dx / len) * side * 20, 18, ok ? C.paper : "#ffb3a7");
  }

  private markers(sim: Sim, scene: Scene, covered: Box[], time: number) {
    const w = scene.width, h = scene.height;
    const pad = 28;
    const spot = (px: number, py: number) => {
      let x = Math.min(w - pad, Math.max(pad, px));
      let y = Math.min(h - pad, Math.max(pad, py));
      for (const b of covered) {
        const l = b.left - pad, r = b.right + pad, t = b.top - pad, m = b.bottom + pad;
        if (x <= l || x >= r || y <= t || y >= m) continue;
        // Leave by the nearest side that is still on screen.
        const ways = [{ x: l, y }, { x: r, y }, { x, y: t }, { x, y: m }].filter((p) => p.x >= pad && p.x <= w - pad && p.y >= pad && p.y <= h - pad);
        ways.sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y));
        // Prefer a side that does not land under another part of the interface.
        const free = ways.find((p) => !covered.some((o) => o !== b && p.x > o.left - pad && p.x < o.right + pad && p.y > o.top - pad && p.y < o.bottom + pad));
        const go = free ?? ways[0];
        if (go) ({ x, y } = go);
      }
      return { x, y, off: Math.hypot(px - x, py - y) > 26, a: Math.atan2(py - y, px - x) };
    };
    // Every marker keeps its own space. One that would cover another moves along its edge to the next free place.
    const placed: Mark[] = [];
    const under = (x: number, y: number) => covered.some((b) => x > b.left - pad && x < b.right + pad && y > b.top - pad && y < b.bottom + pad);
    const settle = (px: number, py: number, s: { x: number; y: number; a: number }): Mark => {
      const at = (x: number, y: number): Mark => ({ x, y, a: Math.atan2(py - y, px - x) });
      const free = (m: Mark) => !placed.some((n) => touching(m, n));
      let mark = at(s.x, s.y);
      if (!free(mark)) {
        const upright = Math.abs(px - s.x) > Math.abs(py - s.y);
        search: for (const vertical of [upright, !upright]) {
          for (let d = 2; d < Math.max(w, h); d += 2) {
            for (const k of [d, -d]) {
              const x = vertical ? s.x : s.x + k, y = vertical ? s.y + k : s.y;
              if (x < pad || x > w - pad || y < pad || y > h - pad || under(x, y)) continue;
              const m = at(x, y);
              if (free(m)) { mark = m; break search; }
            }
          }
        }
      }
      placed.push(mark);
      return mark;
    };
    // The garage arrow only matters with a car on the rope.
    if (sim.chain.length) {
      const t = scene.depotTop(sim);
      const p = scene.project(t.x, t.y, t.z);
      const s = spot(p.x, p.y);
      if (s.off) {
        const m = settle(p.x, p.y, s);
        this.garage(m.x, m.y, m.a!);
      } else {
        const q = scene.project(DEPOT.x, sim.town.height(0, 0) + 0.1, DEPOT.z);
        const lift = Math.abs(Math.sin(time * 4)) * 9;
        this.arrowDown(q.x, q.y - 20 - lift);
      }
    }
    const timers = sim.cars.filter((c) => c.state === "stuck" || c.state === "hooked").map((c) => {
      const p = scene.project(c.x, scene.carHeight(sim, c) + 3.5, c.z);
      return { c, p, s: spot(p.x, p.y) };
    });
    // Timers above a car in view stay on it. The ones at the edge fit in around them.
    for (const { c, s } of timers) {
      if (s.off) continue;
      placed.push({ x: s.x, y: s.y, a: null });
      this.timer(s.x, s.y, c.time, c.limit, null, time);
    }
    for (const { c, p, s } of timers) {
      if (!s.off) continue;
      const m = settle(p.x, p.y, s);
      this.timer(m.x, m.y, c.time, c.limit, m.a, time);
    }
  }

  private pointer(x: number, y: number, a: number, r: number, fill: string) {
    const { g } = this;
    g.save();
    g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(r + 12, 0); g.lineTo(r - 3, -10); g.lineTo(r - 3, 10); g.closePath();
    g.fillStyle = fill; g.lineWidth = 5; g.strokeStyle = C.ink; g.stroke(); g.fill();
    g.restore();
  }

  private timer(x: number, y: number, time: number, limit: number, a: number | null, now: number) {
    const { g } = this;
    const late = time < 8;
    const r = late ? 18 + Math.sin(now * 10) * 1.2 : 17;
    const col = late ? C.danger : "#1d7f8c";
    if (a !== null) this.pointer(x, y, a, r + 2, late ? C.danger : C.paper);
    g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2);
    g.fillStyle = C.ink; g.fill();
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = C.paper; g.fill();
    g.beginPath(); g.arc(x, y, r - 2.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, time / limit));
    g.lineWidth = 5; g.strokeStyle = col; g.lineCap = "butt"; g.stroke(); g.lineCap = "round";
    g.font = `800 14px ${CANVAS_FONT}`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = late ? C.danger : C.ink;
    g.fillText(String(Math.max(0, Math.ceil(time))), x, y + 1.5);
  }

  private garage(x: number, y: number, a: number) {
    const { g } = this;
    this.pointer(x, y, a, 21, C.action);
    g.beginPath(); g.arc(x, y, 21, 0, Math.PI * 2);
    g.fillStyle = C.action; g.fill(); g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke();
    g.beginPath(); g.moveTo(x - 11, y - 1); g.lineTo(x, y - 11); g.lineTo(x + 11, y - 1); g.lineTo(x + 8, y - 1);
    g.lineTo(x + 8, y + 9); g.lineTo(x - 8, y + 9); g.lineTo(x - 8, y - 1); g.closePath();
    g.fillStyle = C.ink; g.fill();
    g.fillStyle = C.action; g.fillRect(x - 4, y + 2, 8, 7);
  }

  private arrowDown(x: number, y: number) {
    const { g } = this;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 15, y - 17); g.lineTo(x - 6, y - 17); g.lineTo(x - 6, y - 32);
    g.lineTo(x + 6, y - 32); g.lineTo(x + 6, y - 17); g.lineTo(x + 15, y - 17); g.closePath();
    g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke();
    g.fillStyle = C.paper; g.fill();
  }

  /** Water in the engine, shown on the truck itself while there is any. */
  private engine(sim: Sim, scene: Scene) {
    if (sim.flood < 0.03) return;
    const { g } = this;
    const p = scene.project(sim.truck.x, scene.carHeight(sim, sim.truck) + 3.3, sim.truck.z);
    const w = 54, x = p.x - w / 2, y = p.y - 5;
    g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, 16, 8); g.fillStyle = C.ink; g.fill();
    g.beginPath(); g.roundRect(x, y, w, 10, 5); g.fillStyle = C.paper; g.fill();
    g.beginPath(); g.roundRect(x, y, Math.max(8, w * sim.flood), 10, 5);
    g.fillStyle = sim.flood > 0.6 ? C.danger : C.deep; g.fill();
  }

  private stick(s: Stick) {
    const { g } = this;
    g.beginPath(); g.arc(s.ox, s.oy, 46, 0, Math.PI * 2);
    g.fillStyle = "rgba(29,36,69,0.3)"; g.fill();
    g.lineWidth = 3; g.strokeStyle = C.paper; g.stroke();
    const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), k = d > 40 ? 40 / d : 1;
    g.beginPath(); g.arc(s.ox + dx * k, s.oy + dy * k, 21, 0, Math.PI * 2);
    g.fillStyle = C.paper; g.fill(); g.strokeStyle = C.ink; g.stroke();
  }

  private pop(scene: Scene, dt: number, reduced: boolean) {
    this.pops = this.pops.filter((p) => (p.age += dt) < 1.5);
    for (const p of this.pops) {
      const s = scene.project(p.x, p.y, p.z);
      const grow = reduced ? 1 : Math.min(1, p.age * 7);
      this.g.globalAlpha = Math.min(1, (1.5 - p.age) * 3);
      this.label(p.text, Math.min(scene.width - 70, Math.max(70, s.x)), s.y - (reduced ? 0 : p.age * 34), Math.max(4, 28 * grow), p.tone === "good" ? C.action : "#ffb3a7");
      this.g.globalAlpha = 1;
    }
  }
}
