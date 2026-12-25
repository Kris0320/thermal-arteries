// ── London above, London Clay below ───────────────────────────────────────
// A cutaway: the street and everything on it, then the ground sliced open so
// the tunnels show. Everything is to one scale (see UNIT_M in network.ts).
// Context only: never interactive, carries no data.
// Buildings and roads: (c) OpenStreetMap contributors, ODbL. Built into
// assets/city.bin by scripts/build-city.py.
import { useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import {
  BackSide, BufferGeometry, CylinderGeometry, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, CanvasTexture, DoubleSide, FileLoader, Float32BufferAttribute,
  ShaderMaterial, ShapeUtils, SRGBColorSpace, Vector2, Vector3, Vector4,
  type Material, type WebGLRenderer,
} from 'three';
import { ARTERY_X1, ARTERY_Z, CROSS_X, PIT, STREET_Y, UNIT_M, rowY } from './network';

const CITY_URL = new URL('../assets/city.bin', import.meta.url).href;
const NO_GLOW = { noGlow: true };
const noRaycast = () => null;

/** Distance haze, shared by everything on the surface. */
const HAZE = /* glsl */ `
  const vec3 HORIZON = vec3(0.010, 0.034, 0.078);
  vec3 haze(vec3 col, float d) { return mix(col, HORIZON, 1.0 - exp(-max(0.0, d - 24.0) / 260.0)); }
`;

function decode(buffer: ArrayBuffer) {
  const d = new Int16Array(buffer);
  const [nb, nr, gb, gr, na, nt] = d;
  const at = { i: 6 };
  const buildings = readBuildings(d, at, nb), roads = readRoads(d, at, nr);
  const glass = readBuildings(d, at, gb), glassRoads = readRoads(d, at, gr);
  return { buildings, roads, glass, glassRoads, ...readAreas(d, at, na), trees: readTrees(d, at, nt) };
}

/** Parks, pitches and water: a flat fill per area, and its boundary as a line. */
function readAreas(d: Int16Array, at: { i: number }, na: number) {
  const fp: number[] = [], fk: number[] = [], lp: number[] = [];
  const y = STREET_Y + 0.012;
  for (let a = 0; a < na; a++) {
    const n = d[at.i], kind = d[at.i + 1];
    const pts: Vector2[] = [];
    for (let p = 0; p < n; p++) pts.push(new Vector2(d[at.i + 2 + p * 2] * k, d[at.i + 3 + p * 2] * k));
    at.i += 2 + n * 2;
    for (const f of ShapeUtils.triangulateShape(pts, [])) for (const p of f) { fp.push(pts[p].x, y, pts[p].y); fk.push(kind); }
    pts.forEach((p, j) => { const q = pts[(j + 1) % n]; lp.push(p.x, y, p.y, q.x, y, q.y); });
  }
  const areas = new BufferGeometry();
  areas.setAttribute('position', new Float32BufferAttribute(fp, 3));
  areas.setAttribute('aKind', new Float32BufferAttribute(fk, 1));
  const areaLines = new BufferGeometry();
  areaLines.setAttribute('position', new Float32BufferAttribute(lp, 3));
  return { areas, areaLines };
}

/** Mapped trees as plain model-maker's trees. Positions are real; sizes are
 *  stand-ins, 7 to 12 m tall. One in the line of sight to the pipes is left out. */
function readTrees(d: Int16Array, at: { i: number }, nt: number) {
  const pos: number[] = [];
  const add = (g: BufferGeometry, y: number, r: number, h: number) => {
    const p = (g.index ? g.toNonIndexed() : g).attributes.position;
    for (let j = 0; j < p.count; j++) pos.push(p.getX(j) * r, y + p.getY(j) * h, p.getZ(j) * r);
  };
  add(new IcosahedronGeometry(1, 1), 0.64, 0.30, 0.36);
  add(new CylinderGeometry(1, 1, 1, 4, 1, true), 0.16, 0.022, 0.32);
  const t: number[] = [];
  for (let j = 0; j < nt; j++, at.i += 2) {
    const x = d[at.i] * k, z = d[at.i + 1] * k;
    if (x > -9 && x < PIT.x1 + 1.6 && z > PIT.z0 - 0.5 && z < 9) continue;
    t.push(x, z, Math.abs(Math.sin(j * 91.7) * 4375.5) % 1);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aTree', new InstancedBufferAttribute(new Float32Array(t), 3));
  g.instanceCount = t.length / 3;
  return g;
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

function readRoads(d: Int16Array, at: { i: number }, nr: number) {
  let i = at.i;
  const rp: number[] = [], ra: number[] = [];
  for (let r = 0; r < nr; r++) {
    const n = d[i], half = d[i + 1] * k;
    i += 2;
    const P = Array.from({ length: n }, () => { const p = [d[i] * k, d[i + 1] * k]; i += 2; return p; });
    for (let p = 1; p < n; p++) {
      const [ax, az] = P[p - 1], [bx, bz] = P[p], l = Math.hypot(bx - ax, bz - az) || 1;
      const ox = ((bz - az) / l) * half, oz = (-(bx - ax) / l) * half, y = STREET_Y + 0.012;
      const w = half * UNIT_M;
      rp.push(ax + ox, y, az + oz, bx + ox, y, bz + oz, bx - ox, y, bz - oz, ax + ox, y, az + oz, bx - ox, y, bz - oz, ax - ox, y, az - oz);
      ra.push(-1, w, -1, w, 1, w, -1, w, 1, w, 1, w);
    }
  }
  at.i = i;
  const roads = new BufferGeometry();
  roads.setAttribute('position', new Float32BufferAttribute(rp, 3));
  roads.setAttribute('aRoad', new Float32BufferAttribute(ra, 2));
  return roads;
}

const buildingMaterial = () => new ShaderMaterial({
  side: DoubleSide,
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
    varying vec2 vWall; varying vec3 vInfo; varying vec3 vN; varying float vD;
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
        col += lamp * mix(0.055 + 0.05 * far, win * (0.05 + on * 0.60), sharp);
        // Corners and parapet: thin light lines, no wider than a pixel or two.
        float e = min(vWall.x, vInfo.x - vWall.x), ew = fwidth(vWall.x) * 1.2 + 0.05;
        float t = vInfo.y - vWall.y, tw = fwidth(vWall.y) * 1.2 + 0.05;
        float line = max((1.0 - smoothstep(0.0, ew, e)) * 0.45 * (1.0 - 0.6 * far), 1.0 - smoothstep(0.0, tw, t));
        col += vec3(0.10, 0.30, 0.62) * line * 0.75;
        // The skyline has to survive two miles of haze.
        col *= 1.0 + far * 1.3;
      }
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

const roadMaterial = () => new ShaderMaterial({
  side: DoubleSide,
  vertexShader: `attribute vec2 aRoad; varying vec2 vR; varying float vD;
    void main() { vR = aRoad; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vR; varying float vD; ${HAZE}
    void main() {
      float edge = smoothstep(0.80, 0.90, abs(vR.x)) * (1.0 - smoothstep(0.94, 1.0, abs(vR.x)));
      vec3 col = vec3(0.012, 0.034, 0.068) + vec3(0.05, 0.17, 0.34) * edge * smoothstep(3.0, 6.0, vR.y) + vec3(0.03, 0.09, 0.16) * exp(-vR.x * vR.x * 5.0);
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** The city over the open cutting: glass shells with lit edges, the way games
 *  and station twins keep context around something buried. It thins out towards
 *  the middle of the view, where the network is, and close to the camera. */
const LENS = /* glsl */ `
  uniform vec2 uRes; uniform vec4 uLens;
  float rim(vec2 p) { return 1.0 - smoothstep(${(270/8).toFixed(1)}, ${(395/8).toFixed(1)}, length(p)); }
  float lens() { vec2 p = (gl_FragCoord.xy / uRes - uLens.xy) / uLens.zw; return mix(0.30, 1.0, smoothstep(0.45, 1.10, length(p))); }
`;
const lensUniforms = () => ({ uRes: { value: new Vector2(1, 1) }, uLens: { value: new Vector4(0.5, 0.42, 0.30, 0.34) } });
const setRes = (gl: WebGLRenderer, _s: unknown, _c: unknown, _g: unknown, material: Material) => {
  gl.getDrawingBufferSize((material as ShaderMaterial).uniforms.uRes.value);
};
const glassMaterial = () => new ShaderMaterial({
  side: DoubleSide, transparent: true, depthWrite: false,
  uniforms: lensUniforms(),
  vertexShader: buildingMaterial().vertexShader.replace('void main() {', 'varying vec2 vP; void main() { vP = position.xz;'),
  fragmentShader: /* glsl */ `
    varying vec2 vWall; varying vec3 vInfo; varying vec3 vN; varying float vD; varying vec2 vP; ${LENS}
    float h1(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
    void main() {
      vec3 col = vec3(0.20, 0.50, 0.90);
      float a = 0.10;
      if (vN.y < 0.9) {
        float e = min(vWall.x, vInfo.x - vWall.x), t = min(vInfo.y - vWall.y, vWall.y);
        float line = max(1.0 - smoothstep(0.0, fwidth(vWall.x) * 1.3, e), 1.0 - smoothstep(0.0, fwidth(vWall.y) * 1.3, t));
        float f = abs(fract(vWall.y / 3.2 - 0.5) - 0.5) * 3.2;
        float storey = (1.0 - smoothstep(0.0, fwidth(vWall.y) * 1.2, f)) * clamp(1.2 - fwidth(vWall.y), 0.0, 1.0);
        float up = clamp(vWall.y / max(vInfo.y, 1.0), 0.0, 1.0);
        a = 0.06 + 0.12 * up * up + line * 0.75 + storey * 0.14;
        // The same windows as the solid city, on the walls that face the viewer.
        if (gl_FrontFacing) {
          vec2 cell = vec2(vWall.x / 2.4, vWall.y / 3.2), f2 = fract(cell), w = fwidth(cell);
          float sharp = clamp(1.3 - max(w.x, w.y) * 1.6, 0.0, 1.0);
          float win = step(0.28, f2.x) * step(f2.x, 0.72) * step(0.30, f2.y) * step(f2.y, 0.80);
          float on = step(0.62, h1(vec3(floor(cell), floor(vInfo.z * 97.0))));
          vec3 lamp = mix(vec3(0.45, 0.72, 1.0), vec3(0.95, 0.80, 0.55), step(0.70, h1(vec3(floor(cell).yx, vInfo.z))));
          float lit = win * (0.10 + 0.55 * on) * sharp * smoothstep(8.0, 15.0, vD);
          col = mix(col, lamp, lit / max(lit + a, 0.001));
          a += lit;
        }
      }
      gl_FragColor = vec4(col, min(a * lens(), 0.85) * rim(vP) * smoothstep(4.0, 11.0, vD));
      #include <colorspace_fragment>
    }`,
});
/** Parkland, pitches and water. Blue-grey on purpose: green means warm pipes. */
const areaMaterial = (line: boolean) => new ShaderMaterial({
  side: DoubleSide, transparent: true, depthWrite: false,
  uniforms: lensUniforms(),
  vertexShader: `${line ? '' : 'attribute float aKind;'} varying float vK; varying float vD; varying vec2 vP;
    void main() { vK = ${line ? '0.0' : 'aKind'}; vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vK; varying float vD; varying vec2 vP; ${LENS}
    void main() {
      vec3 col = vK > 1.5 ? vec3(0.16, 0.50, 0.85) : vec3(0.30, 0.48, 0.62);
      float a = ${line ? '0.55' : 'vK > 1.5 ? 0.34 : vK > 0.5 ? 0.20 : 0.15'};
      float l = lens();
      gl_FragColor = vec4(col, a * l * l * rim(vP) * smoothstep(4.0, 11.0, vD));
      #include <colorspace_fragment>
    }`,
});
const treeMaterial = () => new ShaderMaterial({
  // Writes depth, so crowns hide each other instead of piling up like bubbles.
  transparent: true, depthWrite: true,
  uniforms: lensUniforms(),
  vertexShader: `attribute vec3 aTree; varying vec3 vW; varying float vD; varying vec2 vP; varying float vH;
    void main() {
      float tall = mix(7.0, 12.0, aTree.z) / ${UNIT_M.toFixed(1)}, turn = aTree.z * 40.0;
      vec3 q = position; q.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q.xz * (0.85 + 0.3 * fract(turn));
      vec3 p = vec3(aTree.x, ${(STREET_Y + 0.02).toFixed(3)}, aTree.y) + q * tall;
      vP = aTree.xy; vH = position.y; vW = p;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `varying vec3 vW; varying float vD; varying vec2 vP; varying float vH; ${LENS}
    void main() {
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      float light = 0.5 + 0.5 * dot(n, normalize(vec3(-0.5, 0.75, 0.45)));
      vec3 col = mix(vec3(0.020, 0.055, 0.095), vec3(0.085, 0.190, 0.295), light * light) * (0.55 + 0.55 * vH);
      float a = 0.80 * lens() * rim(vP) * smoothstep(9.0, 17.0, vD);
      if (a < 0.03) discard;
      gl_FragColor = vec4(col, a);
      #include <colorspace_fragment>
    }`,
});
const glassRoadMaterial = () => new ShaderMaterial({
  side: DoubleSide, transparent: true, depthWrite: false,
  uniforms: lensUniforms(),
  vertexShader: roadMaterial().vertexShader.replace('void main() {', 'varying vec2 vP; void main() { vP = position.xz;'),
  fragmentShader: `varying vec2 vR; varying float vD; varying vec2 vP; ${LENS}
    void main() {
      float x = abs(vR.x), w = fwidth(vR.x) * 1.3;
      float a = 0.16 + 0.42 * (1.0 - smoothstep(0.0, w, 1.0 - x)) * clamp(1.4 - w * 2.0, 0.0, 1.0);
      gl_FragColor = vec4(vec3(0.20, 0.50, 0.90), min(a * lens(), 0.85) * rim(vP) * smoothstep(4.0, 11.0, vD));
      #include <colorspace_fragment>
    }`,
});

const streetMaterial = () => new ShaderMaterial({
  vertexShader: 'varying float vD; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying float vD; ${HAZE} void main() { gl_FragColor = vec4(haze(vec3(0.0055, 0.014, 0.028), vD), 1.0);
    #include <colorspace_fragment>
    }`,
});

const skyMaterial = () => new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; ${HAZE}
    void main() { float h = normalize(vP).y; gl_FragColor = vec4(mix(HORIZON, vec3(0.0013, 0.003, 0.0065), h < 0.0 ? smoothstep(0.0, 0.03, -h) : smoothstep(0.0, 0.22, h)), 1.0);
    #include <colorspace_fragment>
    }`,
});

/** The cut face. Depths follow the usual central London order: made ground,
 *  river gravel, then London Clay, which is what the tube is bored through. */
export const STRATA = [
  { name: 'Made ground', from: 0, to: 4 },
  { name: 'River gravel', from: 4, to: 9 },
  { name: 'London Clay', from: 9, to: 40 },
];
/** The cut stops on a level floor just under the deepest tunnel. */
const FLOOR_M = 32;
const FLOOR_Y = STREET_Y - FLOOR_M / UNIT_M;

/** Dug clay with a 10 m survey grid, so depth and distance read off one scale.
 *  The tunnels light it from above; that light is one neutral blue, because
 *  pipe hue means temperature and the floor has none. */
const floorMaterial = () => new ShaderMaterial({
  vertexShader: `varying vec3 vW; varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vW; varying float vD;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
    float pool(float d, float h) { return h * h / (d * d + h * h); }
    void main() {
      vec2 p = vW.xz;
      vec3 col = vec3(0.020, 0.025, 0.034) * (0.65 + 0.45 * noise(p * vec2(0.9, 2.6)) + 0.35 * noise(p * 9.0));
      vec2 g = (p - vec2(${PIT.x1.toFixed(3)}, ${PIT.z0.toFixed(3)})) * ${(UNIT_M / 10).toFixed(3)};
      vec2 w = fwidth(g);
      vec2 l = 1.0 - smoothstep(vec2(0.0), w * 1.4, abs(fract(g - 0.5) - 0.5));
      col += vec3(0.020, 0.044, 0.072) * max(l.x, l.y) * clamp(1.2 - max(w.x, w.y) * 3.0, 0.0, 1.0);
      float light = 0.0;
      ${ARTERY_Z.map((z) => `light += pool(seg(p, vec2(-30.0, ${z.toFixed(2)}), vec2(${ARTERY_X1.toFixed(2)}, ${z.toFixed(2)})), ${(rowY(z) - FLOOR_Y).toFixed(3)});`).join(' ')}
      ${CROSS_X.map((x) => `light += 0.8 * pool(seg(p, vec2(${x.toFixed(2)}, ${ARTERY_Z[0].toFixed(2)}), vec2(${x.toFixed(2)}, ${ARTERY_Z[2].toFixed(2)})), 0.6);`).join(' ')}
      col += vec3(0.016, 0.050, 0.100) * light;
      // corner shade along the two walls
      float wall = min(p.y - ${PIT.z0.toFixed(2)}, p.y < ${PIT.z1.toFixed(2)} ? ${PIT.x1.toFixed(2)} - p.x : length(vec2(min(${PIT.x1.toFixed(2)} - p.x, 0.0), p.y - ${PIT.z1.toFixed(2)})));
      col *= 0.55 + 0.45 * smoothstep(0.0, 0.7, wall);
      col = mix(col, vec3(0.006, 0.015, 0.030), smoothstep(14.0, 60.0, vD));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
});
const earthMaterial = () => new ShaderMaterial({
  side: DoubleSide,
  vertexShader: `varying vec3 vW; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vW; varying vec3 vN;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float stones(vec2 p, float r) { vec2 i = floor(p), f = fract(p) - 0.5; vec2 o = vec2(h2(i), h2(i + 7.3)) * 0.5 - 0.25; return 1.0 - smoothstep(r, r + 0.12, length(f - o)); }
    void main() {
      float s = (abs(vN.z) > 0.5 ? vW.x : vW.z + 40.0) * ${UNIT_M.toFixed(1)};
      float depth = (${STREET_Y.toFixed(3)} - vW.y) * ${UNIT_M.toFixed(1)};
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
      col *= 1.0 - 0.45 * smoothstep(${(FLOOR_M - 5).toFixed(1)}, ${FLOOR_M.toFixed(1)}, depth);   // the corner where wall meets floor
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Depth scale and layer names, printed on the cut face. */
function useRulerTexture() {
  return useMemo(() => {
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
    for (let m = 0; m <= 32; m += 2) { g.moveTo(x, y(m)); g.lineTo(x - (m % 10 ? 9 : 24), y(m)); }
    g.stroke();
    g.font = '650 38px "Hanken Grotesk Variable", Helvetica, sans-serif';
    [10, 20, 30].forEach((m) => g.fillText(`${m} m`, x - 36, y(m)));
    g.font = '550 31px "Hanken Grotesk Variable", Helvetica, sans-serif';
    g.fillStyle = 'rgba(190,210,228,0.8)';
    STRATA.forEach((s) => g.fillText(s.name, x - 36, y(s.name === 'London Clay' ? 14.5 : (s.from + s.to) / 2)));
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return { texture: t, w: 2.4, h: H };
  }, []);
}

function Plane({ a, b, y0, y1, material }: { a: [number, number]; b: [number, number]; y0: number; y1: number; material: ShaderMaterial }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return (
    <mesh position={[(a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2]} rotation={[0, a[1] === b[1] ? 0 : Math.PI / 2, 0]} material={material} userData={NO_GLOW} raycast={noRaycast}>
      <planeGeometry args={[len, y1 - y0]} />
    </mesh>
  );
}

function Edge({ a, b }: { a: Vector3; b: Vector3 }) {
  const d = b.clone().sub(a);
  return (
    <mesh position={a.clone().add(b).multiplyScalar(0.5)}>
      <boxGeometry args={[Math.abs(d.x) + 0.03, 0.03, Math.abs(d.z) + 0.03]} />
      <meshBasicMaterial color="#8CC4F2" />
    </mesh>
  );
}

/** The ruler's wall is seen at a slant, so the print is widened to match. */
const STRETCH = 1.6;
const FAR = 560;
const DEEP = FLOOR_Y;

export function Ground() {
  const raw = useLoader(FileLoader, CITY_URL, (l) => l.setResponseType('arraybuffer')) as unknown as ArrayBuffer;
  const { buildings, roads, glass, glassRoads, areas, areaLines, trees } = useMemo(() => decode(raw), [raw]);
  const m = useMemo(() => ({ building: buildingMaterial(), glass: glassMaterial(), glassRoad: glassRoadMaterial(), area: areaMaterial(false), areaLine: areaMaterial(true), tree: treeMaterial(), road: roadMaterial(), street: streetMaterial(), sky: skyMaterial(), earth: earthMaterial(), floor: floorMaterial() }), []);
  const ruler = useRulerTexture();
  const p = (x: number, z: number) => new Vector3(x, STREET_Y + 0.015, z);
  return (
    <group>
      <mesh material={m.sky} userData={NO_GLOW} raycast={noRaycast} renderOrder={4}><sphereGeometry args={[620, 32, 24]} /></mesh>
      <mesh geometry={buildings} material={m.building} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
      <mesh geometry={glass} material={m.glass} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} renderOrder={6} onBeforeRender={setRes} />
      <mesh geometry={glassRoads} material={m.glassRoad} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} renderOrder={5} onBeforeRender={setRes} />
      <mesh geometry={areas} material={m.area} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} renderOrder={4.2} onBeforeRender={setRes} />
      <lineSegments geometry={areaLines} material={m.areaLine} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} renderOrder={4.4} onBeforeRender={setRes} />
      <mesh geometry={trees} material={m.tree} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} renderOrder={5.5} onBeforeRender={setRes} />
      <mesh geometry={roads} material={m.road} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
      {([[-FAR, FAR, -FAR, PIT.z0], [PIT.x1, FAR, PIT.z0, PIT.z1]] as const).map(([x0, x1, z0, z1], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, STREET_Y, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.street} userData={NO_GLOW} raycast={noRaycast}>
          <planeGeometry args={[x1 - x0, z1 - z0]} />
        </mesh>
      ))}
      <mesh position={[0, FLOOR_Y, PIT.z0 + 35]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} userData={NO_GLOW} raycast={noRaycast}>
        <planeGeometry args={[140, 70]} />
      </mesh>
      <Plane a={[-70, PIT.z0]} b={[PIT.x1, PIT.z0]} y0={DEEP} y1={STREET_Y} material={m.earth} />
      <Plane a={[PIT.x1, PIT.z0]} b={[PIT.x1, PIT.z1]} y0={DEEP} y1={STREET_Y} material={m.earth} />
      <Plane a={[PIT.x1, PIT.z1]} b={[70, PIT.z1]} y0={DEEP} y1={STREET_Y} material={m.earth} />
      <Edge a={p(-70, PIT.z0)} b={p(PIT.x1, PIT.z0)} />
      <Edge a={p(PIT.x1, PIT.z0)} b={p(PIT.x1, PIT.z1)} />
      <Edge a={p(PIT.x1, PIT.z1)} b={p(70, PIT.z1)} />
      <mesh position={[PIT.x1 - 0.02, STREET_Y - ruler.h / 2, PIT.z1 - (ruler.w * STRETCH) / 2 - 0.1]} rotation={[0, -Math.PI / 2, 0]} scale={[STRETCH, 1, 1]} userData={NO_GLOW} raycast={noRaycast}>
        <planeGeometry args={[ruler.w, ruler.h]} />
        <meshBasicMaterial map={ruler.texture} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
