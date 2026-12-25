// ── The street round the farms and the estate ─────────────────────────────
// Set dressing, not mapped London: terraced houses, gardens, trees and cars so
// the two places that take heat stand in a neighbourhood. The roads are drawn by
// Ground.tsx, because they carry on into the city. It must stay behind
// them: lower than a farm, in the city's dull blue, no labels, no data, and
// clear of the line of sight to the farms. One mesh, one draw call.
import { useMemo } from 'react';
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, Euler, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BLOCK, FARM_ANCHORS, STREET_Y } from './network';

const C = {
  path: '#2E4B69', lawn: '#1C3850',
  wall: '#6A94C2', roof: '#3F638C', chimney: '#55799F', pane: '#22364E', lamp: '#C9AF7E',
  tree: '#3C6380', trunk: '#2C4058', car: '#7FA0C2',
};

/** Gable roof: unit length along z, unit span in x, unit height. */
function gable() {
  const a = [-0.5, 0, -0.5], b = [0.5, 0, -0.5], c = [0, 1, -0.5], d = [-0.5, 0, 0.5], e = [0.5, 0, 0.5], f = [0, 1, 0.5];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([a, c, b, d, e, f, a, d, f, a, f, c, b, c, f, b, f, e].flat(), 3));
  g.computeVertexNormals();
  return g;
}

/** Collects coloured, transformed copies of a few shapes into one geometry. */
function kit() {
  const parts: BufferGeometry[] = [];
  const box = new BoxGeometry(1, 1, 1), roof = gable();
  const crown = new IcosahedronGeometry(1, 1), trunk = new CylinderGeometry(1, 1, 1, 5);
  type V = [number, number, number];
  const add = (source: BufferGeometry, hex: string, at: V, size: V, turn = 0, base?: Matrix4) => {
    const g = source.index ? source.toNonIndexed() : source.clone();
    g.deleteAttribute('uv');
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(0, turn, 0)), new Vector3(...size));
    g.applyMatrix4(base ? m.premultiply(base) : m);
    const c = new Color(hex);
    g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    parts.push(g);
  };
  return {
    flat: (hex: string, x0: number, x1: number, z0: number, z1: number, y = 0.004) =>
      add(box, hex, [(x0 + x1) / 2, y / 2, (z0 + z1) / 2], [x1 - x0, y, z1 - z0]),
    tree: (x: number, z: number, s: number, i: number) => {
      add(trunk, C.trunk, [x, 0.13 * s, z], [0.02, 0.26 * s, 0.02]);
      add(crown, C.tree, [x, 0.42 * s, z], [0.2 * s, 0.23 * s, 0.2 * s], i * 1.7);
      add(crown, C.tree, [x + 0.07 * s, 0.33 * s, z + 0.06 * s], [0.14 * s, 0.14 * s, 0.14 * s], i);
    },
    car: (x: number, z: number, turn: number) => {
      add(box, C.car, [x, 0.075, z], [0.54, 0.09, 0.22], turn);
      add(box, C.pane, [x, 0.145, z], [0.3, 0.065, 0.19], turn);
    },
    /** A row of n two-storey houses with a gable roof, long side facing `turn`. */
    terrace: (x: number, z: number, turn: number, n: number, seed: number) => {
      const W = 0.6, D = 0.8, H = 0.54, len = n * W;
      const at = new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
      add(box, C.wall, [0, H / 2, 0], [D, H, len], 0, at);
      add(roof, C.roof, [0, H, 0], [D + 0.06, 0.24, len + 0.04], 0, at);
      for (let i = 0; i < n; i++) {
        const c = (i + 0.5) * W - len / 2;
        add(box, C.chimney, [0, H + 0.21, i * W - len / 2 + 0.05], [0.16, 0.18, 0.09], 0, at);
        for (const s of [-1, 1]) for (const f of [0, 1]) for (const w of [-1, 1]) {
          const lit = (i * 5 + f * 3 + s + w + 2 + seed) % 6 === 0; // one in six
          add(box, lit ? C.lamp : C.pane, [(s * D) / 2, 0.16 + f * 0.25, c + w * 0.15], [0.012, 0.13, 0.11], 0, at);
        }
      }
      for (const e of [-1, 1]) for (const f of [0, 1]) for (const w of [-1, 1])
        add(box, (f + w + e + seed) % 5 === 0 ? C.lamp : C.pane, [w * 0.18, 0.16 + f * 0.25, (e * len) / 2], [0.11, 0.13, 0.012], 0, at);
    },
    done: () => mergeGeometries(parts)!,
  };
}

/** Heading of the main road where it crosses the block (see build-city.py). */
const ROAD_TURN = Math.atan2(0.53, -0.85);

function build() {
  const g = kit();
  g.flat(C.lawn, -0.9, 2.75, BLOCK.z0, -0.95);           // gardens behind the farms
  for (const f of FARM_ANCHORS) {                        // hard standing, and a path to the lane
    g.flat(C.path, f.base[0] - 0.78, f.base[0] + 0.78, -0.62, 0.74);
    g.flat(C.path, f.base[0] - 0.16, f.base[0] + 0.16, 0.74, 2.56);
  }
  g.terrace(-3.86, -2.1, ROAD_TURN, 3, 0);
  g.terrace(1.35, -2.55, Math.PI / 2, 4, 1);
  ([
    [-1.0, -1.7, 0.9], [-0.35, -1.45, 0.8], [2.6, -1.4, 0.85], [0.9, -1.5, 0.75], [-0.6, -2.8, 1],
    [-0.95, 1.7, 0.8], [0.95, 1.7, 0.85], [-2.75, 1.75, 0.8], [2.65, 1.75, 0.8], [0.95, 2.3, 0.7], [-0.95, 2.3, 0.75],
    [-4.85, -1.1, 0.8], [-4.8, -2.9, 0.9],
    [5.42, 2.35, 0.8], [7.15, 2.3, 0.85], [5.42, -0.45, 0.9], [3.75, 2.3, 0.75], [7.2, -2.7, 0.9], [5.4, -2.9, 0.8],
  ] as const).forEach(([x, z, s], i) => g.tree(x, z, s, i));
  g.car(-1.6, 2.68, 0); g.car(0.5, 3.02, 0); g.car(4.6, 2.68, 0); g.car(6.4, 3.02, 0);
  g.car(3.08, -1.9, Math.PI / 2); g.car(3.4, 0.6, Math.PI / 2);
  return g.done();
}

/** The mapped trees of the streets beyond the block, at stand-in sizes. */
export function cityTrees(at: [number, number][]) {
  const g = kit();
  at.forEach(([x, z], i) => g.tree(x, z, 0.8 + 0.4 * (Math.abs(Math.sin(i * 91.7) * 4375.5) % 1), i));
  return g.done();
}

export function Street() {
  const geometry = useMemo(build, []);
  return (
    <mesh geometry={geometry} position={[0, STREET_Y + 0.005, 0]} userData={{ noGlow: true }} raycast={() => null}>
      <meshStandardMaterial vertexColors roughness={0.95} />
    </mesh>
  );
}
