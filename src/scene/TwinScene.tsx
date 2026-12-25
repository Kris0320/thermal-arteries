// ── Area B — the connected thermal-network twin ───────────────────────────
// Two INDEPENDENT visual channels, never sharing one signal:
//   • HUE    = thermal state, per segment (thermal.ts) — blue↔green only.
//   • MOTION = active routing (flow bands) — a SECONDARY, restrained signal.
//
// Pass 2 rebalances the hierarchy: in Pass 1 the routing sleeves were bright,
// dense and additive, which read as a glowing circuit board and buried the
// thermal layer they sit on. The pipe material is now unambiguously the
// primary layer; routing is a sparse travelling highlight over it.
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  Color,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  FrontSide,
  Plane,
  Vector3,
  type Group,
  type Texture,
} from 'three';
import { SCENE_TOKENS } from '../ui/tokens';
import { useTwin, type AssetId } from '../state/twinStore';
import { selectHeatDestination } from '../state/selectors';
import {
  EDGES,
  JUNCTIONS,
  FARM_ANCHORS,
  BATTERY_ANCHOR,
  ESTATE_ANCHOR,
  ROUTE_EDGES,
  PIPE_Y,
  PIPE_R,
  BLOCK,
  BATTERY_X,
  ESTATE_X,
  FLOOR_Y,
  STREET_Y,
  TRAIN,
  rowY,
  ARTERY_X0,
  ARTERY_X1,
  ARTERY_Z,
  flowDirection,
  type PipeEdge,
} from './network';
import { segmentTempC, thermalColor } from './thermal';
import { LabelLayer, type LabelEntry } from './LabelLayer';
import { Ground } from './Ground';
import { Street } from './Street';
import { Layer, Stretch } from './Layer';
import { layers, lift, stepLayers, type LayerName } from './layers';

/** Structural, non-semantic. Hue is reserved for state, so nodes stay neutral. */
const STRUCT = '#C9D8E6';
const STRUCT_DIM = '#6F8499';
const STRUCT_DEEP = '#3C4E61';
const BRICK = '#8FA9C2';
const PLANT = '#A9C08F';
const EMPHASIS = SCENE_TOKENS.accent;
/** Hover sits between rest and selected, so pointing never looks like picking. */
const HOVER = '#FFFFFF';
/** Travelling highlight: white, added over the hue, so it blooms. */
const ROUTE_INK = '#FFFFFF';

const UP = new Vector3(0, 1, 0);

/** Routing appearance: sparse white bands travelling over the thermal hue. */
const ROUTE = {
  opacity: 1,
  radiusScale: 1.02,
  bandsPerUnit: 0.6,
  speed: 0.5,
} as const;

/** Midpoint / length / rotation for a cylinder spanning two points. */
function edgeTransform(from: [number, number, number], to: [number, number, number]) {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const dir = new Vector3().subVectors(b, a);
  const length = dir.length();
  const mid = new Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quaternion = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return { mid, length, quaternion };
}

/**
 * Sparse band: a narrow soft pulse occupying ~16% of the tile, the rest clear.
 * The long transparent tail is what creates spacing between travelling bands.
 */
function useBandTexture(): Texture {
  return useMemo(() => {
    const H = 128;
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 4, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.42, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.58, 'rgba(255,255,255,0)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, H);
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    return tex;
  }, []);
}

// ── Pipe: carries THERMAL HUE only — the PRIMARY layer ────────────────────
/** Lit glass: a dark core, a bright rim and a bright lining ring every tile.
 *  Self-lit, so the hue is exact and does not depend on scene lighting. */
