// ── The models the heat goes to, and the trains it comes from ─────────────
// Farms, housing estate, heat battery, trains. Each is one or two merged
// meshes; charge and heat supply are the only things that move them.
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, Color, Curve, CurvePath, CylinderGeometry, DoubleSide, Float32BufferAttribute, BufferGeometry, LineCurve3, ShaderMaterial, TubeGeometry, Vector3, type Group, type Mesh,
} from 'three';
import { SCENE_TOKENS } from '../ui/tokens';
import { OUTLINE } from './Bloom';
import { CUT, kit } from './kit';
import { layers } from './layers';
import {
  ARTERY_Z, BATTERY_ANCHOR, BATTERY_X, BLOCK, ESTATE_ANCHOR, FLOOR_Y, STREET_Y, RAIL_TOP_M, TANKS, TRAIN, UNIT_M, rowY,
} from './network';

const HEAT = SCENE_TOKENS.thermalWarm;
const NO_GLOW = { noGlow: true };
const LAMP = '#FFF6E0';

// ── Selection affordance ──────────────────────────────────────────────────
/** Marks a mesh for the outline drawn in Bloom.tsx, round the silhouette of
 *  everything marked: as modelling software shows what is picked. */
function useOutline(c: NodeCommonProps) {
  const ref = useRef<Mesh>(null);
  useLayoutEffect(() => {
    const o = ref.current;
    if (!o) return;
    o.layers.disable(OUTLINE.selected);
    o.layers.disable(OUTLINE.hovered);
    if (c.selected) o.layers.enable(OUTLINE.selected);
    else if (c.hovered) o.layers.enable(OUTLINE.hovered);
  }, [c.selected, c.hovered]);
  return ref;
}

/** Upright band round a rounded rectangle, w x d; a circle when r is half of both. */
function curtain(w: number, d: number, r: number) {
  const path: [number, number][] = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], q) => {
    for (let i = 0; i <= 10; i++) {
      const a = ((q + i / 10) * Math.PI) / 2;
      path.push([sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]);
    }
  });
  path.push(path[0]);
  const pos: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    pos.push(ax, 0, az, bx, 0, bz, bx, 1, bz, ax, 0, az, bx, 1, bz, ax, 1, az);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
}

/** Where the heat is going right now: a curtain of warm light rising from the
 *  ground round the place. The orange of heat, which
 *  no warning uses. Holds still on request. */
