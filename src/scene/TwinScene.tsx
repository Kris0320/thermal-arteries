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
import { useEffect, useMemo, useState } from 'react';
import {
  CanvasTexture,
  NormalBlending,
  Quaternion,
  RepeatWrapping,
  Vector3,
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
  flowDirection,
  type PipeEdge,
} from './network';
import { segmentTempC, thermalColor } from './thermal';
import { LabelLayer, type LabelEntry } from './LabelLayer';
import { Ground } from './Ground';

/** Structural, non-semantic. Hue is reserved for state, so nodes stay neutral. */
const STRUCT = '#EEF1F2';
const STRUCT_DIM = '#B7C0C6';
const STRUCT_DEEP = '#7C8890';
const BRICK = '#D3A98E';
const PLANT = '#A3B58C';
const EMPHASIS = SCENE_TOKENS.accent;
/** Hover sits between rest and selected, so pointing never looks like picking. */
const HOVER = '#C9DBE8';
/** Travelling highlight. Deliberately NOT white and NOT additive — additive
 *  white is what produced the neon/bloom look in Pass 1. */
const ROUTE_INK = '#FFFFFF';

const UP = new Vector3(0, 1, 0);

/** Routing appearance: sparse white bands travelling over the thermal hue. */
const ROUTE = {
  opacity: 0.7,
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

/** Tunnel-lining rings: a thin dark joint per tile, multiplied over the hue. */
const RING_PITCH = 0.24;
function useRingTexture(): Texture {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 4, 64);
    ctx.fillStyle = '#9fb0bd';
    ctx.fillRect(0, 0, 4, 5);
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }, []);
}

// ── Pipe: carries THERMAL HUE only — the PRIMARY layer ────────────────────
/** Material hierarchy without touching hue: arteries are the smoothest and
 *  most defined; cross-runs and spurs are rougher and flatter, so the primary
 *  runs read first. Colour is identical across kinds — only surface differs. */
const SURFACE_BY_KIND = {
  artery: { roughness: 0.5, metalness: 0.16, segs: 32 },
  cross: { roughness: 0.7, metalness: 0.05, segs: 28 },
  spur: { roughness: 0.6, metalness: 0.1, segs: 28 },
  riser: { roughness: 0.66, metalness: 0.06, segs: 12 },
} as const;

function Pipe({ edge, tempC, ring }: { edge: PipeEdge; tempC: number; ring: Texture }) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const color = useMemo(() => thermalColor(tempC).getStyle(), [tempC]);
  const s = SURFACE_BY_KIND[edge.kind];
  const map = useMemo(() => {
    const t = ring.clone();
    t.needsUpdate = true;
    t.repeat.set(1, Math.max(1, Math.round(length / RING_PITCH)));
    return t;
  }, [ring, length]);
  return (
    <mesh position={mid} quaternion={quaternion} castShadow receiveShadow>
      <cylinderGeometry args={[edge.radius, edge.radius, length, s.segs]} />
      <meshStandardMaterial map={map} color={color} roughness={s.roughness} metalness={s.metalness} />
    </mesh>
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
        blending={NormalBlending}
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

/** Where the heat is going right now: a disc under the receiving node. Uses
 *  the interface accent, never a thermal hue. */
function ReceivingDisc({ y, radius }: { y: number; radius: number }) {
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius * 0.86, radius, 56]} />
      <meshBasicMaterial color={EMPHASIS} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
}

// ── Shared node behaviour ─────────────────────────────────────────────────
interface NodeCommonProps {
  selected: boolean;
  hovered: boolean;
  receiving: boolean;
  /** When false no handlers are attached at all, so r3f has nothing to raycast. */
  interactive: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}

const bodyTone = (c: NodeCommonProps, rest = STRUCT) =>
  c.selected ? '#8FB4CC' : c.hovered ? HOVER : rest;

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
        <mesh key={i} castShadow position={[0, base + 0.05 + i * trayGap, 0]}>
          <boxGeometry args={[0.42, 0.04, 0.34]} />
          <meshStandardMaterial color={body} roughness={0.6} />
        </mesh>
      ))}
      {/* crop canopy: depth grows with heat supply; sage, not the thermal green */}
      {Array.from({ length: trays }).map((_, i) => (
        <mesh key={`crop${i}`} position={[0, base + 0.07 + i * trayGap + (0.05 + growth * 0.3) / 2, 0]} castShadow>
          <boxGeometry args={[0.37, 0.05 + growth * 0.3, 0.29]} />
          <meshStandardMaterial color={PLANT} roughness={0.95} />
        </mesh>
      ))}
      {/* capping plate */}
      <mesh position={[0, top + 0.02, 0]}>
        <boxGeometry args={[0.46, 0.03, 0.38]} />
        <meshStandardMaterial color={STRUCT_DIM} roughness={0.6} />
      </mesh>
      {c.receiving && <ReceivingDisc y={0.012} radius={0.62} />}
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
      <mesh castShadow receiveShadow rotation={[0, 0, Math.PI / 2]}>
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
      {c.receiving && <ReceivingDisc y={-0.365} radius={0.82} />}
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
      <mesh position={[0, 0.012, 0]} receiveShadow>
        <boxGeometry args={[1.35, 0.024, 2]} />
        <meshStandardMaterial color="#C9D0BE" roughness={1} />
      </mesh>
      {/* abstracted housing blocks — a civic destination, not a real development */}
      {ESTATE_BLOCKS.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={body} roughness={0.85} />
          </mesh>
          {/* window bands, one per storey */}
          {Array.from({ length: Math.floor((b.h - 0.06) / STOREY) }).map((_, k) => (
            <mesh key={k} position={[0, 0.1 + k * STOREY, 0]}>
              <boxGeometry args={[b.w * 1.015, 0.045, b.d * 1.015]} />
              <meshStandardMaterial color="#5D6F7B" roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, b.h + 0.012, 0]}>
            <boxGeometry args={[b.w * 1.05, 0.024, b.d * 1.05]} />
            <meshStandardMaterial color="#F1EEE9" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {c.receiving && <ReceivingDisc y={0.03} radius={1.12} />}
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
  const ring = useRingTexture();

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
    onSelect: toggle(id),
    onHover: hoverHandler(id),
  });

  return (
    <group onPointerMissed={interactive ? () => selectAsset(null) : undefined}>
      <Ground />

      {/* PRIMARY layer — thermal hue */}
      {EDGES.map((e) => (
        <Pipe key={e.id} edge={e} tempC={temps.get(e.id)!} ring={ring} />
      ))}

      {/* Junction collars: short sleeves along the artery, not spheres —
          reads as a fitting joining the runs. */}
      {JUNCTIONS.map((p, i) => (
        <mesh key={i} castShadow receiveShadow position={p} rotation={[0, 0, Math.PI / 2]}>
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
