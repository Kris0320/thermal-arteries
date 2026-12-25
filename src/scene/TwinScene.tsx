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
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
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
  PIT,
  ARTERY_X0,
  ARTERY_X1,
  ARTERY_Z,
  flowDirection,
  type PipeEdge,
} from './network';
import { segmentTempC, thermalColor } from './thermal';
import { LabelLayer, type LabelEntry } from './LabelLayer';
import { Ground } from './Ground';

/** Structural, non-semantic. Hue is reserved for state, so nodes stay neutral. */
const STRUCT = '#C9D8E6';
const STRUCT_DIM = '#6F8499';
const STRUCT_DEEP = '#3C4E61';
const BRICK = '#8FA9C2';
const PLANT = '#DCE6D0';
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
function Pipe({ edge, tempC }: { edge: PipeEdge; tempC: number }) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uColor: { value: new Color() }, uLen: { value: length } },
        vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY; uniform float uLen;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y + uLen * 0.5;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying float vY;
          void main() {
            float facing = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
            float rim = pow(1.0 - facing, 2.2);
            float c = vY / ${RING_PITCH.toFixed(2)};
            float d = abs(fract(c) - 0.5);
            float ring = smoothstep(0.42 - fwidth(c), 0.44, d);
            float top = 0.5 + 0.5 * normalize(vN).y;
            // Highlights go towards white, not past 1.0: clipping one channel would
            // shift the hue, and hue is the temperature reading.
            vec3 col = uColor * (0.34 + 0.42 * top);
            col = mix(col, mix(uColor, vec3(1.0), 0.22), clamp(rim * 0.9 + ring * 0.6, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [length],
  );
  thermalColor(tempC, material.uniforms.uColor.value);
  return (
    <mesh position={mid} quaternion={quaternion} material={material}>
      <cylinderGeometry args={[edge.radius, edge.radius, length, 40]} />
    </mesh>
  );
}

/** Light spilling on the pit floor under a pipe, in the pipe's own hue. */
function FloorGlow({ edge, tempC, tex }: { edge: PipeEdge; tempC: number; tex: Texture }) {
  const { mid, length } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const alongX = Math.abs(edge.to[0] - edge.from[0]) > 0.01;
  return (
    <mesh position={[mid.x, 0.006, mid.z]} rotation={[-Math.PI / 2, 0, alongX ? 0 : Math.PI / 2]}>
      <planeGeometry args={[length, 1.7]} />
      <meshBasicMaterial map={tex} color={thermalColor(tempC)} transparent opacity={0.5} blending={AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}
function useGlowTexture(): Texture {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    [[0, 0], [0.25, 0.16], [0.5, 1], [0.75, 0.16], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    return new CanvasTexture(c);
  }, []);
}

/** Purely visual run-ons, so the arteries leave through the pit walls. Each
 *  takes the temperature of the segment it continues. */
const RUN_ONS: { source: string; edge: PipeEdge }[] = [0, 2].flatMap((row) => [
  { source: `artery-${row}-0`, edge: { id: `on-w-${row}`, kind: 'artery' as const, from: [PIT.x0, PIPE_Y, ARTERY_Z[row]] as [number, number, number], to: [ARTERY_X0, PIPE_Y, ARTERY_Z[row]] as [number, number, number], radius: PIPE_R, row } },
  { source: `artery-${row}-2`, edge: { id: `on-e-${row}`, kind: 'artery' as const, from: [ARTERY_X1, PIPE_Y, ARTERY_Z[row]] as [number, number, number], to: [PIT.x1, PIPE_Y, ARTERY_Z[row]] as [number, number, number], radius: PIPE_R, row } },
]);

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

// ── Farms: stacked-tray heat-exchanger modules ────────────────────────────
function FarmTower({
  anchor,
  supplyPct,
  ...c
}: NodeCommonProps & {
  anchor: [number, number, number];
  supplyPct: number;
}) {
  const body = bodyTone(c);
  const trays = 4;
  const trayGap = 0.18;
  const base = 0.72;
  const growth = (supplyPct / 100) * 0.16; // supply reads as tray depth, not colour
  const top = base + trays * trayGap;

  return (
    <group
      position={[anchor[0], 0, anchor[2]]}
      {...pointerHandlers(c)}
    >
      {/* riser off the network */}
      <mesh position={[0, (PIPE_Y + base) / 2, 0]}>
        <cylinderGeometry args={[PIPE_R * 0.5, PIPE_R * 0.5, base - PIPE_Y + 0.1, 12]} />
        <meshStandardMaterial color={STRUCT_DIM} roughness={0.66} metalness={0.06} />
      </mesh>
      {/* two slim uprights — the frame the trays sit in */}
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, base + (trays * trayGap) / 2, 0]}>
          <boxGeometry args={[0.035, trays * trayGap + 0.08, 0.035]} />
          <meshStandardMaterial color={STRUCT_DEEP} roughness={0.72} />
        </mesh>
      ))}
      {/* stacked growing trays — modular rhythm, all three farms identical in kind */}
      {Array.from({ length: trays }).map((_, i) => (
        <mesh key={i} position={[0, base + 0.05 + i * trayGap, 0]}>
          <boxGeometry args={[0.42, 0.04, 0.34]} />
          <meshStandardMaterial color={body} roughness={0.6} />
        </mesh>
      ))}
      {/* crop canopy: depth grows with heat supply; sage, not the thermal green */}
      {Array.from({ length: trays }).map((_, i) => (
        <mesh key={`crop${i}`} position={[0, base + 0.07 + i * trayGap + (0.05 + growth * 0.3) / 2, 0]}>
          <boxGeometry args={[0.37, 0.05 + growth * 0.3, 0.29]} />
          <meshStandardMaterial color={PLANT} emissive={PLANT} emissiveIntensity={0.28} roughness={0.95} />
        </mesh>
      ))}
      {/* capping plate */}
      <mesh position={[0, top + 0.02, 0]}>
        <boxGeometry args={[0.46, 0.03, 0.38]} />
        <meshStandardMaterial color={STRUCT_DIM} roughness={0.6} />
      </mesh>
      {c.receiving && <ReceivingRings y={base - 0.05} radius={0.46} height={0.85} still={c.still} />}
      {c.selected && <SelectionRing y={base - 0.04} radius={0.42} />}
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
const ESTATE_BLOCKS = [
  { x: -0.3, z: -0.62, h: 0.42, w: 0.5, d: 0.34 },
  { x: 0.28, z: -0.42, h: 0.78, w: 0.36, d: 0.36 },
  { x: -0.3, z: 0.02, h: 0.42, w: 0.5, d: 0.34 },
  { x: 0.28, z: 0.3, h: 0.58, w: 0.36, d: 0.5 },
  { x: -0.3, z: 0.64, h: 0.42, w: 0.5, d: 0.34 },
];
const STOREY = 0.14;