export function RisingHeat({ y, w, d, r, height, still }: { y: number; w: number; d: number; r: number; height: number; still: boolean }) {
  const geometry = useMemo(() => curtain(w, d, r), [w, d, r]);
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new Color(HEAT) } },
    vertexShader: 'varying float vY; void main() { vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying float vY;
      void main() {
        float fade = pow(1.0 - vY, 1.7);
        float wave = 0.5 + 0.5 * cos((vY * 1.6 - uTime * 0.45) * 6.28318);
        float foot = 1.0 - smoothstep(0.0, 0.035, vY);
        gl_FragColor = vec4(uColor, fade * (0.16 + 0.34 * wave * wave) + foot * 0.6);
        #include <colorspace_fragment>
      }`,
  }), []);
  useFrame((_, dt) => { if (!still) material.uniforms.uTime.value += Math.min(dt, 0.1); });
  return <mesh position={[0, y, 0]} scale={[1, height, 1]} geometry={geometry} material={material} raycast={() => null} renderOrder={3} />;
}

// ── Shared node behaviour ─────────────────────────────────────────────────
export interface NodeCommonProps {
  selected: boolean;
  hovered: boolean;
  receiving: boolean;
  still: boolean;
  /** When false no handlers are attached at all, so r3f has nothing to raycast. */
  interactive: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}

/** Lifts the whole model a little: never a hue change. */
const tone = (c: NodeCommonProps) => new Color().setScalar(c.selected ? 1.15 : c.hovered ? 1.08 : 1);

function pointerHandlers(c: NodeCommonProps) {
  if (!c.interactive) return {};
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      c.onSelect();
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (e.pointerType !== 'touch') c.onHover(true); // a finger does not hover
    },
    // Crossing from one mesh of a model to another can count as leaving it, with no
    // new 'over': any move on the model puts that right in the same event.
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (!e.buttons && e.pointerType !== 'touch') c.onHover(true);
    },
    onPointerOut: () => c.onHover(false),
  };
}

/** Lit model: colours live in the vertices, `c` only lifts them. */
function Body({ geometry, c }: { geometry: BufferGeometry; c: NodeCommonProps }) {
  const ref = useOutline(c);
  return (
    <mesh ref={ref} geometry={geometry} userData={NO_GLOW}>
      <meshLambertMaterial vertexColors color={tone(c)} />
    </mesh>
  );
}
const Glow = ({ geometry }: { geometry: BufferGeometry }) => (
  <mesh geometry={geometry}><meshBasicMaterial vertexColors /></mesh>
);

// ── Farms ─────────────────────────────────────────────────────────────────
/** About 11 x 8 m and four growing floors: a small building, to scale. */
const FARM = { w: 1.35, d: 1.0, floors: 4, gap: 0.34, core: 0.2 };

function farmBody() {
  const g = kit(), { w, d, floors, gap, core } = FARM, top = floors * gap;
  g.box('#5B7088', [0, 0.025, 0], [w + 0.12, 0.05, d + 0.12]);
  // stair and lift core at the east end: also what keeps neighbours apart
  g.box('#4C6076', [w / 2 - core / 2, (top + 0.16) / 2, 0], [core, top + 0.16, d + 0.02]);
  g.box('#1B2836', [w / 2 - core / 2, 0.15, d / 2 + 0.012], [0.1, 0.2, 0.01]);
  for (let i = 0; i <= floors; i++) g.box('#D5E1EC', [-core / 2, i * gap + 0.035, 0], [w - core + 0.03, 0.032, d + 0.03]);
  // posts, and slimmer mullions between them
  const x0 = -w / 2, x1 = w / 2 - core;
  for (const z of [-d / 2, d / 2]) for (let i = 0; i <= 6; i++)
    g.box(i % 3 ? '#93A9BE' : '#D5E1EC', [x0 + ((x1 - x0) * i) / 6, top / 2, z], [i % 3 ? 0.01 : 0.032, top, i % 3 ? 0.01 : 0.032]);
  for (let i = 1; i < 5; i++) g.box('#93A9BE', [x0, top / 2, -d / 2 + (d * i) / 5], [0.01, top, 0.01]);
  // sawtooth rooflights, and plant on the core
  for (let i = 0; i < 4; i++) g.add('gable', '#A9BDD0', [x0 + ((x1 - x0) * (i + 0.5)) / 4, top + 0.05, 0], [(x1 - x0) / 4 - 0.02, 0.09, d - 0.08]);
  g.box('#8297AB', [w / 2 - core / 2, top + 0.21, -0.2], [0.13, 0.1, 0.26]);
  g.add('drum', '#A9BDD0', [w / 2 - core / 2, top + 0.2, 0.22], [0.045, 0.1, 0.045]);
  return g.done();
}
/** Supply reads as crop height, not colour. */
function farmCrops(growth: number) {
  const g = kit(), { w, d, floors, gap, core } = FARM, len = w - core - 0.1;
  const greens = ['#A9C08F', '#93AE79', '#BBD0A2'];
  for (let f = 0; f < floors; f++) for (let r = 0; r < 5; r++) {
    const z = (r - 2) * d * 0.19, y = f * gap + 0.05;
    g.box('#5E7287', [-core / 2, y + 0.012, z], [len, 0.024, d * 0.12]);
    for (let i = 0; i < 9; i++) {
      const v = Math.abs(Math.sin((f * 45 + r * 9 + i) * 12.9898) * 43758.5) % 1;
      const h = (0.04 + growth * 0.13) * (0.75 + 0.5 * v);
      g.box(greens[Math.floor(v * 3)], [-core / 2 + ((i + 0.5) / 9 - 0.5) * len, y + 0.024 + h / 2, z], [len / 9 - 0.012, h, d * 0.1], v * 0.5);
    }
  }
  return g.done();
}
function farmLamps() {
  const g = kit(), { w, d, floors, gap, core } = FARM;
  for (let f = 1; f <= floors; f++) for (const z of [-0.3, 0, 0.3]) g.box(LAMP, [-core / 2, f * gap + 0.008, z * d], [w - core - 0.08, 0.014, 0.05]);
  return g.done();
}
const farm = { body: farmBody(), lamps: farmLamps() };

export function FarmTower({ anchor, supplyPct, ...c }: NodeCommonProps & { anchor: [number, number, number]; supplyPct: number }) {
  const top = FARM.floors * FARM.gap;
  const cropsRef = useOutline(c);
  const crops = useMemo(() => farmCrops(supplyPct / 100), [supplyPct]);
  return (
    <group position={[anchor[0], STREET_Y, anchor[2]]} {...pointerHandlers(c)}>
      <Body geometry={farm.body} c={c} />
      <mesh ref={cropsRef} geometry={crops}><meshLambertMaterial vertexColors emissive="#A9C08F" emissiveIntensity={0.22} /></mesh>
      <Glow geometry={farm.lamps} />
      {c.receiving && <RisingHeat y={0.05} w={1.66} d={1.34} r={0.1} height={top * 0.9} still={c.still} />}
    </group>
  );
}

// ── Estate ────────────────────────────────────────────────────────────────
/** 3 m storeys; four to six of them, as on many inner London estates. */
const STOREY = 3 / 8;
export const ESTATE_BLOCKS = [
  { x: -0.85, z: -1.6, h: 4, w: 1.3, d: 1.0 },
  { x: 0.8, z: -1.2, h: 6, w: 1.2, d: 1.2 },
  { x: -0.85, z: 0.15, h: 4, w: 1.3, d: 1.0 },
  { x: 0.8, z: 0.75, h: 5, w: 1.2, d: 1.5 },
  { x: -0.85, z: 1.85, h: 4, w: 1.3, d: 1.0 },
];
/** Pale, slightly warm walls: the one thing on the street that is not blue. */
const WALL = { face: '#C9C2B6', band: '#9F9A92', dark: '#263342', roof: '#7E8791', rail: '#E4E0D8' };

function estateModel() {
  const body = kit(), lit = kit(), ground = kit();
  ground.box('#1C3147', [0, 0.01, 0], [3.7, 0.02, 5.2]);
  ground.box('#33485E', [0, 0.014, 0], [0.24, 0.02, 5.2]);
  for (const z of [-0.55, 1.02]) ground.box('#33485E', [-0.9, 0.014, z], [1.9, 0.02, 0.16]);
  ESTATE_BLOCKS.forEach((b, n) => {
    const H = b.h * STOREY + 0.05;
    body.box(WALL.face, [b.x, H / 2, b.z], [b.w, H, b.d]);
    // roof: recessed deck, parapet, stair head and a tank
    body.box(WALL.roof, [b.x, H + 0.005, b.z], [b.w - 0.06, 0.01, b.d - 0.06]);
    for (const s of [-1, 1]) {
      body.box(WALL.rail, [b.x + (s * (b.w - 0.03)) / 2, H + 0.03, b.z], [0.04, 0.07, b.d + 0.01]);
      body.box(WALL.rail, [b.x, H + 0.03, b.z + (s * (b.d - 0.03)) / 2], [b.w + 0.01, 0.07, 0.04]);
    }
    body.box(WALL.band, [b.x + b.w * 0.22, H + 0.09, b.z - b.d * 0.18], [0.3, 0.18, 0.3]);
    body.box(WALL.roof, [b.x - b.w * 0.2, H + 0.05, b.z + b.d * 0.15], [0.22, 0.09, 0.16]);
    for (let f = 0; f < b.h; f++) {
      const y = 0.05 + (f + 0.52) * STOREY;
      body.box(WALL.band, [b.x, 0.05 + f * STOREY, b.z], [b.w + 0.012, 0.022, b.d + 0.012]);
      // four faces: 0 south, 1 north, 2 west, 3 east
      for (let face = 0; face < 4; face++) {
        const across = face < 2 ? b.w : b.d, bays = Math.round(across / 0.3), side = face % 2 ? -1 : 1;
        for (let i = 0; i < bays; i++) {
          const u = ((i + 0.5) / bays - 0.5) * across * 0.94;
          const on = Math.abs(Math.sin((n * 97 + f * 31 + face * 13 + i * 7) * 12.9898) * 43758.5) % 1 < 0.55;
          const balcony = (face === 0 || face === 2) && f > 0 && i % 2 === (n % 2);
          const size = balcony ? [0.17, 0.25] : [0.13, 0.17], wy = balcony ? y - 0.02 : y;
          const out = face < 2 ? side * (b.d / 2 + 0.003) : (face === 2 ? -1 : 1) * (b.w / 2 + 0.003);
          (on ? lit : body).box(on ? '#FFE2AC' : WALL.dark,
            face < 2 ? [b.x + u, wy, b.z + out] : [b.x + out, wy, b.z + u],
            face < 2 ? [size[0], size[1], 0.008] : [0.008, size[1], size[0]]);
          if (balcony) {
            const o = out + Math.sign(out) * 0.06, r = out + Math.sign(out) * 0.115;
            body.box(WALL.rail, face < 2 ? [b.x + u, y - 0.155, b.z + o] : [b.x + o, y - 0.155, b.z + u], face < 2 ? [0.24, 0.018, 0.12] : [0.12, 0.018, 0.24]);
            body.box('#8E9AA6', face < 2 ? [b.x + u, y - 0.1, b.z + r] : [b.x + r, y - 0.1, b.z + u], face < 2 ? [0.24, 0.1, 0.008] : [0.008, 0.1, 0.24]);
          }
        }
      }
    }
  });
  return { body: body.done(), lit: lit.done(), ground: ground.done() };
}
const estate = estateModel();

export function Estate(c: NodeCommonProps) {
  return (
    <group position={ESTATE_ANCHOR} {...pointerHandlers(c)}>
      <mesh geometry={estate.ground} userData={NO_GLOW}><meshLambertMaterial vertexColors /></mesh>
      <Body geometry={estate.body} c={c} />
      <Glow geometry={estate.lit} />
      {c.receiving && <RisingHeat y={0.04} w={3.6} d={5.1} r={0.15} height={1.5} still={c.still} />}
    </group>
  );
}

// ── Heat battery: insulated tanks, and the loop laid in the store's floor ──
/** The way the default view comes from: gauges face it. */
const FACING = (-33 * Math.PI) / 180;

function tankBody() {
  const g = kit(), { x, r, h } = TANKS, y0 = FLOOR_Y;
  g.box('#3B4C5F', [x, y0 + 0.03, 0], [0.8, 0.06, 2.95]);
  for (const z of TANKS.z) {
    g.add('drum', '#B9CAD9', [x, y0 + 0.06 + h / 2, z], [r, h, r]);
    g.add('dome', '#D5E1EC', [x, y0 + 0.06 + h + 0.045, z], [r, 0.09, r]);
    g.add('drum', '#6F8499', [x, y0 + 0.06 + h + 0.12, z], [0.06, 0.08, 0.06]);
    for (const f of [0.08, 0.36, 0.64, 0.92]) g.add('drum', '#8CA2B7', [x, y0 + 0.06 + h * f, z], [r + 0.008, 0.022, r + 0.008]);
    // gauge: a dark slot, filled by the charge
    g.box('#101B27', [x + Math.sin(FACING) * r, y0 + 0.06 + h / 2, z + Math.cos(FACING) * r], [0.1, h * 0.86, 0.025], FACING);
    // branch to the header
    g.add('drum', '#6F8499', [(x + r + BATTERY_X) / 2, BATTERY_ANCHOR[1], z], [0.055, BATTERY_X - x - r, 0.055], [0, 0, Math.PI / 2]);
  }
  g.add('drum', '#6F8499', [BATTERY_X, BATTERY_ANCHOR[1], 0], [0.09, 2.3, 0.09], [Math.PI / 2, 0, 0]);
  return g.done();
}
function gauges() {
  const g = kit(), { x, r } = TANKS;
  for (const z of TANKS.z) g.box(HEAT, [x + Math.sin(FACING) * (r + 0.012), 0.5, z + Math.cos(FACING) * (r + 0.012)], [0.06, 1, 0.02], FACING);
  return g.done();
}
const battery = { body: tankBody(), gauge: gauges() };

export function BatteryVessel({ chargePct, ...c }: NodeCommonProps & { chargePct: number }) {
  const { h } = TANKS, slot = h * 0.82;
  return (
    <group {...pointerHandlers(c)}>
      <Body geometry={battery.body} c={c} />
      {/* heat in store */}
      <mesh geometry={battery.gauge} position={[0, FLOOR_Y + 0.06 + h * 0.09, 0]} scale={[1, Math.max(0.02, (chargePct / 100) * slot), 1]}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <StoreLoop chargePct={chargePct} />
      <group position={[TANKS.x, 0, 0]}>
        {c.receiving && TANKS.z.map((z) => (
          <group key={z} position={[0, 0, z]}><RisingHeat y={FLOOR_Y + 0.07} w={0.68} d={0.68} r={0.34} height={h * 0.85} still={c.still} /></group>
        ))}
      </group>
    </group>
  );
}

/** One pipe, from the header, back and forth across the whole store. */
function loopPath() {
  const y = FLOOR_Y + 0.075, x0 = -2.9, x1 = 6.95, pitch = 0.65, r = pitch / 2, rows = 9;
  const p: Vector3[] = [new Vector3(BATTERY_X, y, -1.1), new Vector3(BATTERY_X, y, -2.6)];
  for (let i = 0; i < rows; i++) {
    const z = -2.6 + i * pitch, east = i % 2 === 0;
    p.push(new Vector3(east ? x0 : x1, y, z), new Vector3(east ? x1 : x0, y, z));
    if (i < rows - 1) for (let k = 1; k < 8; k++) {
      const a = (k / 8) * Math.PI;
      p.push(new Vector3((east ? x1 : x0) + (east ? 1 : -1) * Math.sin(a) * r, y, z + r - Math.cos(a) * r));
    }
  }
  const path = new CurvePath<Vector3>();
  for (let i = 1; i < p.length; i++) path.add(new LineCurve3(p[i - 1], p[i]));
  return path as unknown as Curve<Vector3>;
}

/** The loop shows how full the store is: that share of its length is lit. It
 *  comes in with the opening; closed, it would only sit under the tunnels. */
function StoreLoop({ chargePct }: { chargePct: number }) {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(() => new TubeGeometry(loopPath(), 1100, 0.05, 8), []);
  const material = useMemo(() => new ShaderMaterial({
    transparent: true,
    uniforms: { uFill: { value: chargePct / 100 }, uOpen: { value: 0 }, uHeat: { value: new Color(HEAT) } },
    vertexShader: 'varying float vS; varying vec3 vN; void main() { vS = uv.x; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uHeat; uniform float uFill; uniform float uOpen; varying float vS; varying vec3 vN;
      void main() {
        float on = 1.0 - smoothstep(uFill, uFill + 0.004, vS);
        vec3 col = mix(vec3(0.050, 0.075, 0.105), uHeat, on) * (0.55 + 0.45 * normalize(vN).y);
        gl_FragColor = vec4(col, uOpen);
        #include <colorspace_fragment>
      }`,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);
  useFrame((_, dt) => {
    const u = material.uniforms;
    u.uFill.value += (chargePct / 100 - u.uFill.value) * Math.min(1, dt * 4);
    u.uOpen.value = Math.max(0, layers.open * 2 - 1);
    if (mesh.current) mesh.current.visible = u.uOpen.value > 0;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} raycast={() => null} />;
}