const RING_PITCH = 0.24;
function Pipe({ edge, tempC, glass = 0.86 }: { edge: PipeEdge; tempC: number; glass?: number }) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const color = useMemo(() => new Color(), []);
  const [outer, inside] = useMemo(
    () => [false, true].map((inner) =>
      new ShaderMaterial({
        side: inner ? BackSide : FrontSide,
        transparent: !inner,
        uniforms: { uColor: { value: color }, uLen: { value: length }, uGlass: { value: inner ? 1 : glass }, uDim: { value: inner ? 0.22 : 1 } },
        vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY; uniform float uLen;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y + uLen * 0.5;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform vec3 uColor; uniform float uGlass; uniform float uDim; varying vec3 vN; varying vec3 vV; varying float vY;
          void main() {
            float facing = abs(dot(normalize(vN), normalize(vV)));
            float rim = pow(1.0 - facing, 2.2);
            float c = vY / ${RING_PITCH.toFixed(2)};
            float d = abs(fract(c) - 0.5);
            float ring = smoothstep(0.42 - fwidth(c), 0.44, d);
            float top = 0.5 + 0.5 * normalize(vN).y;
            // Highlights go towards white, not past 1.0: clipping one channel would
            // shift the hue, and hue is the temperature reading.
            vec3 col = uColor * (0.34 + 0.42 * top);
            col = mix(col, mix(uColor, vec3(1.0), 0.22), clamp(rim * 0.9 + ring * 0.6, 0.0, 1.0));
            gl_FragColor = vec4(col * uDim, clamp(uGlass + rim * 0.7 + ring * 0.45, 0.0, 1.0));
            #include <colorspace_fragment>
          }`,
      }),
    ),
    [length, glass, color],
  );
  thermalColor(tempC, color);
  return (
    <group position={mid} quaternion={quaternion}>
      <mesh material={inside}>
        <cylinderGeometry args={[edge.radius * 0.96, edge.radius * 0.96, length, 40, 1, true]} />
      </mesh>
      <mesh material={outer}>
        <cylinderGeometry args={[edge.radius, edge.radius, length, 40, 1, true]} />
      </mesh>
    </group>
  );
}

/** Purely visual run-ons: the outer arteries carry on to the cut faces of the
 *  block, at the temperature of the segment they continue. */
const RUN_ONS: { source: string; edge: PipeEdge }[] = [0, 2].flatMap((row) => {
  const z = ARTERY_Z[row], y = rowY(z);
  const run = (id: string, x0: number, x1: number): PipeEdge => ({ id, kind: 'artery', from: [x0, y, z], to: [x1, y, z], radius: PIPE_R, row });
  return [
    { source: `artery-${row}-0`, edge: run(`on-w-${row}`, BLOCK.x0, ARTERY_X0) },
    { source: `artery-${row}-2`, edge: run(`on-e-${row}`, ARTERY_X1, BLOCK.x1) },
  ];
});
/** Trains run through the block and are cut off cleanly at its faces. */
const CUT = [new Plane(new Vector3(1, 0, 0), -BLOCK.x0), new Plane(new Vector3(-1, 0, 0), BLOCK.x1)];
/** The outer arteries are running tunnels, so their glass is clearer. */
const TUNNEL_GLASS = 0.3;

/** A tube train at true size. Scale cue and life only; it carries no data. */
function Train({ row, still }: { row: number; still: boolean }) {
  const ref = useRef<Group>(null);
  const dir = row === 0 ? 1 : -1;
  const x0 = BLOCK.x0 - 4, x1 = BLOCK.x1 + TRAIN.length + 4;
  const start = row === 0 ? 1.4 : 9;
  useFrame((_, dt) => {
    if (still || !ref.current) return;
    let x = ref.current.position.x + dir * Math.min(dt, 0.1) * 1.25; // about 36 km/h
    if (x > x1) x = x0;
    if (x < x0) x = x1;
    ref.current.position.x = x;
  });
  const car = TRAIN.length / TRAIN.cars;
  const { width: w, height: h } = TRAIN;
  return (
    <group ref={ref} position={[start, rowY(ARTERY_Z[row]) - 0.015, ARTERY_Z[row]]}>
      {Array.from({ length: TRAIN.cars }, (_, i) => (
        <group key={i} position={[-(i + 0.5) * car, 0, 0]}>
          <mesh><boxGeometry args={[car * 0.965, h * 0.92, w * 0.9]} /><meshStandardMaterial color="#8CA0B4" roughness={0.5} metalness={0.3} clippingPlanes={CUT} /></mesh>
          {/* six window bays a car, both sides */}
          {Array.from({ length: 6 }, (_, k) => (
            <mesh key={k} position={[(k - 2.5) * car * 0.155, h * 0.1, 0]}>
              <boxGeometry args={[car * 0.115, h * 0.3, w * 0.92]} /><meshBasicMaterial color="#FFF3DC" clippingPlanes={CUT} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ── Flow band: ROUTING MOTION only — the SECONDARY layer ──────────────────
function FlowBand({
  edge,
  direction,
  band,
}: {
  edge: PipeEdge;
  direction: number;
  band: Texture;
}) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const tex = useMemo(() => {
    const t = band.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1, Math.max(1, Math.round(length * ROUTE.bandsPerUnit)));
    return t;
  }, [band, length]);

  useFrame((_, dt) => {
    tex.offset.y = (tex.offset.y - direction * dt * ROUTE.speed) % 1;
  });

  return (
    <mesh position={mid} quaternion={quaternion} renderOrder={2}>
      <cylinderGeometry
        args={[edge.radius * ROUTE.radiusScale, edge.radius * ROUTE.radiusScale, length, 14, 1, true]}
      />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={ROUTE.opacity}
        blending={AdditiveBlending}
        depthWrite={false}
        color={ROUTE_INK}
      />
    </mesh>
  );
}

/** Uprights between layers: shaft, and the routing cue that travels in it. */
interface Riser { id: string; x: number; z: number; y0: number; from: LayerName; y1: number; to: LayerName }
const RISERS: Riser[] = [
  ...FARM_ANCHORS.map((f): Riser => ({ id: `riser-${f.id}`, x: f.base[0], z: f.base[2], y0: f.base[1], from: 'tunnels', y1: STREET_Y, to: 'surface' })),
  { id: 'riser-estate', x: ESTATE_X, z: 0, y0: PIPE_Y, from: 'tunnels', y1: STREET_Y + 0.02, to: 'surface' },
  // Closed, this one is hidden inside the vessel: the battery sits at tunnel depth.
  { id: 'riser-battery', x: BATTERY_X, z: 0, y0: BATTERY_ANCHOR[1], from: 'store', y1: PIPE_Y, to: 'tunnels' },
];

function RiserBand({ riser, direction, band, still }: { riser: Riser; direction: number; band: Texture; still: boolean }) {
  const tex = useMemo(() => {
    const t = band.clone();
    t.needsUpdate = true;
    return t;
  }, [band]);
  useFrame((_, dt) => {
    const length = Math.max(0.1, riser.y1 + lift(riser.to) - riser.y0 - lift(riser.from));
    tex.repeat.y = Math.max(1, length * ROUTE.bandsPerUnit);
    if (!still) tex.offset.y = (tex.offset.y - direction * dt * ROUTE.speed) % 1;
  });
  return (
    <Stretch {...riser} radius={PIPE_R * 0.5 * 1.04} open renderOrder={2}>
      <meshBasicMaterial map={tex} transparent blending={AdditiveBlending} depthWrite={false} color={ROUTE_INK} />
    </Stretch>
  );
}

/** Advances the opening before anything reads it this frame. */
function LayerClock({ expanded, instant }: { expanded: boolean; instant: boolean }) {
  layers.target = expanded ? 1 : 0;
  useFrame((_, dt) => stepLayers(dt, instant), -3);
  return null;
}

const LAYER_NAMES: { name: LayerName; y: number; title: string; note: string }[] = [
  { name: 'surface', y: STREET_Y - 0.6, title: 'Surface', note: 'Uses the heat' },
  { name: 'tunnels', y: FLOOR_Y, title: 'Tunnels', note: 'Collects the heat' },
  { name: 'store', y: FLOOR_Y - 0.14, title: 'Heat store', note: 'Keeps the heat' },
];

/** Still cue (reduced motion, or inert): a static collar at the edge midpoint marking the route,
 *  so the active path stays discoverable with no movement at all. */
function RouteMarker({ edge }: { edge: PipeEdge }) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  return (
    <mesh position={mid} quaternion={quaternion} renderOrder={2}>
      <cylinderGeometry
        args={[edge.radius * 1.09, edge.radius * 1.09, Math.min(0.34, length * 0.28), 14, 1, true]}
      />
      <meshBasicMaterial color={ROUTE_INK} transparent opacity={0.4} depthWrite={false} />
    </mesh>
  );
}

// ── Selection affordance: neutral, never a hue change ─────────────────────
function SelectionRing({ y, radius }: { y: number; radius: number }) {
  return (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[radius, 0.025, 8, 56]} />
      <meshBasicMaterial color={EMPHASIS} />
    </mesh>
  );
}

/** Where the heat is going right now: glowing rings that climb the node.
 *  White, never a thermal hue. With motion off they hold still. */
function ReceivingRings({ y, radius, height, still }: { y: number; radius: number; height: number; still: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (still) return;
    ref.current?.children.forEach((m, i) => {
      if (i === 0) return;
      const t = (clock.elapsedTime * 0.28 + i / 2) % 1;
      m.position.y = y + t * height;
      (m as any).material.opacity = Math.sin(t * Math.PI);
    });
  });
  return (
    <group ref={ref}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, y + (i * height) / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius, i ? 0.014 : 0.024, 6, 72]} />
          <meshBasicMaterial color="#EAF5FF" transparent opacity={i ? 0.6 : 1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

// ── Shared node behaviour ─────────────────────────────────────────────────
interface NodeCommonProps {
  selected: boolean;
  hovered: boolean;
  receiving: boolean;
  still: boolean;
  /** When false no handlers are attached at all, so r3f has nothing to raycast. */
  interactive: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}

const bodyTone = (c: NodeCommonProps, rest = STRUCT) =>
  c.selected ? '#FFFFFF' : c.hovered ? HOVER : rest;

function pointerHandlers(c: NodeCommonProps) {
  if (!c.interactive) return {};
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      c.onSelect();
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      c.onHover(true);
    },
    onPointerOut: () => c.onHover(false),
  };
}

// ── Farms: glasshouses at street level, on a shaft up from the tunnels ────
/** About 11 x 8 m and four growing floors: a small building, to scale. */
const FARM = { w: 1.35, d: 1.0, floors: 4, gap: 0.34 };

function FarmTower({ anchor, supplyPct, ...c }: NodeCommonProps & { anchor: [number, number, number]; supplyPct: number }) {
  const frame = bodyTone(c);
  const { w, d, floors, gap } = FARM;
  const top = floors * gap;
  const growth = supplyPct / 100; // supply reads as crop height, not colour
  return (
    <group position={[anchor[0], STREET_Y, anchor[2]]} {...pointerHandlers(c)}>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
        <mesh key={`${x}${z}`} position={[(x * w) / 2, top / 2, (z * d) / 2]}>
          <boxGeometry args={[0.035, top, 0.035]} /><meshStandardMaterial color={frame} roughness={0.6} />
        </mesh>
      )))}
      {Array.from({ length: floors }, (_, i) => (
        <group key={i} position={[0, i * gap, 0]}>
          <mesh position={[0, 0.02, 0]}><boxGeometry args={[w, 0.035, d]} /><meshStandardMaterial color={frame} roughness={0.6} /></mesh>
          {/* rows of crops */}
          {[-0.36, -0.12, 0.12, 0.36].map((z) => (
            <mesh key={z} position={[0, 0.04 + (0.05 + growth * 0.12) / 2, z * d]}>
              <boxGeometry args={[w * 0.9, 0.05 + growth * 0.12, d * 0.13]} />
              <meshStandardMaterial color={PLANT} emissive={PLANT} emissiveIntensity={0.25} roughness={0.95} />
            </mesh>
          ))}
          {/* grow lights */}
          <mesh position={[0, gap - 0.03, 0]}><boxGeometry args={[w * 0.92, 0.014, d * 0.92]} /><meshBasicMaterial color="#FFF6E0" /></mesh>
        </group>
      ))}
      <mesh position={[0, top + 0.02, 0]}><boxGeometry args={[w + 0.05, 0.04, d + 0.05]} /><meshStandardMaterial color={frame} roughness={0.6} /></mesh>
      <mesh position={[0, top / 2, 0]}>
        <boxGeometry args={[w + 0.02, top, d + 0.02]} />
        <meshBasicMaterial color="#9CCBF0" transparent opacity={0.1} depthWrite={false} />
      </mesh>
      {c.receiving && <ReceivingRings y={0.02} radius={1.0} height={top} still={c.still} />}
      {c.selected && <SelectionRing y={0.03} radius={0.94} />}
    </group>
  );
}

// ── Battery: ribbed thermal-storage vessel on saddles ─────────────────────
function BatteryVessel({ chargePct, ...c }: NodeCommonProps & { chargePct: number }) {
  const body = bodyTone(c);
  const fill = Math.max(0.03, (chargePct / 100) * 0.5);
  return (
    <group
      position={BATTERY_ANCHOR}
      {...pointerHandlers(c)}
    >
      {/* Horizontal storage drum. Deliberately NOT the dashboard's warning
          amber — a healthy battery must never read as an active alarm. */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.35, 0.35, 0.9, 32]} />
        <meshStandardMaterial color={body} roughness={0.5} metalness={0.2} />
      </mesh>
      {/* end caps */}
      {[-0.47, 0.47].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.31, 0.08, 32]} />
          <meshStandardMaterial color={STRUCT_DIM} roughness={0.62} metalness={0.12} />
        </mesh>
      ))}
      {/* ribs */}
      {[-0.16, 0.16].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.365, 0.365, 0.04, 32]} />
          <meshStandardMaterial color={STRUCT_DEEP} roughness={0.75} />
        </mesh>
      ))}
      {/* saddle supports — grounds the vessel */}
      {[-0.22, 0.22].map((x) => (
        <mesh key={`s${x}`} position={[x, -0.28, 0]}>
          <boxGeometry args={[0.12, 0.22, 0.42]} />
          <meshStandardMaterial color={STRUCT_DEEP} roughness={0.78} />
        </mesh>
      ))}
      {/* plinth down to the floor of the block */}
      <mesh position={[0, (FLOOR_Y - BATTERY_ANCHOR[1] - 0.39) / 2, 0]}><boxGeometry args={[1.3, BATTERY_ANCHOR[1] - 0.39 - FLOOR_Y, 0.9]} /><meshStandardMaterial color="#3E444C" roughness={0.95} /></mesh>
      {/* charge as a quantity band in neutral ink — not a state hue */}
      <mesh position={[-0.3 + fill / 2, 0, 0.36]}>
        <boxGeometry args={[fill, 0.07, 0.02]} />
        <meshBasicMaterial color={EMPHASIS} transparent opacity={0.8} />
      </mesh>
      {c.receiving && <ReceivingRings y={-0.36} radius={0.78} height={0.85} still={c.still} />}
      {c.selected && <SelectionRing y={-0.34} radius={0.68} />}
    </group>
  );
}

// ── Estate: housing at street level, above the end of the network ─────────
/** 3 m storeys; four to six of them, as on many inner London estates. */
const STOREY = 3 / 8;
const ESTATE_BLOCKS = [
  { x: -0.85, z: -1.6, h: 4, w: 1.3, d: 1.0 },
  { x: 0.8, z: -1.2, h: 6, w: 1.2, d: 1.2 },
  { x: -0.85, z: 0.15, h: 4, w: 1.3, d: 1.0 },
  { x: 0.8, z: 0.75, h: 5, w: 1.2, d: 1.5 },
  { x: -0.85, z: 1.85, h: 4, w: 1.3, d: 1.0 },
].map((b) => ({ ...b, h: b.h * STOREY + 0.06 }));

/** One storey of flats: lit and unlit windows, repeated along each face. */
function useWindowTexture(): Texture {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 16;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#5F7387';
    ctx.fillRect(0, 0, 256, 16);
    [1, 0, 1, 1, 0, 1].forEach((lit, i) => {
      ctx.fillStyle = lit ? '#E9D9B4' : '#1B2A3A';
      ctx.fillRect(i * 42.6 + 9, 0, 24, 16);
    });
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
}

function Estate(c: NodeCommonProps) {
  const windows = useWindowTexture();
  const body = bodyTone(c, BRICK);
  return (
    <group position={ESTATE_ANCHOR} {...pointerHandlers(c)}>
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[3.7, 0.024, 5.2]} />
        <meshStandardMaterial color="#16273A" roughness={1} />
      </mesh>
      {/* abstracted housing blocks — a civic destination, not a real development */}
      {ESTATE_BLOCKS.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.h / 2, 0]}>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={body} roughness={0.85} />
          </mesh>
          {/* window bands, one per storey */}
          {Array.from({ length: Math.floor((b.h - 0.06) / STOREY) }).map((_, k) => (
            <mesh key={k} position={[0, 0.21 + k * STOREY, 0]}>
              <boxGeometry args={[b.w * 1.01, 0.15, b.d * 1.01]} />
              <meshBasicMaterial map={windows} />
            </mesh>
          ))}
          <mesh position={[0, b.h + 0.012, 0]}>
            <boxGeometry args={[b.w * 1.04, 0.04, b.d * 1.04]} />
            <meshStandardMaterial color="#C9D8E6" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {c.receiving && <ReceivingRings y={0.03} radius={2.5} height={2} still={c.still} />}
      {c.selected && <SelectionRing y={0.04} radius={2.36} />}
    </group>
  );
}

// ── Network assembly ──────────────────────────────────────────────────────
export function TwinScene({
  reducedMotion,
  interactive,
  insetX,
  expanded,
}: {
  expanded: boolean;
  insetX: number;
  reducedMotion: boolean;
  interactive: boolean;
}) {
  const ambientTempC = useTwin((s) => s.ambientTempC);
  const farms = useTwin((s) => s.farms);
  const heatBatteryChargePct = useTwin((s) => s.heatBatteryChargePct);
  const estateFeedCurrentTempC = useTwin((s) => s.estateFeedCurrentTempC);
  const estateFeedTargetTempC = useTwin((s) => s.estateFeedTargetTempC);
  const selectedAssetId = useTwin((s) => s.selectedAssetId);
  const selectAsset = useTwin((s) => s.selectAsset);
  const destination = useTwin(selectHeatDestination);

  /** Hover is LOCAL by contract — never written to the store. */
  const [hovered, setHovered] = useState<AssetId | null>(null);

  /** A node that goes away under the pointer never sends pointerout, and the
   *  out of one node may land after the over of the next: only clear your own. */
  const hoverHandler = (id: AssetId) => (v: boolean) =>
    setHovered((h) => (v ? id : h === id ? null : h));
  const toggle = (id: AssetId) => () => selectAsset(selectedAssetId === id ? null : id);
  useEffect(() => {
    if (!interactive) setHovered(null);
  }, [interactive]);

  const canvasEl = useThree((s) => s.gl.domElement);
  useEffect(() => {
    canvasEl.style.cursor = hovered ? 'pointer' : '';
  }, [canvasEl, hovered]);

  const band = useBandTexture();

  const farmAnchors = useMemo(() => FARM_ANCHORS.map((f) => f.base as [number, number, number]), []);

  // THERMAL: ambient + stable per-edge offset + adjacent farm temps only.
  const temps = useMemo(
    () => new Map(EDGES.map((e) => [e.id, segmentTempC(e, ambientTempC, farms, farmAnchors)])),
    [ambientTempC, farms, farmAnchors],
  );

  /** Static collars replace the travelling bands: on request, or when inert. */
  const still = reducedMotion || !interactive;

  // ROUTING: derived from destination only.
  const activeEdges = useMemo(
    () => (destination === 'paused' ? new Set<string>() : new Set(ROUTE_EDGES[destination])),
    [destination],
  );

  const labels: LabelEntry[] = [
    ...FARM_ANCHORS.map((a, i) => ({
      id: a.id,
      name: `Farm ${i + 1}`,
      value: `${(farms[i]?.tempC ?? 0).toFixed(1)}°C`,
    })),
    { id: 'heat-battery', name: 'Heat battery', value: `${Math.round(heatBatteryChargePct)}%` },
    {
      id: 'estate',
      name: 'Housing estate',
      value: `${estateFeedCurrentTempC.toFixed(1)}°C → ${Math.round(estateFeedTargetTempC)}°C`,
    },
  ];

  const nodeProps = (id: AssetId): NodeCommonProps => ({
    selected: selectedAssetId === id,
    hovered: hovered === id,
    receiving:
      (destination === 'farms' && id.startsWith('farm-')) ||
      (destination === 'battery' && id === 'heat-battery') ||
      (destination === 'estate' && id === 'estate'),
    interactive,
    still,
    onSelect: toggle(id),
    onHover: hoverHandler(id),
  });

  return (
    <group onPointerMissed={interactive ? () => selectAsset(null) : undefined}>
      <LayerClock expanded={expanded} instant={reducedMotion} />
      <Ground />

      <Layer name="tunnels">
        {/* PRIMARY layer — thermal hue */}
        {EDGES.map((e) => (
          <Pipe key={e.id} edge={e} tempC={temps.get(e.id)!} glass={e.kind === 'artery' && e.row !== 1 ? TUNNEL_GLASS : undefined} />
        ))}
        {RUN_ONS.map((r) => (
          <Pipe key={r.edge.id} edge={r.edge} tempC={temps.get(r.source)!} glass={TUNNEL_GLASS} />
        ))}
        {[0, 2].map((row) => (
          <Train key={row} row={row} still={still} />
        ))}
        {/* cut ends of the running tunnels: the lining, seen square on */}
        {[0, 2].flatMap((row) => [BLOCK.x0, BLOCK.x1].map((x) => (
          <mesh key={`${row}${x}`} position={[x, rowY(ARTERY_Z[row]), ARTERY_Z[row]]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[PIPE_R, 0.024, 10, 48]} /><meshStandardMaterial color={STRUCT} roughness={0.6} />
          </mesh>
        )))}

        {/* Junction collars: short sleeves along the artery, not spheres —
            reads as a fitting joining the runs. */}
        {JUNCTIONS.map((p, i) => (
          <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[PIPE_R * 1.12, PIPE_R * 1.12, 0.56, 32]} />
            <meshStandardMaterial color={STRUCT_DIM} roughness={0.7} metalness={0.1} />
          </mesh>
        ))}
        {/* elbows where the centre artery turns up to the estate and down to the store */}
        {[ESTATE_X, BATTERY_X].map((x) => (
          <mesh key={x} position={[x, PIPE_Y, 0]}>
            <sphereGeometry args={[PIPE_R * 1.02, 24, 16]} /><meshStandardMaterial color={STRUCT_DIM} roughness={0.7} metalness={0.1} />
          </mesh>
        ))}

        {/* SECONDARY layer — routing */}
        {destination !== 'paused' && EDGES.filter((e) => activeEdges.has(e.id)).map((e) =>
          still ? <RouteMarker key={`route-${e.id}`} edge={e} />
            : <FlowBand key={`route-${e.id}`} edge={e} direction={flowDirection(e.id, destination)} band={band} />,
        )}
      </Layer>

      {RISERS.map((r) => (
        <Stretch key={r.id} {...r} radius={PIPE_R * 0.5}><meshStandardMaterial color={STRUCT_DIM} roughness={0.6} metalness={0.2} /></Stretch>
      ))}
      {destination !== 'paused' && RISERS.filter((r) => activeEdges.has(r.id)).map((r) => (
        <RiserBand key={`route-${r.id}`} riser={r} direction={flowDirection(r.id, destination)} band={band} still={still} />
      ))}

      <Layer name="surface">
        <Street />
        {FARM_ANCHORS.map((a, i) => (
          <FarmTower key={a.id} anchor={a.base} supplyPct={farms[i]?.heatSupplyPct ?? 0} {...nodeProps(a.id)} />
        ))}
        <Estate {...nodeProps('estate')} />
      </Layer>
      <Layer name="store">
        <BatteryVessel chargePct={heatBatteryChargePct} {...nodeProps('heat-battery')} />
      </Layer>
      {LAYER_NAMES.map((l) => (
        <Layer key={l.name} name={l.name}>
          <Html position={[BLOCK.x0, l.y, BLOCK.z0]} zIndexRange={[10, 0]} pointerEvents="none">
            <div className="layer-name" data-open={expanded || undefined}><strong>{l.title}</strong><span>{l.note}</span></div>
          </Html>
        </Layer>
      ))}

      <LabelLayer
        entries={labels}
        selectedId={selectedAssetId}
        hoveredId={hovered}
        reducedMotion={reducedMotion}
        insetX={insetX}
      />
    </group>
  );
}
