// ── The block, and the dark city it was lifted from ──────────────────────
// Block: a slab of street, the strata under it, and a floor at 32 m, seen from
// an open excavation whose walls carry on past it. City: at street level, a
// near-black backdrop that must never compete with the pipes. One scale for
// both (see UNIT_M in network.ts). Context only: never interactive, no data.
// Buildings and roads: (c) OpenStreetMap contributors, ODbL. Built into
// assets/city.bin by scripts/build-city.py.
import { useFrame, useLoader } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BackSide, BufferGeometry, CanvasTexture, DoubleSide, FileLoader, Float32BufferAttribute,
  ShaderMaterial, ShapeUtils, SRGBColorSpace, Vector2,
  MeshLambertMaterial, type MeshStandardMaterial,
  type Group, type Mesh, type MeshBasicMaterial,
} from 'three';
import { useCopy } from '../i18n';
import { ARTERY_X1, ARTERY_Z, BLOCK, CROSS_X, FLOOR_Y, SLAB, STREET_Y, UNIT_M, rowY } from './network';
import { layers, lift } from './layers';
import { cityTrees } from './Street';
import { Layer, Stretch } from './Layer';

const CITY_URL = new URL('../assets/city.bin', import.meta.url).href;
const NO_GLOW = { noGlow: true };
/** Solid ground: drawn black in the glow pass, so light under it stays under it. */
const SOLID = { noGlow: true, solid: true };
const noRaycast = () => null;

/** Thickness of the street slab and of the two plates under it. */
const PLATE = 0.14;
const BASE_Y = FLOOR_Y - PLATE;
const CX = (BLOCK.x0 + BLOCK.x1) / 2, CZ = (BLOCK.z0 + BLOCK.z1) / 2;
const W = BLOCK.x1 - BLOCK.x0, D = BLOCK.z1 - BLOCK.z0;

/** Distance haze: a night blue, the same hue as the buildings. */
const HAZE = /* glsl */ `
  const vec3 HORIZON = vec3(0.010, 0.034, 0.078);
  vec3 haze(vec3 col, float d) { return mix(col, HORIZON, 1.0 - exp(-max(0.0, d - 30.0) / 230.0)); }
`;

/** Few trees are mapped on these streets, so the ones that line the roads where
 *  they leave the block are drawn in. */
const STREET_TREES: [number, number][] = [
  [2.75, -4.0], [3.75, -4.4], [2.8, -5.3], [3.85, -5.8], [2.95, -6.8], [-0.35, -4.0], [-1.9, -3.9], [0.4, -5.1], [-1.2, -5.0], [1.3, -6.2], [-0.3, -6.1],
  [0.9, -3.9], [1.9, -4.7], [5.0, -4.0], [6.4, -4.3], [5.6, -5.0], [8.2, -2.4], [9.1, -1.0], [8.3, 0.4], [10.0, 0.0], [9.4, -3.0], [10.6, -1.6], [9.9, 2.5], [11.4, 1.2],
  [-3.9, -4.1], [-5.0, -4.6], [-3.2, -5.2], [-6.3, -3.9], [-7.4, -4.3],
];

function decode(buffer: ArrayBuffer) {
  const d = new Int16Array(buffer);
  const at = { i: 3 };
  const buildings = readBuildings(d, at, d[0]), roads = readRoads(d, at, d[1]);
  const trees = Array.from({ length: d[2] }, (_, j) => [d[at.i + j * 2] * k, d[at.i + j * 2 + 1] * k] as [number, number]);
  return { buildings, roads, trees: cityTrees([...trees, ...STREET_TREES]) };
}

