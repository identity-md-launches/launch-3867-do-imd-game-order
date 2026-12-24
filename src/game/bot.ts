// A plain driver used by the tests to check that rounds can be won points in and always end.
import { DEPOT, PITCH, BLOCKS } from "./town.ts";
import { RULES, type Input, type Sim } from "./sim.ts";

type P = { x: number; z: number };
const N = BLOCKS + 1;
const at = (i: number): P => ({ x: (i % N) * PITCH - 40, z: Math.floor(i / N) * PITCH - 40 });
const near = (p: P) => {
  const c = (v: number) => Math.min(N - 1, Math.max(0, Math.round((v + 40) / PITCH)));
  return c(p.z) * N + c(p.x);
};

function route(sim: Sim, from: P, to: P): P {
  if (Math.hypot(from.x - to.x, from.z - to.z) < 7) return to;
  const s = near(from), g = near(to);
  const cost = Array(N * N).fill(Infinity) as number[];
  const prev = Array(N * N).fill(-1) as number[];
  const open = new Set([s]);
  cost[s] = 0;
  while (open.size) {
    let u = -1;
    for (const o of open) if (u < 0 || cost[o] < cost[u]) u = o;
    open.delete(u);
    if (u === g) break;
    const p = at(u);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = (u % N) + dx, z = Math.floor(u / N) + dz;
      if (x < 0 || z < 0 || x >= N || z >= N) continue;
      const v = z * N + x, q = at(v);
      let w = PITCH;
      for (const t of [0.25, 0.5, 0.75, 1]) if (sim.depth(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t) > RULES.deep) w += 25;
      if (cost[u] + w < cost[v]) { cost[v] = cost[u] + w; prev[v] = u; open.add(v); }
    }
  }
  const path = [g];
  while (path[0] !== s && prev[path[0]] >= 0) path.unshift(prev[path[0]]);
  const first = at(path[0]);
  if (path.length === 1) return Math.hypot(first.x - from.x, first.z - from.z) < 2.5 ? to : first;
  // Skip the first corner once the truck is on the street leading to the second.
  const b = at(path[1]);
  const along = path[1] - path[0] === 1 || path[1] - path[0] === -1 ? Math.abs(from.z - first.z) : Math.abs(from.x - first.x);
  return along < 1.6 ? b : first;
}

/** throwAt: how close, in metres, the driver gets before throwing the hook. */
export function botInput(sim: Sim, throwAt = 5): Input {
  const t = sim.truck;
  let goal: P = { x: DEPOT.x, z: DEPOT.z };
  let hook = false;
  const dry = sim.flood < 0.45;
  const open = sim.cars.filter((c) => c.state === "stuck" && c.time > 6);
  const dist = (p: P) => Math.hypot(p.x - t.x, p.z - t.z);
  open.sort((a, b) => dist(a) - dist(b));
  const wants = dry && (sim.chain.length === 0 || (sim.chain.length < 2 && open[0] && dist(open[0]) < 16));
  const coil = sim.coils.find((c) => dist(c) < 18);
  if (sim.chain.length === 0 && coil && sim.rope < 25 && dry) goal = coil;
  else if (wants && open[0]) {
    goal = open[0];
    const reach = sim.depth(t.x, t.z) > RULES.deep - 0.1 ? RULES.hookRange : throwAt;
    if (dist(goal) < reach && sim.cost(open[0]) <= sim.rope) hook = true;
  }
  const p = route(sim, t, goal);
  const d = dist(p) || 1;
  return { x: (p.x - t.x) / d, z: (p.z - t.z) / d, hook };
}
