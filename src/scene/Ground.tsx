// ── The city at night, with a pit cut into it that exposes the network ────
// Context only: never interactive, carries no data. The massing is generated;
// the river is a loose sketch of the Thames, not survey data.
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  InstancedBufferAttribute, Object3D, ShaderMaterial, Vector3, type InstancedMesh,
} from 'three';
import { ESTATE_X, PIT, STREET_Y } from './network';

const RADIUS = 31;
const FADE = /* glsl */ `
  float cityFade(vec2 p) { return smoothstep(${RADIUS.toFixed(1)}, 7.0, length(p - vec2(0.0, -3.0))); }
`;

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type P = [number, number];
const curve = (pts: P[]) => new CatmullRomCurve3(pts.map(([x, z]) => new Vector3(x, 0, z)));

const RIVER = curve([[-32, -7], [-21, -10], [-14, -7], [-9, -6.4], [-5.4, -9], [-0.6, -9.4], [2.2, -6.6], [6.5, -5], [10.5, -7.8], [13, -12], [17, -11.5], [17.5, -5], [22, -1.5], [33, -4]]);
const RIVER_HALF = 0.62;

/** The arteries carry on under the streets beyond the pit. */
export const STREET_ROUTES: { edge: string; pts: P[] }[] = [
  { edge: 'artery-0-0', pts: [[PIT.x0, -1.9], [-8, -1.9], [-9.5, -3.4], [-14, -3.4], [-17, -6], [-24, -6]] },
  { edge: 'artery-2-0', pts: [[PIT.x0, 1.9], [-8.5, 1.9], [-11, 4.2], [-18, 4.2]] },
  { edge: 'artery-0-2', pts: [[PIT.x1, -1.9], [5.6, -1.9], [7.6, -3.9], [7.6, -10], [10, -14], [10, -24]] },
  { edge: 'artery-2-2', pts: [[PIT.x1, 1.9], [8, 1.9], [10, 0], [15, 0], [18, 3], [26, 3]] },
];
const ROADS: P[][] = [
  [[-30, -15], [-12, -13], [-3, -17], [8, -19], [26, -17]],
  [[-3.4, PIT.z0], [-3.4, -8], [-7, -16], [-8, -30]],
  [[2, PIT.z0], [2.4, -6], [4.5, -11], [4, -28]],
  [[-28, 0.2], [-13, 0.2], [PIT.x0 - 0.5, -3.4], [-2, -4.6], [12, -4.6], [30, -9]],
];

function buildCity() {
  // Districts, each with its own street angle, so it reads as London rather
  // than a grid. A plot belongs to its nearest district centre.
  const districts = Array.from({ length: 46 }, (_, i) => ({
    x: (hash(i, 1) - 0.5) * 62, z: -30 + hash(i, 2) * 46, a: hash(i, 3) * 1.5, d: 0.3 + hash(i, 4) * 0.16,
  }));
  const keepOut: { p: P; r: number }[] = [];
  RIVER.getSpacedPoints(260).forEach((v) => keepOut.push({ p: [v.x, v.z], r: RIVER_HALF + 0.3 }));
  const line = (pts: P[], r: number) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
      for (let k = 0; k <= n; k++) keepOut.push({ p: [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n], r });
    }
  };
  STREET_ROUTES.forEach((s) => line(s.pts, 0.34));
  ROADS.forEach((r) => line(r, 0.26));
  const bins = new Map<string, typeof keepOut>();
  keepOut.forEach((k) => {
    const key = `${Math.floor(k.p[0] / 2)},${Math.floor(k.p[1] / 2)}`;
    (bins.get(key) ?? bins.set(key, []).get(key)!).push(k);
  });
  const blocked = (x: number, z: number) => {
    if (x > PIT.x0 - 0.35 && x < PIT.x1 + 0.35 && z > PIT.z0 - 0.35 && z < PIT.z1 + 0.35) return true;
    if (x > PIT.x1 && x < ESTATE_X + 1.1 && Math.abs(z) < 1.4) return true;
    const bx = Math.floor(x / 2), bz = Math.floor(z / 2);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const k of bins.get(`${bx + i},${bz + j}`) ?? []) if (Math.hypot(k.p[0] - x, k.p[1] - z) < k.r) return true;
    return false;
  };

  const out: { x: number; z: number; w: number; d: number; h: number; a: number; s: number }[] = [];
  districts.forEach((c, di) => {
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    for (let i = -30; i <= 30; i++) for (let j = -34; j <= 34; j++) {
      if (i % 7 === 0 || j % 9 === 0) continue; // streets
      const u = i * c.d, v = j * c.d * 0.82;
      const x = c.x + u * cos - v * sin, z = c.z + u * sin + v * cos;
      if (z > 11 || Math.hypot(x, z + 3) > RADIUS) continue;
      const near = Math.hypot(c.x - x, c.z - z);
      if (districts.some((o) => Math.hypot(o.x - x, o.z - z) < near - 1e-6)) continue;
      if (blocked(x, z)) continue;
      const r = hash(i + di * 41, j);
      if (r < 0.06) continue;
      // Two clusters of towers, as on London's skyline; low everywhere else.
      const tower = Math.max(0, 1 - Math.hypot(x - 6, z + 13) / 5) + Math.max(0, 1 - Math.hypot(x + 9.5, z + 15) / 4);
      let h = 0.07 + r * r * 0.42 + (hash(j, i + di) > 0.965 ? 0.55 : 0) + (tower > 0 && hash(j, i) > 0.45 ? tower * (0.5 + hash(i, di) * 1.5) : 0);
      if (z > PIT.z1 - 1) h = Math.min(h, 0.24); // keep the view into the pit clear
      out.push({ x, z, w: c.d * (0.5 + hash(j, i + di) * 0.44), d: c.d * 0.82 * (0.5 + hash(i, di + j * 3) * 0.46), h, a: -c.a, s: hash(j + di, i * 3) });
    }
  });
  // Nearest first (from the default camera), so hidden walls are rejected early.
  return out.sort((a, b) => (b.z * 0.84 - b.x * 0.54) - (a.z * 0.84 - a.x * 0.54));
}

