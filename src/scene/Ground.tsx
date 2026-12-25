// ── The block, and the dark city it was lifted from ──────────────────────
// Block: a slab of street, the strata under it, and a floor at 32 m, seen from
// an open excavation whose walls carry on past it. City: at street level, a
// near-black backdrop that must never compete with the pipes. One scale for
// both (see UNIT_M in network.ts). Context only: never interactive, no data.
// Buildings and roads: (c) OpenStreetMap contributors, ODbL. Built into
// assets/city.bin by scripts/build-city.py.
import { useFrame, useLoader } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BackSide, BufferGeometry, CanvasTexture, DoubleSide, FileLoader, Float32BufferAttribute,
  ShaderMaterial, ShapeUtils, SRGBColorSpace, Vector2,
  type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial,
} from 'three';
import { ARTERY_X1, ARTERY_Z, BLOCK, CROSS_X, FLOOR_Y, STREET_Y, UNIT_M, rowY } from './network';
import { layers, lift } from './layers';
import { Layer, Stretch } from './Layer';

const CITY_URL = new URL('../assets/city.bin', import.meta.url).href;
const NO_GLOW = { noGlow: true };
const noRaycast = () => null;

/** Thickness of the street slab and of the two plates under it. */
const SLAB = 4.8 / UNIT_M;
const PLATE = 0.14;
const BASE_Y = FLOOR_Y - PLATE;
const CX = (BLOCK.x0 + BLOCK.x1) / 2, CZ = (BLOCK.z0 + BLOCK.z1) / 2;
const W = BLOCK.x1 - BLOCK.x0, D = BLOCK.z1 - BLOCK.z0;

/** Distance haze: neutral, so that hue is left to the data. */
const HAZE = /* glsl */ `
  const vec3 HORIZON = vec3(0.0085, 0.0098, 0.0120);
  vec3 haze(vec3 col, float d) { return mix(col, HORIZON, 1.0 - exp(-max(0.0, d - 30.0) / 230.0)); }
`;