// ── Trains ────────────────────────────────────────────────────────────────

function trainModel() {
  const body = kit(), lit = kit(), car = TRAIN.length / TRAIN.cars, { width: w, height: h } = TRAIN;
  for (let i = 0; i < TRAIN.cars; i++) {
    const x = (i - (TRAIN.cars - 1) / 2) * car;
    body.box('#E4ECF3', [x, h * 0.05, 0], [car * 0.95, h * 0.7, w * 0.9]);
    body.box('#A9BACB', [x, h * 0.43, 0], [car * 0.93, h * 0.1, w * 0.6]);
    body.box('#3C4E60', [x, -h * 0.25, 0], [car * 0.952, h * 0.1, w * 0.91]);
    body.box('#18222C', [x, h * 0.13, 0], [car * 0.9, h * 0.34, w * 0.905]); // window band
    // Bogies, down to the rails.
    for (const end of [-0.33, 0.33]) body.box('#1B2530', [x + end * car, (-h * 0.3 + RAIL_TOP_M / UNIT_M) / 2, 0], [car * 0.2, -RAIL_TOP_M / UNIT_M - h * 0.3, w * 0.66]);
    // Three windows between two doorways, warm: white is for heat on the move.
    for (const [at, size] of [[-0.36, 0.13], [0, 0.32], [0.36, 0.13]]) lit.box('#FFCF7A', [x + at * car, h * 0.13, 0], [car * size, h * 0.24, w * 0.92]);
    for (const at of [-0.225, 0.225]) body.box('#B4C4D3', [x + at * car, h * 0.03, 0], [car * 0.1, h * 0.62, w * 0.915]);
  }
  for (const end of [-1, 1]) {
    const x = (end * TRAIN.length) / 2;
    body.box('#E4ECF3', [x, -h * 0.04, 0], [car * 0.07, h * 0.5, w * 0.82]);
    body.box('#0C141C', [x + end * car * 0.02, h * 0.17, 0], [car * 0.05, h * 0.3, w * 0.72]);
  }
  // Headlamps, on the leading end only: the model runs towards +x.
  for (const z of [-0.29, 0.29]) lit.box('#FFF6DF', [TRAIN.length / 2 + car * 0.036, -h * 0.14, z * w], [car * 0.012, h * 0.11, w * 0.17]);
  return { body: body.done(), lit: lit.done() };
}
const train = trainModel();