const cityMaterial = () => new ShaderMaterial({
  vertexShader: /* glsl */ `
    attribute float aSeed;
    varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vS; varying float vSeed;
    void main() {
      vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vL = position; vSeed = aSeed; vN = normal;
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vS; varying float vSeed;
    ${FADE}
    float h1(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
    void main() {
      vec3 blue = mix(vec3(0.035, 0.15, 0.42), vec3(0.07, 0.30, 0.72), vSeed);
      float up = vL.y + 0.5;
      vec3 col;
      if (vN.y > 0.5) {
        vec2 e = (0.5 - abs(vL.xz)) * vS.xz;
        float edge = 1.0 - smoothstep(0.0, 0.02 + fwidth(e.x), min(e.x, e.y));
        float lit = 0.10 + 0.6 * vSeed * vSeed * vSeed + step(0.985, vSeed) * 1.1;
        col = blue * (lit + edge * 0.4);
      } else {
        float across = abs(vN.x) > 0.5 ? vL.z * vS.z : vL.x * vS.x;
        float y = up * vS.y;
        float side = abs(vN.x) > 0.5 ? 0.62 : 1.0;
        col = blue * side * (0.03 + 0.5 * up * up);
        vec2 cell = vec2(across / 0.04, y / 0.05);
        vec2 f = fract(cell);
        float aa = clamp(1.0 - fwidth(cell.y) * 1.3, 0.0, 1.0);
        float win = step(0.25, f.x) * step(0.35, f.y) * step(0.72, h1(vec3(floor(cell), floor(vSeed * 97.0) + vN.x)));
        col += vec3(0.22, 0.42, 0.62) * win * aa * side;
      }
      gl_FragColor = vec4(mix(vec3(0.0015, 0.004, 0.009), col, cityFade(vW.xz)), 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Flat strip following a path. `v` runs −1…1 across it. */
function ribbon(points: Vector3[], half: number, y: number) {
  const pos: number[] = [], across: number[] = [], along: number[] = [], idx: number[] = [];
  let len = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const n = new Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(half);
    if (i) len += p.distanceTo(points[i - 1]);
    pos.push(p.x + n.x, y, p.z + n.z, p.x - n.x, y, p.z - n.z);
    across.push(-1, 1); along.push(len, len);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aAcross', new Float32BufferAttribute(across, 1));
  g.setAttribute('aAlong', new Float32BufferAttribute(along, 1));
  g.setIndex(idx);
  return g;
}
const polyline = (pts: P[]) => pts.flatMap(([x, z], i) => {
  if (!i) return [new Vector3(x, 0, z)];
  const [ax, az] = pts[i - 1];
  return Array.from({ length: 12 }, (_, k) => new Vector3(ax + ((x - ax) * (k + 1)) / 12, 0, az + ((z - az) * (k + 1)) / 12));
});

function Strip({ points, half, y, color, power, core }: { points: Vector3[]; half: number; y: number; color: string; power: number; core: number }) {
  const geometry = useMemo(() => ribbon(points, half, y), [points, half, y]);
  const material = useMemo(() => new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new Color() }, uPower: { value: power }, uCore: { value: core } },
    vertexShader: `attribute float aAcross; attribute float aAlong; varying float vA; varying float vL; varying vec3 vW;
      void main() { vA = aAcross; vL = aAlong; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uPower; uniform float uCore; varying float vA; varying float vL; varying vec3 vW;
      ${FADE}
      void main() {
        float a = abs(vA);
        // core 1: bright centre line (routes). core 0: bright banks (river).
        float line = mix(0.16 + 0.95 * smoothstep(0.72, 0.97, a) + 0.10 * sin(vL * 5.0 + vA * 3.0), exp(-a * a * 9.0), uCore);
        gl_FragColor = vec4(uColor * line * uPower, line * cityFade(vW.xz));
        #include <colorspace_fragment>
      }`,
  }), [power, core]);
  material.uniforms.uColor.value.set(color);
  return <mesh geometry={geometry} material={material} />;
}

/** Pit walls and floor: survey lines on near-black, so depth reads without light. */
function pitMaterial(floor: boolean) {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexShader: `varying vec3 vW; varying vec3 vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vN;
      float ln(float v, float pitch) { float c = v / pitch; float w = fwidth(c); return 1.0 - smoothstep(0.0, w * 1.4, abs(fract(c - 0.5) - 0.5)); }
      void main() {
        ${floor
    ? `float g = max(ln(vW.x, 0.5), ln(vW.z, 0.5));
        vec3 col = vec3(0.004, 0.012, 0.026) + vec3(0.03, 0.10, 0.20) * g;`
    : `float t = vW.y / ${STREET_Y.toFixed(2)};
        float s = vW.x * abs(vN.z) + vW.z * abs(vN.x);
        float strata = ln(vW.y + 0.025 * sin(s * 2.1), 0.21);
        vec3 col = mix(vec3(0.004, 0.012, 0.026), vec3(0.022, 0.075, 0.17), t * t) + vec3(0.04, 0.15, 0.30) * strata * (0.25 + t);`}
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function Pit() {
  const wall = useMemo(() => pitMaterial(false), []);
  const floor = useMemo(() => pitMaterial(true), []);
  const w = PIT.x1 - PIT.x0, d = PIT.z1 - PIT.z0, cx = (PIT.x0 + PIT.x1) / 2, cz = (PIT.z0 + PIT.z1) / 2;
  const rim: [number, number, number, number][] = [[cx, PIT.z0, w, 0.035], [cx, PIT.z1, w, 0.035], [PIT.x0, cz, 0.035, d], [PIT.x1, cz, 0.035, d]];
  return (
    <group>
      <mesh position={[cx, 0, cz]} rotation={[-Math.PI / 2, 0, 0]} material={floor}><planeGeometry args={[w, d]} /></mesh>
      {[PIT.z0, PIT.z1].map((z) => (
        <mesh key={z} position={[cx, STREET_Y / 2, z]} material={wall}><planeGeometry args={[w, STREET_Y]} /></mesh>
      ))}
      {[PIT.x0, PIT.x1].map((x) => (
        <mesh key={x} position={[x, STREET_Y / 2, cz]} rotation={[0, Math.PI / 2, 0]} material={wall}><planeGeometry args={[d, STREET_Y]} /></mesh>
      ))}
      {rim.map(([x, z, a, b], i) => (
        <mesh key={i} position={[x, STREET_Y + 0.012, z]}><boxGeometry args={[a, 0.024, b]} /><meshBasicMaterial color="#8CC4F2" /></mesh>
      ))}
      {/* street surface, in four pieces so the pit stays open */}
      {([[-40, 40, -40, PIT.z0], [-40, 40, PIT.z1, 24], [-40, PIT.x0, PIT.z0, PIT.z1], [PIT.x1, 40, PIT.z0, PIT.z1]] as const).map(([x0, x1, z0, z1], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, STREET_Y - 0.004, (z0 + z1) / 2]} renderOrder={1} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[x1 - x0, z1 - z0]} /><meshBasicMaterial color="#060D17" />
        </mesh>
      ))}
    </group>
  );
}

const RIVER_POINTS = RIVER.getSpacedPoints(260);
const ROAD_POINTS = ROADS.map(polyline);
const ROUTE_POINTS = STREET_ROUTES.map((s) => polyline(s.pts));

export function Ground({ routeColor }: { routeColor: (edgeId: string) => string }) {
  const blocks = useMemo(buildCity, []);
  const material = useMemo(cityMaterial, []);
  const city = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new Object3D();
    const seeds = new Float32Array(blocks.length);
    blocks.forEach((b, i) => {
      o.position.set(b.x, STREET_Y + b.h / 2, b.z);
      o.rotation.y = b.a;
      o.scale.set(b.w, b.h, b.d);
      o.updateMatrix();
      city.current!.setMatrixAt(i, o.matrix);
      seeds[i] = b.s;
    });
    city.current!.geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
    city.current!.instanceMatrix.needsUpdate = true;
  }, [blocks]);
  return (
    <group>
      <Pit />
      <instancedMesh ref={city} args={[undefined, undefined, blocks.length]} material={material} frustumCulled={false} userData={{ noGlow: true }} raycast={() => null}>
        <boxGeometry />
      </instancedMesh>
      <Strip points={RIVER_POINTS} half={RIVER_HALF} y={STREET_Y + 0.01} color="#3E8FD6" power={0.85} core={0} />
      {ROAD_POINTS.map((p, i) => <Strip key={i} points={p} half={0.09} y={STREET_Y + 0.012} color="#4C9BD8" power={0.5} core={1} />)}
      {ROUTE_POINTS.map((p, i) => <Strip key={i} points={p} half={0.2} y={STREET_Y + 0.02} color={routeColor(STREET_ROUTES[i].edge)} power={1.6} core={1} />)}
    </group>
  );
}