const k = 0.25 / UNIT_M;
function readBuildings(d: Int16Array, at: { i: number }, nb: number) {
  let i = at.i;
  const pos: number[] = [], nor: number[] = [], wall: number[] = [], info: number[] = [];
  const v = (x: number, y: number, z: number, n: number[], along: number, len: number, top: number, seed: number) => {
    pos.push(x, STREET_Y + y / UNIT_M, z);
    nor.push(n[0], n[1], n[2]);
    wall.push(along, y);
    info.push(len, top, seed);
  };
  for (let b = 0; b < nb; b++) {
    const n = d[i], base = d[i + 1] / 10, kind = d[i + 2], apex = d[i + 3] / 10;
    i += 4;
    const xs: number[] = [], zs: number[] = [], ts: number[] = [];
    for (let p = 0; p < n; p++, i += 3) { xs.push(d[i] * k); zs.push(d[i + 1] * k); ts.push(d[i + 2] / 10); }
    const seed = Math.abs(Math.sin(xs[0] * 12.9 + zs[0] * 78.2) * 43758.5) % 1;
    for (let p = 0; p < n; p++) {
      const q = (p + 1) % n;
      const dx = xs[q] - xs[p], dz = zs[q] - zs[p], l = Math.hypot(dx, dz) || 1, len = l * UNIT_M;
      const nn = [dz / l, 0, -dx / l];
      const a = () => v(xs[p], base, zs[p], nn, 0, len, ts[p], seed), A = () => v(xs[p], ts[p], zs[p], nn, 0, len, ts[p], seed);
      const c = () => v(xs[q], base, zs[q], nn, len, len, ts[q], seed), C = () => v(xs[q], ts[q], zs[q], nn, len, len, ts[q], seed);
      a(); C(); c(); a(); A(); C();
    }
    const cx = xs.reduce((s, x) => s + x, 0) / n, cz = zs.reduce((s, z) => s + z, 0) / n;
    if (kind) {
      const steps = kind === 2 ? 5 : 1;
      const ringAt = (s: number) => kind === 2
        ? [Math.cos((s / steps) * Math.PI / 2), Math.sin((s / steps) * Math.PI / 2)] : [1 - s, s];
      for (let s = 0; s < steps; s++) {
        const [r0, h0] = ringAt(s), [r1, h1] = ringAt(s + 1);
        for (let p = 0; p < n; p++) {
          const q = (p + 1) % n, l = Math.hypot(xs[q] - xs[p], zs[q] - zs[p]) || 1;
          const nn = [(zs[q] - zs[p]) / l, 0.3, -(xs[q] - xs[p]) / l];
          const P = (o: number, r: number, h: number) =>
            v(cx + (xs[o] - cx) * r, ts[o] + (apex - ts[o]) * h, cz + (zs[o] - cz) * r, nn, o === p ? 0 : l * UNIT_M, l * UNIT_M, apex, seed);
          P(p, r0, h0); P(q, r1, h1); P(q, r0, h0); P(p, r0, h0); P(p, r1, h1); P(q, r1, h1);
        }
      }
    } else {
      const contour = xs.map((x, p) => new Vector2(x, zs[p]));
      for (const f of ShapeUtils.triangulateShape(contour, [])) for (const p of f) v(xs[p], ts[p], zs[p], [0, 1, 0], 0, 1, ts[p], seed);
    }
  }
  at.i = i;
  const buildings = new BufferGeometry();
  buildings.setAttribute('position', new Float32BufferAttribute(pos, 3));
  buildings.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  buildings.setAttribute('aWall', new Float32BufferAttribute(wall, 2));
  buildings.setAttribute('aInfo', new Float32BufferAttribute(info, 3));

  return buildings;
}

/** The map cuts one street into several ways. Where exactly two of the same width
 *  meet end to end, they become one line again. */
