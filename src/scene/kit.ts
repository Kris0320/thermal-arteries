// ── Model kit ─────────────────────────────────────────────────────────────
// Every model is built from coloured boxes and a few other shapes, then merged
// into one geometry. Detail costs vertices, which are cheap, and not draw
// calls, which on an integrated GPU are not.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Plane, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK } from './network';

type V = [number, number, number];

/** Gable: unit length along z, unit span in x, unit height, base at y 0. */
function gable() {
  const a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], c = [0, 1, -0.5], d = [-0.5, 0, 0.5], e = [0.5, 0, 0.5], f = [0, 1, 0.5];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([a, c, b, d, e, f, a, d, f, a, f, c, b, c, f, b, f, e].flat(), 3));
  g.computeVertexNormals();
  return g;
}

const shapes = {
  box: new BoxGeometry(1, 1, 1),
  gable: gable(),
  crown: new IcosahedronGeometry(1, 1),
  /** The same, far away: a quarter of the triangles. */
  bush: new IcosahedronGeometry(1, 0),
  stick: new CylinderGeometry(1, 1, 1, 3, 1, true),
  post: new CylinderGeometry(1, 1, 1, 5),
  drum: new CylinderGeometry(1, 1, 1, 36),
  dome: new CylinderGeometry(0.62, 1, 1, 36),
};

// Round shading on few faces.
{ const g = shapes.bush; g.setAttribute('normal', g.attributes.position.clone()); g.normalizeNormals(); }

export function kit() {
  const parts: BufferGeometry[] = [];
  const add = (shape: keyof typeof shapes, hex: string, at: V, size: V, turn: number | V = 0, base?: Matrix4) => {
    const source = shapes[shape] as BufferGeometry;
    const g = source.index ? source.toNonIndexed() : source.clone();
    g.deleteAttribute('uv');
    const e = typeof turn === 'number' ? new Euler(0, turn, 0) : new Euler(...turn);
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(e), new Vector3(...size));
    g.applyMatrix4(base ? m.premultiply(base) : m);
    const c = new Color(hex), n = g.attributes.position.count, rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) rgb.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new Float32BufferAttribute(rgb, 3));
    parts.push(g);
  };
  return {
    add,
    box: (hex: string, at: V, size: V, turn: number | V = 0, base?: Matrix4) => add('box', hex, at, size, turn, base),
    done: () => mergeGeometries(parts)!,
  };
}

/** The faces of the block. Trains run through it and are cut off cleanly here. */
export const CUT = [new Plane(new Vector3(1, 0, 0), -BLOCK.x0), new Plane(new Vector3(-1, 0, 0), BLOCK.x1)];

const UP = new Vector3(0, 1, 0);
/** Midpoint / length / rotation for a cylinder spanning two points. */
export function edgeTransform(from: [number, number, number], to: [number, number, number]) {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const dir = new Vector3().subVectors(b, a);
  const length = dir.length();
  const mid = new Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return { mid, length, quaternion };
}
