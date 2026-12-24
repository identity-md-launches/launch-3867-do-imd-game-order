// The painted ground: streets, kerbs, yards and the drop zone, drawn once per town.
import * as THREE from "three";
import { BLOCKS, DEPOT, PITCH, ROAD, makeRng, type Town } from "./town.ts";
import { C } from "./palette.ts";

/** The texture covers a square from -SPAN to SPAN metres. */
export const SPAN = 46;

export function paintGround(town: Town, px: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const g = canvas.getContext("2d")!;
  const s = px / (SPAN * 2);
  g.scale(s, s);
  g.translate(SPAN, SPAN);
  const rng = makeRng(town.seed + 9);

  // The streets run out under the sea, so the water keeps one colour past the buoys.
  g.fillStyle = C.road;
  g.fillRect(-SPAN, -SPAN, SPAN * 2, SPAN * 2);

  // Lane dashes and crossings.
  const half = (BLOCKS * PITCH) / 2;
  g.fillStyle = C.kerb;
  for (let i = 0; i <= BLOCKS; i++) {
    const a = i * PITCH - half;
    for (let j = 0; j < BLOCKS; j++) {
      const b = j * PITCH - half;
      for (let k = 0; k < 4; k++) {
        const t = b + ROAD / 2 + 1.75 + k * 2;
        g.fillRect(a - 0.1, t, 0.2, 1.1);
        g.fillRect(t, a - 0.1, 1.1, 0.2);
      }
      for (const e of [b + ROAD / 2 + 0.25, b + PITCH - ROAD / 2 - 1.15]) {
        for (let k = 0; k < 5; k++) {
          const o = a - ROAD / 2 + 0.55 + k * 1;
          g.fillRect(o, e, 0.5, 0.9);
          g.fillRect(e, o, 0.9, 0.5);
        }
      }
    }
  }

  const size = PITCH - ROAD;
  const block = (x: number, z: number, w: number, r: number, fill: string, line = 0) => {
    g.beginPath();
    g.roundRect(x - w / 2, z - w / 2, w, w, r);
    g.fillStyle = fill;
    g.fill();
    if (line) { g.lineWidth = line; g.strokeStyle = C.ink; g.stroke(); }
  };
  const mid = (BLOCKS - 1) / 2;
  for (let i = 0; i < BLOCKS; i++) for (let j = 0; j < BLOCKS; j++) {
    const x = (i - mid) * PITCH, z = (j - mid) * PITCH;
    block(x, z, size, 1.3, C.kerb, 0.14);
    if (i === mid && j === mid) continue;
    block(x, z, size - 2, 0.9, C.grass);
    g.fillStyle = C.grassDark;
    for (let k = 0; k < 16; k++) {
      const gx = x + (rng() - 0.5) * (size - 3), gz = z + (rng() - 0.5) * (size - 3);
      g.beginPath();
      g.ellipse(gx, gz, 0.28, 0.12, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (const p of town.parks) {
    g.lineWidth = 1.1;
    g.strokeStyle = C.kerb;
    g.beginPath();
    g.moveTo(p.x - p.w / 2, p.z); g.lineTo(p.x + p.w / 2, p.z);
    g.moveTo(p.x, p.z - p.d / 2); g.lineTo(p.x, p.z + p.d / 2);
    g.stroke();
    g.beginPath(); g.arc(p.x, p.z, 1.7, 0, Math.PI * 2);
    g.fillStyle = C.kerb; g.fill();
    for (let k = 0; k < 14; k++) {
      const a = rng() * Math.PI * 2;
      g.beginPath();
      g.arc(p.x + Math.cos(a) * (2.1 + rng() * 1.6), p.z + Math.sin(a) * (2.1 + rng() * 1.6), 0.16, 0, Math.PI * 2);
      g.fillStyle = C.walls[k % 6];
      g.fill();
    }
  }

  // Garage lot and drop zone.
  block(0, 0, size - 0.6, 0.9, "#a7abc6");
  g.beginPath(); g.arc(DEPOT.x, DEPOT.z, DEPOT.r - 1.15, 0, Math.PI * 2);
  g.fillStyle = C.action; g.fill();
  g.lineWidth = 0.18; g.strokeStyle = C.ink; g.stroke();
  g.beginPath(); g.arc(DEPOT.x, DEPOT.z, DEPOT.r - 1.65, 0, Math.PI * 2);
  g.setLineDash([0.9, 0.6]); g.lineWidth = 0.2; g.stroke(); g.setLineDash([]);
  g.fillStyle = C.ink;
  g.beginPath();
  g.moveTo(0, -0.9); g.lineTo(1.7, 1.1); g.lineTo(0.7, 1.1); g.lineTo(0.7, 3.1);
  g.lineTo(-0.7, 3.1); g.lineTo(-0.7, 1.1); g.lineTo(-1.7, 1.1); g.closePath();
  g.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.flipY = false;
  return tex;
}