/** Light thrown ahead of the train: strongest at the lamps, gone after 14 m. */
const BEAM = 14 / UNIT_M;
const beam = new CylinderGeometry(TRAIN.width * 0.62, TRAIN.width * 0.3, BEAM, 20, 1, true).rotateZ(-Math.PI / 2).translate((TRAIN.length + BEAM) / 2, -TRAIN.height * 0.1, 0);
const beamMaterial = new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, clipping: true, clippingPlanes: CUT,
  vertexShader: `#include <clipping_planes_pars_vertex>
    varying float vT; void main() { vT = 1.0 - uv.y; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
    }`,
  fragmentShader: `#include <clipping_planes_pars_fragment>
    varying float vT; void main() {
    #include <clipping_planes_fragment>
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.6), 0.34 * vT * vT); }`,
});

/** Trains, for scale and life; they carry no data. About 40 km/h: slow
 *  enough to follow. */
const TRAIN_SPEED = 1.4;
/** The near train is in view first; the far one follows. */
const START_X: Record<number, number> = { 0: -5.5, 2: 3.2 };
/** Where each train is now, for the shapes that answer the pointer. */
export const trainX: Record<number, number> = { ...START_X };
export function Train({ row, still }: { row: number; still: boolean }) {
  const ref = useRef<Group>(null);
  const dir = row === 0 ? 1 : -1;
  // Just out of sight at either end, so the wait for the next one is short.
  const reach = TRAIN.length / 2 + 0.6, x0 = BLOCK.x0 - reach, x1 = BLOCK.x1 + reach;
  useFrame((_, dt) => {
    if (still || !ref.current) return;
    let x = ref.current.position.x + dir * Math.min(dt, 0.1) * TRAIN_SPEED;
    if (x > x1) x = x0;
    if (x < x0) x = x1;
    ref.current.position.x = trainX[row] = x;
  });
  return (
    <group ref={ref} position={[START_X[row], rowY(ARTERY_Z[row]), ARTERY_Z[row]]} rotation={[0, dir > 0 ? 0 : Math.PI, 0]}>
      <mesh geometry={train.body} raycast={() => null} userData={NO_GLOW}><meshStandardMaterial vertexColors roughness={0.5} metalness={0.1} emissive="#26323E" clippingPlanes={CUT} /></mesh>
      <mesh geometry={train.lit} raycast={() => null}><meshBasicMaterial vertexColors clippingPlanes={CUT} /></mesh>
      <mesh geometry={beam} material={beamMaterial} raycast={() => null} userData={NO_GLOW} />
    </group>
  );
}