function decode(buffer: ArrayBuffer) {
  const d = new Int16Array(buffer);
  const at = { i: 2 };
  return { buildings: readBuildings(d, at, d[0]), roads: readRoads(d, at, d[1]) };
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

/** Unlit blocks: a roof a little lighter than the walls, and nothing else. */
const buildingMaterial = () => new ShaderMaterial({
  side: DoubleSide,
  vertexShader: `attribute vec2 aWall; attribute vec3 aInfo; varying float vUp; varying vec3 vN; varying float vD; varying float vSeed;
    void main() { vN = normal; vUp = aWall.y; vSeed = aInfo.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vUp; varying vec3 vN; varying float vD; varying float vSeed; ${HAZE}
    void main() {
      float far = smoothstep(70.0, 220.0, vD);
      float side = 0.5 + 0.5 * dot(vN, normalize(vec3(-0.75, 0.0, 0.66)));
      vec3 col = vN.y > 0.9 ? vec3(0.0165, 0.0180, 0.0205) * (0.75 + 0.5 * vSeed)
                            : vec3(0.0085, 0.0095, 0.0115) * (0.30 + 0.9 * side) * (0.55 + 0.45 * smoothstep(0.0, 14.0, vUp));
      col *= 1.0 + far * 2.6;
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

const roadMaterial = () => new ShaderMaterial({
  side: DoubleSide,
  vertexShader: `attribute vec2 aRoad; varying vec2 vR; varying vec2 vP; varying float vD;
    void main() { vR = aRoad; vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vR; varying vec2 vP; varying float vD; ${HAZE}
    void main() {
      ${DUG}
      float x = abs(vR.x);
      vec3 col = vec3(0.0062, 0.0070, 0.0085) + vec3(0.0100, 0.0115, 0.0140) * smoothstep(0.86, 0.93, x) * (1.0 - smoothstep(0.96, 1.0, x));
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Nothing of the city is drawn over the excavation. */
const DUG = `if (vP.x < ${BLOCK.x1.toFixed(3)} && vP.y > ${BLOCK.z0.toFixed(3)}) discard;`;

/** Ground of the city, or the floor of the excavation with the block's light on it. */
const groundMaterial = (floor = false) => new ShaderMaterial({
  vertexShader: 'varying float vD; varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying float vD; varying vec2 vP; ${HAZE}
    void main() {
      ${floor ? '' : DUG}
      float d = length(max(abs(vP - vec2(${CX.toFixed(3)}, ${CZ.toFixed(3)})) - vec2(${(W / 2).toFixed(3)}, ${(D / 2).toFixed(3)}), 0.0));
      vec3 col = vec3(0.0036, 0.0042, 0.0052) + ${floor ? 'vec3(0.020, 0.028, 0.040) * exp(-d * 0.75) + vec3(0.0075, 0.0090, 0.0115) * exp(-d * 0.13)' : 'vec3(0.0055, 0.0070, 0.0095) * exp(-d * 0.16)'};
      gl_FragColor = vec4(haze(col, vD), 1.0);
      #include <colorspace_fragment>
    }`,
});

const skyMaterial = () => new ShaderMaterial({
  side: BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; ${HAZE}
    void main() { gl_FragColor = vec4(mix(HORIZON, vec3(0.0022, 0.0026, 0.0034), smoothstep(0.0, 0.20, normalize(vP).y)), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Ground layers, top down. Depths are typical for inner London: made ground,
 *  river gravel, then London Clay, which is what the tube is bored through. */
export const STRATA = [
  { name: 'River gravel', from: 4.8, to: 9 },
  { name: 'London Clay', from: 9, to: 32 },
];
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
      col = mix(vec3(0.0036, 0.0042, 0.0052), col * 0.42, exp(-away * 0.13));` : ''}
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
      vec3 col = vec3(0.026, 0.028, 0.032) * (0.75 + 0.35 * noise(p * vec2(0.9, 2.6)) + 0.2 * noise(p * 9.0));
      float light = 0.0;
      ${ARTERY_Z.map((z) => `light += pool(seg(p, vec2(${BLOCK.x0.toFixed(2)}, ${z.toFixed(2)}), vec2(${(z === 0 ? ARTERY_X1 : BLOCK.x1).toFixed(2)}, ${z.toFixed(2)})), ${(rowY(z) - FLOOR_Y).toFixed(3)});`).join(' ')}
      ${CROSS_X.map((x) => `light += 0.8 * pool(seg(p, vec2(${x.toFixed(2)}, ${ARTERY_Z[0].toFixed(2)}), vec2(${x.toFixed(2)}, ${ARTERY_Z[2].toFixed(2)})), 0.6);`).join(' ')}
      col += vec3(0.034, 0.046, 0.066) * light * uPool;
      gl_FragColor = vec4(col, uAlpha);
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

const EDGE = '#A9BACB';
/** Thin frame round a plate. */
function Rim({ y, color = EDGE }: { y: number; color?: string }) {
  const t = 0.02;
  return (
    <>
      {([[CX, BLOCK.z0, W, t], [CX, BLOCK.z1, W, t], [BLOCK.x0, CZ, t, D], [BLOCK.x1, CZ, t, D]] as const).map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, y, z]} raycast={noRaycast}><boxGeometry args={[w + t, t, d + t]} /><meshBasicMaterial color={color} transparent /></mesh>
      ))}
    </>
  );
}

/** The ruler's wall is seen at a slant, so the print is widened to match. */
const STRETCH = 1.6;
const POSTS = [BLOCK.x0, BLOCK.x1].flatMap((x) => [BLOCK.z0, BLOCK.z1].map((z) => [x, z] as const));

function Block() {
  const m = useMemo(() => ({ wall: earthMaterial(), slab: earthMaterial(), floor: plateMaterial(), deck: plateMaterial() }), []);
  const ruler = useRulerTexture();
  const walls = useRef<Group>(null), deck = useRef<Group>(null), print = useRef<MeshBasicMaterial>(null), posts = useRef<Group>(null);

  // Opening: the strata between the layers fade, the middle plate appears, and
  // the corner posts stay as faint guides, as in any exploded drawing.
  useFrame(() => {
    const t = layers.open, closed = Math.max(0, 1 - t * 1.8);
    m.wall.uniforms.uAlpha.value = closed;
    m.slab.uniforms.uLift.value = lift('surface');
    m.floor.uniforms.uPool.value = 1 - 0.75 * t;
    m.deck.uniforms.uAlpha.value = t;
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
        <mesh position={[CX, STREET_Y - SLAB / 2, CZ]} material={m.slab} userData={NO_GLOW} raycast={noRaycast}><boxGeometry args={[W, SLAB, D]} /></mesh>
        <mesh position={[CX, STREET_Y + 0.004, CZ]} rotation={[-Math.PI / 2, 0, 0]} userData={NO_GLOW} raycast={noRaycast}>
          <planeGeometry args={[W, D]} /><meshStandardMaterial color="#30353C" roughness={0.95} />
        </mesh>
        <Rim y={STREET_Y} />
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
          <mesh position={[CX, FLOOR_Y + 0.045 - PLATE / 2, CZ]} userData={NO_GLOW} raycast={noRaycast}><boxGeometry args={[W, PLATE, D]} /><meshStandardMaterial color="#3A3F46" roughness={1} transparent /></mesh>
          <Rim y={FLOOR_Y + 0.05} />
        </group>
      </Layer>

      <Layer name="store">
        <mesh position={[CX, FLOOR_Y, CZ]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[W, D]} /></mesh>
        <mesh position={[CX, FLOOR_Y - 0.004 - PLATE / 2, CZ]} userData={NO_GLOW} raycast={noRaycast}><boxGeometry args={[W, PLATE, D]} /><meshStandardMaterial color="#3A3F46" roughness={1} /></mesh>
        <Rim y={FLOOR_Y} />
      </Layer>
    </>
  );
}

function City() {
  const raw = useLoader(FileLoader, CITY_URL, (l) => l.setResponseType('arraybuffer')) as unknown as ArrayBuffer;
  const { buildings, roads } = useMemo(() => decode(raw), [raw]);
  const m = useMemo(() => ({ building: buildingMaterial(), road: roadMaterial(), ground: groundMaterial(), sky: skyMaterial() }), []);
  return (
    <group>
      <mesh material={m.sky} userData={NO_GLOW} raycast={noRaycast} renderOrder={4}><sphereGeometry args={[620, 32, 24]} /></mesh>
        <mesh geometry={buildings} material={m.building} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
        <mesh geometry={roads} material={m.road} userData={NO_GLOW} raycast={noRaycast} frustumCulled={false} />
        <mesh position={[0, STREET_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.ground} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[1160, 1160]} /></mesh>
    </group>
  );
}

/** The hole the block is seen from: two walls of dark earth and a floor. The
 *  walls run deeper than the floor, which goes down with the heat store. */
const REACH = 90, DEEP = 14;
function Excavation() {
  const m = useMemo(() => ({ wall: earthMaterial(true), floor: groundMaterial(true) }), []);
  return (
    <>
      <mesh position={[BLOCK.x1 + 0.01 - REACH / 2, STREET_Y - DEEP / 2, BLOCK.z0 - 0.02]} material={m.wall} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[REACH, DEEP]} /></mesh>
      <mesh position={[BLOCK.x1 + 0.02, STREET_Y - DEEP / 2, BLOCK.z0 + REACH / 2]} rotation={[0, -Math.PI / 2, 0]} material={m.wall} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[REACH, DEEP]} /></mesh>
      <Layer name="store">
        <mesh position={[BLOCK.x1 - REACH / 2, BASE_Y, BLOCK.z0 + REACH / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} userData={NO_GLOW} raycast={noRaycast}><planeGeometry args={[REACH, REACH]} /></mesh>
      </Layer>
    </>
  );
}

export function Ground() {
  return (<><City /><Excavation /><Block /></>);
}