function joinRoads(lines: { half: number; p: number[][] }[]) {
  const ends = new Map<string, Set<{ half: number; p: number[][] }>>();
  const key = (l: { half: number }, p: number[]) => `${l.half}|${p}`;
  const link = (l: { half: number; p: number[][] }, on: boolean) => {
    for (const p of [l.p[0], l.p[l.p.length - 1]]) {
      const at = ends.get(key(l, p)) ?? new Set();
      if (on) at.add(l); else at.delete(l);
      ends.set(key(l, p), at);
    }
  };
  lines.forEach((l) => link(l, true));
  const done = new Set<{ half: number; p: number[][] }>();
  for (const l of lines) {
    if (done.has(l)) continue;
    for (let turn = 0; turn < 2; turn++) {
      for (;;) {
        const tail = l.p[l.p.length - 1], at = ends.get(key(l, tail))!;
        const next = at.size === 2 ? [...at].find((o) => o !== l) : undefined;
        if (!next || done.has(next)) break;
        link(l, false); link(next, false);
        const add = `${next.p[0]}` === `${tail}` ? next.p : [...next.p].reverse();
        l.p = [...l.p, ...add.slice(1)];
        done.add(next);
        link(l, true);
      }
      l.p = [...l.p].reverse();
    }
  }
  return lines.filter((l) => !done.has(l));
}

function readRoads(d: Int16Array, at: { i: number }, nr: number) {
  let i = at.i;
  const lines: { half: number; p: number[][] }[] = [];
  for (let r = 0; r < nr; r++) {
    const n = d[i], half = d[i + 1];
    i += 2;
    lines.push({ half, p: Array.from({ length: n }, () => { const p = [d[i], d[i + 1]]; i += 2; return p; }) });
  }
  const rp: number[] = [], ra: number[] = [], y = STREET_Y + 0.012;
  for (const line of joinRoads(lines)) {
    const half = line.half * k, w = half * UNIT_M;
    const P = line.p.map(([x, z]) => [x * k, z * k]).filter((p, n, all) => !n || p[0] !== all[n - 1][0] || p[1] !== all[n - 1][1]);
    const side = P.slice(1).map((b, n) => {
      const dx = b[0] - P[n][0], dz = b[1] - P[n][1], l = Math.hypot(dx, dz);
      return { x: dz / l, z: -dx / l, l };
    });
    // Both pieces at a bend share one mitred edge, so no wedge opens between them.
    const edge = (n: number, own: number) => {
      const a = side[n - 1] ?? side[n], b = side[n] ?? side[n - 1];
      const mx = a.x + b.x, mz = a.z + b.z, m = Math.hypot(mx, mz), cos = m / 2;
      return cos < 0.6 ? [side[own].x * half, side[own].z * half] : [(mx / m / cos) * half, (mz / m / cos) * half];
    };
    let along = 0;
    for (let n = 1; n < P.length; n++) {
      const [ax, az] = P[n - 1], [bx, bz] = P[n], [ox, oz] = edge(n - 1, n - 1), [qx, qz] = edge(n, n - 1);
      rp.push(ax + ox, y, az + oz, bx + qx, y, bz + qz, bx - qx, y, bz - qz, ax + ox, y, az + oz, bx - qx, y, bz - qz, ax - ox, y, az - oz);
      const s0 = along, s1 = (along += side[n - 1].l * UNIT_M);
      ra.push(-1, w, s0, -1, w, s1, 1, w, s1, -1, w, s0, 1, w, s1, 1, w, s0);
    }
  }
  at.i = i;
  const roads = new BufferGeometry();
  roads.setAttribute('position', new Float32BufferAttribute(rp, 3));
  roads.setAttribute('aRoad', new Float32BufferAttribute(ra, 3));
  return roads;
}

/** Night buildings with windows and thin light edges. Lamps and edges are held
 *  at about half strength: clearly London, but behind the pipes. */