// ── Contact shadows ───────────────────────────────────────────────────────
/** Soft dark pads where things meet the ground: [x, z, width, depth, reach].
 *  Pushed a little away from the light, which comes from the south-west. */
export function Shadows({ pads, y }: { pads: [number, number, number, number, number][]; y: number }) {
  const geometry = useMemo(() => {
    const pos: number[] = [], local: number[] = [], half: number[] = [];
    for (const [x, z, w, d, r] of pads) {
      const X = w / 2 + r, Z = d / 2 + r;
      for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) {
        pos.push(x + a * X + r * 0.35, y, z + b * Z - r * 0.35); local.push(a * X, b * Z); half.push(w / 2, d / 2, r);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aLocal', new Float32BufferAttribute(local, 2));
    g.setAttribute('aHalf', new Float32BufferAttribute(half, 3));
    return g;
  }, [pads, y]);
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute vec2 aLocal; attribute vec3 aHalf; varying vec2 vL; varying vec3 vH; void main() { vL = aLocal; vH = aHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vL; varying vec3 vH;
      void main() { float d = length(max(abs(vL) - vH.xy, 0.0)) / vH.z; float a = 1.0 - smoothstep(0.0, 1.0, d); gl_FragColor = vec4(0.0, 0.004, 0.012, 0.62 * a * a); }`,
  }), []);
  return <mesh geometry={geometry} material={material} userData={NO_GLOW} raycast={() => null} renderOrder={1} />;
}
