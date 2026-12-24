// Small modelling kit: coloured parts are merged into one toon mesh plus one ink outline mesh.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { C } from "./palette.ts";

const ramp = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
export const inkMaterial = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });
export const toonWith = (o: THREE.MeshToonMaterialParameters) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });

export interface Place { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number }

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const soft = (w: number, h: number, d: number, r = 0.12) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r1: number, r2: number, h: number, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n);
export const ball = (r: number, detail = 2) => new THREE.IcosahedronGeometry(r, detail);
/** A gable roof: ridge along x. */
export function prism(w: number, h: number, d: number) {
  const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  private shells: THREE.BufferGeometry[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Places every part added inside `fn` relative to a point. */
  at(p: Place, fn: () => void) {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(matrix(p)));
    fn();
    this.stack.pop();
    return this;
  }

  add(source: THREE.BufferGeometry, color: string, p: Place = {}, outline = 0.05) {
    const m = this.stack[this.stack.length - 1].clone().multiply(matrix(p));
    const g = source.index ? source : indexed(source);
    g.deleteAttribute("uv");
    g.applyMatrix4(m);
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    if (outline > 0) {
      const bare = new THREE.BufferGeometry();
      bare.setAttribute("position", g.attributes.position.clone());
      bare.setIndex(g.index!.clone());
      const s = mergeVertices(bare, 1e-3);
      s.computeVertexNormals();
      const pos = s.attributes.position, nor = s.attributes.normal;
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * outline, pos.getY(i) + nor.getY(i) * outline, pos.getZ(i) + nor.getZ(i) * outline);
      s.deleteAttribute("normal");
      this.shells.push(s);
    }
    return this;
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), toon);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (this.shells.length) group.add(new THREE.Mesh(mergeGeometries(this.shells), inkMaterial));
    return group;
  }
}

function indexed(g: THREE.BufferGeometry) {
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return g;
}

function matrix(p: Place) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)),
    new THREE.Vector3(1, 1, 1),
  );
}

export function disposeGroup(group: THREE.Object3D) {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
}