function Estate(c: NodeCommonProps) {
  const body = bodyTone(c, BRICK);
  return (
    <group position={ESTATE_ANCHOR} {...pointerHandlers(c)}>
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[1.35, 0.024, 2]} />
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
            <mesh key={k} position={[0, 0.1 + k * STOREY, 0]}>
              <boxGeometry args={[b.w * 1.015, 0.045, b.d * 1.015]} />
              <meshBasicMaterial color="#FFF0D2" />
            </mesh>
          ))}
          <mesh position={[0, b.h + 0.012, 0]}>
            <boxGeometry args={[b.w * 1.05, 0.024, b.d * 1.05]} />
            <meshStandardMaterial color="#C9D8E6" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {c.receiving && <ReceivingRings y={0.03} radius={1.12} height={1} still={c.still} />}
      {c.selected && <SelectionRing y={0.04} radius={1.02} />}
    </group>
  );
}

// ── Network assembly ──────────────────────────────────────────────────────
export function TwinScene({
  reducedMotion,
  interactive,
  insetX,
}: {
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
  const glow = useGlowTexture();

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

  const riserEdges = useMemo(
    () =>
      FARM_ANCHORS.map((f) => ({
        id: `riser-${f.id}`,
        kind: 'riser' as const,
        from: [f.base[0], PIPE_Y, f.base[2]] as [number, number, number],
        to: [f.base[0], f.riserTop + 0.1, f.base[2]] as [number, number, number],
        radius: PIPE_R * 0.5,
        row: 7,
      })),
    [],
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
      <Ground routeColor={(id) => thermalColor(temps.get(id)!).getStyle()} />

      {/* PRIMARY layer — thermal hue */}
      {EDGES.map((e) => (
        <Pipe key={e.id} edge={e} tempC={temps.get(e.id)!} />
      ))}
      {RUN_ONS.map((r) => (
        <Pipe key={r.edge.id} edge={r.edge} tempC={temps.get(r.source)!} />
      ))}
      {[...EDGES, ...RUN_ONS.map((r) => r.edge)].map((e) => (
        <FloorGlow key={`glow-${e.id}`} edge={e} tempC={temps.get(RUN_ONS.find((r) => r.edge.id === e.id)?.source ?? e.id)!} tex={glow} />
      ))}

      {/* Junction collars: short sleeves along the artery, not spheres —
          reads as a fitting joining the runs. */}
      {JUNCTIONS.map((p, i) => (
        <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[PIPE_R * 1.18, PIPE_R * 1.18, 0.62, 32]} />
          <meshStandardMaterial color={STRUCT_DIM} roughness={0.7} metalness={0.1} />
        </mesh>
      ))}

      {/* SECONDARY layer — routing */}
      {destination !== 'paused' &&
        [...EDGES, ...riserEdges]
          .filter((e) => activeEdges.has(e.id))
          .map((e) =>
            still ? (
              <RouteMarker key={`route-${e.id}`} edge={e} />
            ) : (
              <FlowBand
                key={`route-${e.id}`}
                edge={e}
                direction={flowDirection(e.id, destination)}
                band={band}
              />
            ),
          )}

      {FARM_ANCHORS.map((a, i) => (
        <FarmTower
          key={a.id}
          anchor={a.base}
          supplyPct={farms[i]?.heatSupplyPct ?? 0}
          {...nodeProps(a.id)}
        />
      ))}
      <BatteryVessel chargePct={heatBatteryChargePct} {...nodeProps('heat-battery')} />
      <Estate {...nodeProps('estate')} />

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