const buildingMaterial = () => new ShaderMaterial({
  side: DoubleSide,
  uniforms: { uDim: { value: 1 } },
  vertexShader: /* glsl */ `
    attribute vec2 aWall; attribute vec3 aInfo;
    varying vec2 vWall; varying vec3 vInfo; varying vec3 vN; varying float vD;
    void main() {
      vWall = aWall; vInfo = aInfo; vN = normal;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vD = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uDim; varying vec2 vWall; varying vec3 vInfo; varying vec3 vN; varying float vD;
    ${HAZE}
    float h1(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
    void main() {
      float seed = vInfo.z;
      vec3 blue = mix(vec3(0.030, 0.105, 0.27), vec3(0.055, 0.19, 0.44), seed);
      float far = smoothstep(60.0, 220.0, vD);
      vec3 col;
      if (vN.y > 0.9) {
        col = blue * (0.20 + 0.35 * seed);
      } else {
        float lit = 0.55 + 0.45 * abs(vN.x);
        float up = clamp(vWall.y / max(vInfo.y, 1.0), 0.0, 1.0);
        col = blue * lit * (0.10 + 0.42 * up * up);
        // Real proportions: 3.2 m storeys, windows about every 2.4 m.
        vec2 cell = vec2(vWall.x / 2.4, vWall.y / 3.2);
        vec2 f = fract(cell);
        vec2 w = fwidth(cell);
        float sharp = clamp(1.3 - max(w.x, w.y) * 1.6, 0.0, 1.0);
        float on = step(0.60, h1(vec3(floor(cell), floor(seed * 97.0))));
        float win = step(0.28, f.x) * step(f.x, 0.72) * step(0.30, f.y) * step(f.y, 0.80);
        vec3 lamp = mix(vec3(0.30, 0.52, 0.78), vec3(0.85, 0.72, 0.50), step(0.72, h1(vec3(floor(cell).yx, seed))));
        col += 0.5 * lamp * mix(0.055 + 0.05 * far, win * (0.05 + on * 0.60), sharp);
        // Corners and parapet: thin light lines, no wider than a pixel or two.
        float e = min(vWall.x, vInfo.x - vWall.x), ew = fwidth(vWall.x) * 1.2 + 0.05;
        float t = vInfo.y - vWall.y, tw = fwidth(vWall.y) * 1.2 + 0.05;
        float line = max((1.0 - smoothstep(0.0, ew, e)) * 0.45 * (1.0 - 0.6 * far), 1.0 - smoothstep(0.0, tw, t));
        col += vec3(0.10, 0.30, 0.62) * line * 0.42;
        // The skyline has to survive two miles of haze.
        col *= 1.0 + far * 1.3;
      }
      gl_FragColor = vec4(haze(col, vD) * uDim, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** `part` picks which side of the block's edge is drawn: the same roads run
 *  through both, and the block's share rises with the street. */
type Part = 'city' | 'block' | 'floor';
const clip = (part: Part) => (part === 'city' ? DUG : part === 'block' ? OFF_BLOCK : '');

const roadMaterial = (part: Part) => new ShaderMaterial({
  side: DoubleSide,
  vertexShader: `attribute vec3 aRoad; varying vec3 vR; varying vec2 vP; varying float vD;
    void main() { vR = aRoad; vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vR; varying vec2 vP; varying float vD; ${HAZE}
    void main() {
      ${clip(part)}
      float x = abs(vR.x);
      float near = 1.0 - smoothstep(30.0, 70.0, vD);
      vec3 col = mix(vec3(0.0060, 0.0170, 0.0340), vec3(0.0135, 0.0370, 0.0700), near);
      col += mix(vec3(0.0120, 0.0400, 0.0800), vec3(0.0420, 0.1150, 0.2050), near) * smoothstep(0.84, 0.91, x) * (1.0 - smoothstep(0.96, 1.0, x));
      // dashed centre line, on roads wide enough for one, 3 m on and 3 m off
      col += vec3(0.0500, 0.1050, 0.1650) * near * step(3.4, vR.y) * (1.0 - smoothstep(0.025, 0.045, x)) * step(0.5, fract(vR.z / 6.0));
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Nothing of the city is drawn over the excavation. */
const DUG = `if (vP.x < ${BLOCK.x1.toFixed(3)} && vP.y > ${BLOCK.z0.toFixed(3)}) discard;`;
const OFF_BLOCK = `if (vP.x < ${BLOCK.x0.toFixed(3)} || vP.x > ${BLOCK.x1.toFixed(3)} || vP.y < ${BLOCK.z0.toFixed(3)} || vP.y > ${BLOCK.z1.toFixed(3)}) discard;`;

/** Ground of the city, or the floor of the excavation with the block's light on it. */
const groundMaterial = (part: Part) => new ShaderMaterial({
  vertexShader: 'varying float vD; varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying float vD; varying vec2 vP; ${HAZE}
    void main() {
      ${clip(part)}
      float d = length(max(abs(vP - vec2(${CX.toFixed(3)}, ${CZ.toFixed(3)})) - vec2(${(W / 2).toFixed(3)}, ${(D / 2).toFixed(3)}), 0.0));
      vec3 col = ${part === 'floor' ? 'vec3(0.0016, 0.0040, 0.0078)' : 'vec3(0.0040, 0.0105, 0.0210)'} + ${part === 'floor' ? 'vec3(0.016, 0.040, 0.074) * exp(-d * 1.1) + vec3(0.0020, 0.0060, 0.0125) * exp(-d * 0.42)' : 'vec3(0.0045, 0.0150, 0.0320) * exp(-d * 0.16)'};
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

const skyMaterial = () => new ShaderMaterial({
  side: BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; ${HAZE}
    void main() { gl_FragColor = vec4(mix(HORIZON, vec3(0.0013, 0.0030, 0.0065), smoothstep(0.0, 0.20, normalize(vP).y)), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Ground layers, top down. Depths are typical for inner London: made ground,
 *  river gravel, then London Clay, which is what the tube is bored through. */
const earthMaterial = (context = false) => new ShaderMaterial({
  side: DoubleSide, transparent: true,
  uniforms: { uAlpha: { value: 1 }, uLift: { value: 0 } },
  vertexShader: `varying vec3 vW; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform float uAlpha; uniform float uLift; varying vec3 vW; varying vec3 vN;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float stones(vec2 p, float r) { vec2 i = floor(p), f = fract(p) - 0.5; vec2 o = vec2(h2(i), h2(i + 7.3)) * 0.5 - 0.25; return 1.0 - smoothstep(r, r + 0.12, length(f - o)); }
    void main() {
      float s = (abs(vN.z) > 0.5 ? vW.x : vW.z + 40.0) * ${UNIT_M.toFixed(1)};
      float depth = (${STREET_Y.toFixed(3)} - vW.y + uLift) * ${UNIT_M.toFixed(1)};
      float wob = (noise(vec2(s * 0.12, 3.0)) - 0.5) * 1.6;
      float a = smoothstep(3.8, 4.2, depth + wob), b = smoothstep(8.7, 9.3, depth + wob * 1.3);
      vec3 made = vec3(0.060, 0.050, 0.046) * (0.55 + 0.7 * noise(vec2(s, depth) * 1.1)) + 0.035 * stones(vec2(s, depth) * 0.7, 0.10);
      vec3 gravel = vec3(0.082, 0.064, 0.044) * (0.6 + 0.5 * noise(vec2(s, depth) * 2.0)) + vec3(0.075, 0.062, 0.046) * stones(vec2(s, depth * 1.3) * 1.3, 0.22);
      float bed = noise(vec2(s * 0.05, depth * 1.4));
      vec3 clay = vec3(0.022, 0.026, 0.034) * (0.55 + 0.9 * bed) + vec3(0.010, 0.013, 0.018) * smoothstep(0.62, 0.7, noise(vec2(s * 0.03 + 9.0, depth * 0.9)));
      vec3 col = mix(mix(made, gravel, a), clay, b);
      // contact lines between the layers
      col += vec3(0.05, 0.07, 0.09) * (1.0 - smoothstep(0.0, 0.16 + fwidth(depth), abs(depth + wob - 4.0)));
      col += vec3(0.05, 0.07, 0.09) * (1.0 - smoothstep(0.0, 0.16 + fwidth(depth), abs(depth + wob * 1.3 - 9.0)));
      col *= abs(vN.x) > 0.5 ? 0.72 : 1.0;
      col *= 1.0 - 0.45 * smoothstep(27.0, 32.0, depth);   // the corner where wall meets floor
      ${context ? `float away = length(max(vec2(${BLOCK.x0.toFixed(2)} - vW.x, vW.z - ${BLOCK.z1.toFixed(2)}), 0.0));
      col = mix(vec3(0.0040, 0.0105, 0.0210), col * 0.42, exp(-away * 0.13));` : ''}
      gl_FragColor = vec4(col, uAlpha);
      #include <colorspace_fragment>
    }`,
});

/** Top of a plate, lit by the tunnels above it. The light is one neutral tone:
 *  pipe hue means temperature, and the ground has none. */
const plateMaterial = () => new ShaderMaterial({
  transparent: true,
  uniforms: { uAlpha: { value: 1 }, uPool: { value: 1 } },
  vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `
    uniform float uAlpha; uniform float uPool; varying vec2 vP;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
    float pool(float d, float h) { return h * h / (d * d + h * h); }
    void main() {
      vec2 p = vP;
      vec3 col = vec3(0.018, 0.025, 0.036) * (0.75 + 0.35 * noise(p * vec2(0.9, 2.6)) + 0.2 * noise(p * 9.0));
      float light = 0.0;
      ${ARTERY_Z.map((z) => `light += pool(seg(p, vec2(${BLOCK.x0.toFixed(2)}, ${z.toFixed(2)}), vec2(${(z === 0 ? ARTERY_X1 : BLOCK.x1).toFixed(2)}, ${z.toFixed(2)})), ${(rowY(z) - FLOOR_Y).toFixed(3)});`).join(' ')}
      ${CROSS_X.map((x) => `light += 0.8 * pool(seg(p, vec2(${x.toFixed(2)}, ${ARTERY_Z[0].toFixed(2)}), vec2(${x.toFixed(2)}, ${ARTERY_Z[2].toFixed(2)})), 0.6);`).join(' ')}
      col += vec3(0.018, 0.050, 0.095) * light * uPool;
      gl_FragColor = vec4(col, uAlpha);
      #include <colorspace_fragment>
    }`,
});

/** Depth scale and layer names, printed on the cut face. */
function useRulerTexture() {
  const { clay } = useCopy().scene;
  const ruler = useMemo(() => {
    const c = document.createElement('canvas');
    const px = 150; // per unit
    const H = 40 / UNIT_M;
    c.width = 2.4 * px;
    c.height = H * px;
    const g = c.getContext('2d')!;
    const y = (m: number) => (m / UNIT_M) * px;
    g.strokeStyle = 'rgba(200,225,245,0.75)';
    g.fillStyle = 'rgba(214,232,248,0.92)';
    g.lineWidth = 2;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    const x = c.width - 12;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, y(32));
    for (let m = 0; m <= 32; m += 2) { g.moveTo(x, y(m)); g.lineTo(x - (m % 10 ? 7 : 14), y(m)); }
    g.stroke();
    g.font = '650 32px "Hanken Grotesk Variable", "PingFang SC", "Microsoft YaHei", sans-serif';
    [10, 20, 30].forEach((m) => g.fillText(`${m} m`, x - 20, y(m)));
    g.font = '550 28px "Hanken Grotesk Variable", "PingFang SC", "Microsoft YaHei", sans-serif';
    g.fillStyle = 'rgba(190,210,228,0.8)';
    g.fillText(clay, x - 20, y(14.5)); // the gravel above it is hidden by the slab's edge
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return { texture: t, w: 2.4, h: H };
  }, [clay]);
  useEffect(() => () => ruler.texture.dispose(), [ruler]);
  return ruler;
}

const EDGE = '#A9BACB';
/** Thin frame round a plate. */
function Rim({ y, color = EDGE, sides = [0, 1, 2, 3] }: { y: number; color?: string; sides?: number[] }) {
  const t = 0.02;
  return (
    <>
      {([[CX, BLOCK.z0, W, t], [CX, BLOCK.z1, W, t], [BLOCK.x0, CZ, t, D], [BLOCK.x1, CZ, t, D]] as const).map(([x, z, w, d], i) => sides.includes(i) && (
        <mesh key={i} position={[x, y, z]} raycast={noRaycast}><boxGeometry args={[w + t, t, d + t]} /><meshBasicMaterial color={color} transparent /></mesh>
      ))}
    </>
  );
}

/** The ruler's wall is seen at a slant, so the print is widened to match. */
const STRETCH = 1.35;
const POSTS = [BLOCK.x0, BLOCK.x1].flatMap((x) => [BLOCK.z0, BLOCK.z1].map((z) => [x, z] as const));

function Block() {
  const m = useMemo(() => ({ wall: earthMaterial(), slab: earthMaterial(), floor: plateMaterial(), deck: plateMaterial(), top: groundMaterial('block'), road: roadMaterial('block') }), []);
  const { roads } = useCity();
  const ruler = useRulerTexture();
  const joined = useRef<Group>(null), walls = useRef<Group>(null), deck = useRef<Group>(null), print = useRef<MeshBasicMaterial>(null), posts = useRef<Group>(null);

  // Opening: the strata between the layers fade, the middle plate appears, and
  // the corner posts stay as faint guides, as in any exploded drawing.
  useFrame(() => {
    const t = layers.open, closed = Math.max(0, 1 - t * 1.8);
    m.wall.uniforms.uAlpha.value = closed;
    m.slab.uniforms.uLift.value = lift('surface');
    m.floor.uniforms.uPool.value = 1 - 0.75 * t;
    m.deck.uniforms.uAlpha.value = t;
    joined.current?.children.forEach((o) => { ((o as Mesh).material as MeshBasicMaterial).opacity = Math.min(1, t * 3); });
    if (print.current) print.current.opacity = closed;
    if (walls.current) walls.current.visible = closed > 0;
    if (deck.current) {
      deck.current.visible = t > 0.01;
      deck.current.traverse((o) => { const x = (o as Mesh).material as MeshStandardMaterial | undefined; if (x?.isMaterial && !(x as any).isShaderMaterial) x.opacity = t; });
    }
    posts.current?.children.forEach((o) => { ((o as Mesh).material as MeshBasicMaterial).opacity = 0.85 - 0.6 * t; });
  });

  const h = STREET_Y - SLAB - FLOOR_Y, mid = FLOOR_Y + h / 2;
  return (
    <>
      <Layer name="surface">
        {/* street slab: paving on top, made ground on its cut sides */}
        <mesh position={[CX, STREET_Y - SLAB / 2, CZ]} material={m.slab} userData={SOLID} raycast={noRaycast}><boxGeometry args={[W, SLAB, D]} /></mesh>
        <mesh position={[CX, STREET_Y + 0.004, CZ]} rotation={[-Math.PI / 2, 0, 0]} material={m.top} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[W, D]} /></mesh>
        <mesh geometry={roads} material={m.road} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
        {/* Only the two cut edges are drawn while the street is still part of the city. */}
        <Rim y={STREET_Y} sides={[1, 2]} />
        <group ref={joined}><Rim y={STREET_Y} sides={[0, 3]} /></group>
        <Rim y={STREET_Y - SLAB} color="#59646F" />
      </Layer>

      <group ref={walls}>
        <mesh position={[CX, mid, BLOCK.z0]} material={m.wall} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[W, h]} /></mesh>
        <mesh position={[BLOCK.x1, mid, CZ]} rotation={[0, -Math.PI / 2, 0]} material={m.wall} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[D, h]} /></mesh>
        <mesh position={[BLOCK.x1 - 0.02, STREET_Y - ruler.h / 2, BLOCK.z1 - (ruler.w * STRETCH) / 2 - 0.1]} rotation={[0, -Math.PI / 2, 0]} scale={[STRETCH, 1, 1]} userData={NO_GLOW} raycast={noRaycast}>
          <planeGeometry args={[ruler.w, ruler.h]} /><meshBasicMaterial ref={print} map={ruler.texture} transparent depthWrite={false} />
        </mesh>
      </group>
      <group ref={posts}>
        {POSTS.map(([x, z], i) => (
          <Stretch key={i} x={x} z={z} y0={FLOOR_Y} from="store" y1={STREET_Y - SLAB} to="surface" radius={0.011}>
            <meshBasicMaterial color={EDGE} transparent />
          </Stretch>
        ))}
      </group>

      <Layer name="tunnels">
        <group ref={deck}>
          <mesh position={[CX, FLOOR_Y + 0.05, CZ]} rotation={[-Math.PI / 2, 0, 0]} material={m.deck} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[W, D]} /></mesh>
          <mesh position={[CX, FLOOR_Y + 0.045 - PLATE / 2, CZ]} userData={SOLID} raycast={noRaycast}><boxGeometry args={[W, PLATE, D]} /><meshStandardMaterial color="#2E3F52" roughness={1} transparent /></mesh>
          <Rim y={FLOOR_Y + 0.05} />
        </group>
      </Layer>

      <Layer name="store">
        <mesh position={[CX, FLOOR_Y, CZ]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[W, D]} /></mesh>
        <mesh position={[CX, FLOOR_Y - 0.004 - PLATE / 2, CZ]} userData={NO_GLOW} raycast={noRaycast}><boxGeometry args={[W, PLATE, D]} /><meshStandardMaterial color="#2E3F52" roughness={1} /></mesh>
        <Rim y={FLOOR_Y} />
      </Layer>
    </>
  );
}

let decoded: { raw: ArrayBuffer; city: ReturnType<typeof decode> } | undefined;
/** The city file, decoded once and shared by the city and the block. */
function useCity() {
  const raw = useLoader(FileLoader, CITY_URL, (l) => l.setResponseType('arraybuffer')) as unknown as ArrayBuffer;
  if (decoded?.raw !== raw) decoded = { raw, city: decode(raw) };
  return decoded.city;
}

function City() {
  const { buildings, roads, trees } = useCity();
  const m = useMemo(() => ({ building: buildingMaterial(), road: roadMaterial('city'), ground: groundMaterial('city'), tree: new MeshLambertMaterial({ vertexColors: true }), sky: skyMaterial() }), []);
  // Open, the plates stand in front of the city, so it steps back a little.
  useFrame(() => { m.building.uniforms.uDim.value = 1 - 0.35 * layers.open; });
  return (
    <group>
      <mesh material={m.sky} userData={NO_GLOW} raycast={noRaycast} renderOrder={4}><sphereGeometry args={[620, 32, 24]} /></mesh>
        <mesh geometry={buildings} material={m.building} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
        <mesh geometry={roads} material={m.road} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
        <mesh geometry={trees} position={[0, STREET_Y, 0]} material={m.tree} userData={NO_GLOW} raycast={noRaycast} />
        <mesh position={[0, STREET_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.ground} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[1160, 1160]} /></mesh>
    </group>
  );
}

/** The hole the block is seen from: two walls of dark earth and a floor. */
const REACH = 90, DEEP = STREET_Y - BASE_Y;
function Excavation() {
  const m = useMemo(() => ({ wall: earthMaterial(true), floor: groundMaterial('floor') }), []);
  return (
    <>
      <mesh position={[BLOCK.x1 + 0.01 - REACH / 2, STREET_Y - DEEP / 2, BLOCK.z0 - 0.02]} material={m.wall} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[REACH, DEEP]} /></mesh>
      <mesh position={[BLOCK.x1 + 0.02, STREET_Y - DEEP / 2, BLOCK.z0 + REACH / 2]} rotation={[0, -Math.PI / 2, 0]} material={m.wall} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[REACH, DEEP]} /></mesh>
      <mesh position={[BLOCK.x1 - REACH / 2, BASE_Y, BLOCK.z0 + REACH / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[REACH, REACH]} /></mesh>
    </>
  );
}

export function Ground() {
  return (<><City /><Excavation /><Block /></>);
}
