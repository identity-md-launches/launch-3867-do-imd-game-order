// The town: a hill with the garage on top and streets running down into the water.
// Pure data and maths, shared by the simulation, the renderer and the tests.

export const PITCH = 16;
export const ROAD = 5.6;
export const BLOCKS = 5;
/** Half the width of the built-up area, road edge to centre. */
export const HALF = (BLOCKS * PITCH + ROAD) / 2;
/** The buoy line. The truck cannot drive past it. */
export const LIMIT = HALF + 1.5;
export const HILL = 6;

export type Rng = () => number;

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Rect { x: number; z: number; w: number; d: number }
export interface Circle { x: number; z: number; r: number }

export type HouseStyle = "gable" | "shop" | "flat";
export interface House extends Rect { style: HouseStyle; h: number; tint: number; face: 1 | -1 }
export interface Tree { x: number; z: number; s: number; kind: 0 | 1 }
export interface Log { x: number; z: number; along: "x" | "z"; len: number }

export interface Town {
  seed: number;
  houses: House[];
  trees: Tree[];
  logs: Log[];
  lamps: { x: number; z: number; dir: number }[];
  parks: Rect[];
  rects: Rect[];
  circles: Circle[];
  height: (x: number, z: number) => number;
}

export const DEPOT = { x: 0, z: 1.3, r: 4.6 };
export const GARAGE: Rect = { x: 0, z: -3.6, w: 8.4, d: 3 };

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function makeTown(seed: number): Town {
  const rng = makeRng(seed);
  // Three slow waves give every round different valleys and ridges.
  const waves = Array.from({ length: 3 }, () => {
    const a = rng() * Math.PI * 2;
    const f = 0.06 + rng() * 0.05;
    return { x: Math.cos(a) * f, z: Math.sin(a) * f, p: rng() * Math.PI * 2 };
  });

  const height = (x: number, z: number) => {
    // A flat top for the garage lot, then a rounded slope.
    const r = Math.max(0, Math.hypot(x, z) - 7);
    let h = HILL * Math.exp(-(r * r) / (2 * 13 * 13));
    let n = 0;
    for (const w of waves) n += Math.sin(x * w.x + z * w.z + w.p);
    h += n * 0.42 * smooth(3, 14, r);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    return Math.max(0.05, h) - 2.6 * smooth(HALF, HALF + 14, edge);
  };

  const houses: House[] = [];
  const trees: Tree[] = [];
  const parks: Rect[] = [];
  const lamps: Town["lamps"] = [];
  const logs: Log[] = [];
  const mid = (BLOCKS - 1) / 2;
  const inner = PITCH - ROAD - 2.2;

  for (let i = 0; i < BLOCKS; i++) {
    for (let j = 0; j < BLOCKS; j++) {
      const cx = (i - mid) * PITCH;
      const cz = (j - mid) * PITCH;
      if (i === mid && j === mid) continue;
      if (rng() < 0.8) lamps.push({ x: cx - inner / 2 - 0.55, z: cz + inner / 2 + 0.55, dir: rng() < 0.5 ? 0 : 1 });
      const roll = rng();
      const tint = () => Math.floor(rng() * 6);
      if (roll < 0.24) {
        parks.push({ x: cx, z: cz, w: inner, d: inner });
        const n = 4 + Math.floor(rng() * 3);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + rng() * 0.5;
          trees.push({ x: cx + Math.cos(a) * 3.1, z: cz + Math.sin(a) * 3.1, s: 0.85 + rng() * 0.4, kind: rng() < 0.6 ? 0 : 1 });
        }
      } else if (roll < 0.66) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          if (rng() < 0.12) {
            trees.push({ x: cx + sx * 2, z: cz + sz * 2, s: 1, kind: 0 });
            continue;
          }
          houses.push({ x: cx + sx * 2.12, z: cz + sz * 2.15, w: 3.3 + rng() * 0.4, d: 3 + rng() * 0.4, h: 1.9 + rng() * 0.8, style: "gable", tint: tint(), face: sz as 1 | -1 });
        }
      } else if (roll < 0.86) {
        houses.push({ x: cx, z: cz - 2.05, w: 7.6, d: 3.4, h: 2.3 + rng() * 0.7, style: "shop", tint: tint(), face: 1 });
        houses.push({ x: cx - 2, z: cz + 2.3, w: 3.4, d: 2.9, h: 1.9 + rng() * 0.6, style: "gable", tint: tint(), face: 1 });
        trees.push({ x: cx + 2.3, z: cz + 2.4, s: 1, kind: rng() < 0.5 ? 0 : 1 });
      } else {
        houses.push({ x: cx, z: cz, w: 5.8, d: 5, h: 3.4 + rng() * 0.6, style: "flat", tint: tint(), face: 1 });
      }
    }
  }

  // Fallen trunks close a few outer streets so no two towns drive the same.
  const taken = new Set<string>();
  for (let tries = 0; logs.length < 5 && tries < 60; tries++) {
    const line = Math.floor(rng() * (BLOCKS + 1));
    const seg = Math.floor(rng() * BLOCKS);
    const alongX = rng() < 0.5;
    const a = line * PITCH - (BLOCKS * PITCH) / 2;
    const b = (seg - mid) * PITCH;
    const x = alongX ? b : a;
    const z = alongX ? a : b;
    if (Math.hypot(x, z) < 18 || logs.some((l) => Math.hypot(l.x - x, l.z - z) < 14)) continue;
    const key = `${alongX}${line}`;
    if (taken.has(key)) continue;
    taken.add(key);
    // The trunk blocks one lane only: the street narrows but never closes.
    const off = (rng() < 0.5 ? -1 : 1) * 1.5;
    logs.push({ x: alongX ? x : x + off, z: alongX ? z + off : z, along: alongX ? "z" : "x", len: 2.6 });
  }

  const rects: Rect[] = [GARAGE, ...houses.map(({ x, z, w, d }) => ({ x, z, w, d }))];
  for (const l of logs) rects.push({ x: l.x, z: l.z, w: l.along === "x" ? l.len : 0.8, d: l.along === "z" ? l.len : 0.8 });
  const circles: Circle[] = trees.map((t) => ({ x: t.x, z: t.z, r: 0.4 }));

  return { seed, houses, trees, logs, lamps, parks, rects, circles, height };
}
