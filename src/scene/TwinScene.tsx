// ── Area B — the connected thermal-network twin ───────────────────────────
// Two INDEPENDENT visual channels, never sharing one signal:
//   • HUE   = thermal state, per segment (thermal.ts) — blue↔green only.
//   • MOTION = active routing, per edge (flow sleeves) — direction + travel.
// Nodes are structural/neutral so they compete with neither channel; the
// dashboard's warning amber is deliberately absent from the battery.
import { useFrame, useThree } from '@react-three/fiber';
import { Grid, Html } from '@react-three/drei';
import { useMemo, useState } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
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
  ESTATE_PRONG_Z,
  ROUTE_EDGES,
  PIPE_Y,
  PIPE_R,
  JUNCTION_R,
  flowDirection,
  type PipeEdge,
} from './network';
import { segmentTempC, thermalColor } from './thermal';

/** Structural, non-semantic. Hue is reserved for state, so nodes stay neutral. */
const STRUCT = SCENE_TOKENS.labelInkMuted;
const STRUCT_DIM = '#5A6472';
const EMPHASIS = SCENE_TOKENS.labelInk;

const UP = new Vector3(0, 1, 0);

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

/** One 8×64 stripe, reused by every flow sleeve (clones share the image). */
function useStripeTexture(): Texture {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(0.58, 'rgba(255,255,255,0.85)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 64);
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    return tex;
  }, []);
}

// ── Pipe: carries THERMAL HUE only ────────────────────────────────────────
function Pipe({ edge, tempC }: { edge: PipeEdge; tempC: number }) {
  const { mid, length, quaternion } = useMemo(
    () => edgeTransform(edge.from, edge.to),
    [edge],
  );
  const color = useMemo(() => thermalColor(tempC).getStyle(), [tempC]);
  return (
    <mesh position={mid} quaternion={quaternion}>
      <cylinderGeometry args={[edge.radius, edge.radius, length, 18]} />
      <meshStandardMaterial color={color} roughness={0.52} metalness={0.12} />
    </mesh>
  );
}

// ── Flow sleeve: carries ROUTING MOTION only ──────────────────────────────
function FlowSleeve({
  edge,
  direction,
  stripe,
  animate,
}: {
  edge: PipeEdge;
  direction: number;
  stripe: Texture;
  animate: boolean;
}) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const tex = useMemo(() => {
    const t = stripe.clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1, Math.max(1, Math.round(length * 1.5)));
    return t;
  }, [stripe, length]);

  useFrame((_, dt) => {
    if (!animate) return;
    tex.offset.y = (tex.offset.y - direction * dt * 0.55) % 1;
  });

  return (
    <mesh position={mid} quaternion={quaternion} renderOrder={2}>
      <cylinderGeometry args={[edge.radius * 1.16, edge.radius * 1.16, length, 18, 1, true]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={0.62}
        blending={AdditiveBlending}
        depthWrite={false}
        color={EMPHASIS}
      />
    </mesh>
  );
}

// ── Selection affordance: neutral, never a hue change ─────────────────────
function SelectionRing({ y, radius }: { y: number; radius: number }) {
  return (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[radius, 0.022, 8, 40]} />
      <meshBasicMaterial color={EMPHASIS} transparent opacity={0.9} />
    </mesh>
  );
}

interface NodeCommonProps {
  selected: boolean;
  hovered: boolean;
  showLabel: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}

function NodeLabel({ children, y, strong }: { children: React.ReactNode; y: number; strong: boolean }) {
  return (
    <Html position={[0, y, 0]} center zIndexRange={[20, 0]} pointerEvents="none">
      <div
        style={{
          padding: '2px 7px',
          borderRadius: 5,
          whiteSpace: 'nowrap',
          fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace',
          fontSize: 11,
          letterSpacing: '0.02em',
          color: strong ? SCENE_TOKENS.labelInk : SCENE_TOKENS.labelInkMuted,
          background: SCENE_TOKENS.labelSurface,
          border: `1px solid ${strong ? 'rgba(230,233,238,0.35)' : 'rgba(230,233,238,0.12)'}`,
        }}
      >
        {children}
      </div>
    </Html>
  );
}

function FarmTower({
  anchor,
  label,
  tempC,
  supplyPct,
  labelLift,
  ...c
}: NodeCommonProps & {
  anchor: [number, number, number];
  label: string;
  tempC: number;
  supplyPct: number;
  /** Per-farm vertical stagger so the three labels do not stack in screen
   *  space. Full priority tiering + occlusion is Pass 3. */
  labelLift: number;
}) {
  const h = 0.5 + (supplyPct / 100) * 0.5;
  const emph = c.selected || c.hovered;
  return (
    <group
      position={[anchor[0], 0, anchor[2]]}
      onClick={(e) => {
        e.stopPropagation();
        c.onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        c.onHover(true);
      }}
      onPointerOut={() => c.onHover(false)}
    >
      {/* riser off the network */}
      <mesh position={[0, (PIPE_Y + 0.62) / 2, 0]}>
        <cylinderGeometry args={[PIPE_R * 0.55, PIPE_R * 0.55, 0.62 - PIPE_Y + 0.1, 12]} />
        <meshStandardMaterial color={STRUCT_DIM} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.62 + h / 2, 0]}>
        <boxGeometry args={[0.34, h, 0.34]} />
        <meshStandardMaterial
          color={emph ? EMPHASIS : STRUCT}
          roughness={0.55}
          metalness={0.08}
        />
      </mesh>
      {c.selected && <SelectionRing y={0.6} radius={0.4} />}
      {c.showLabel && (
        <NodeLabel y={0.62 + h + 0.3 + labelLift} strong={emph}>
          {label} · {tempC.toFixed(1)}°C
        </NodeLabel>
      )}
    </group>
  );
}

function BatteryVessel({ chargePct, ...c }: NodeCommonProps & { chargePct: number }) {
  const emph = c.selected || c.hovered;
  const fill = Math.max(0.02, (chargePct / 100) * 0.56);
  return (
    <group
      position={BATTERY_ANCHOR}
      onClick={(e) => {
        e.stopPropagation();
        c.onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        c.onHover(true);
      }}
      onPointerOut={() => c.onHover(false)}
    >
      {/* Squat horizontal drum — storage form, distinct from the farm towers.
          Deliberately NOT the dashboard's warning amber: a healthy battery
          must not read as an active alarm. */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.78, 20]} />
        <meshStandardMaterial color={emph ? EMPHASIS : STRUCT} roughness={0.5} metalness={0.16} />
      </mesh>
      {/* Charge shown as a quantity band, in neutral ink — not a state hue. */}
      <mesh position={[0, -0.3 + fill / 2, 0.305]}>
        <boxGeometry args={[0.5, fill, 0.02]} />
        <meshBasicMaterial color={EMPHASIS} transparent opacity={0.85} />
      </mesh>
      {c.selected && <SelectionRing y={-0.34} radius={0.5} />}
      {c.showLabel && (
        <NodeLabel y={0.56} strong={emph}>
          BATTERY · {Math.round(chargePct)}%
        </NodeLabel>
      )}
    </group>
  );
}

function EstateManifold({
  currentC,
  targetC,
  ...c
}: NodeCommonProps & { currentC: number; targetC: number }) {
  const emph = c.selected || c.hovered;
  return (
    <group
      position={[ESTATE_ANCHOR[0], 0, ESTATE_ANCHOR[2]]}
      onClick={(e) => {
        e.stopPropagation();
        c.onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        c.onHover(true);
      }}
      onPointerOut={() => c.onHover(false)}
    >
      {/* header bar across the prongs */}
      <mesh position={[0, PIPE_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[PIPE_R * 0.8, PIPE_R * 0.8, 1.06, 14]} />
        <meshStandardMaterial color={STRUCT_DIM} roughness={0.6} />
      </mesh>
      {ESTATE_PRONG_Z.map((z, i) => (
        <mesh key={i} position={[0, PIPE_Y + 0.34, z]}>
          <boxGeometry args={[0.2, 0.68, 0.2]} />
          <meshStandardMaterial
            color={emph ? EMPHASIS : STRUCT}
            roughness={0.58}
            metalness={0.06}
          />
        </mesh>
      ))}
      {c.selected && <SelectionRing y={PIPE_Y - 0.14} radius={0.72} />}
      {c.showLabel && (
        <NodeLabel y={PIPE_Y + 1.34} strong={emph}>
          ESTATE · {currentC.toFixed(1)}°C → {Math.round(targetC)}°C
        </NodeLabel>
      )}
    </group>
  );
}

// ── Network assembly ──────────────────────────────────────────────────────
export function TwinScene({ reducedMotion }: { reducedMotion: boolean }) {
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

  const stripe = useStripeTexture();
  const { width } = useThree((s) => s.size);
  // Labels are the first thing to go when the canvas gets narrow.
  const showLabels = width >= 520;

  const farmAnchors = useMemo(
    () => FARM_ANCHORS.map((f) => f.base as [number, number, number]),
    [],
  );

  // THERMAL: depends only on ambient + farm temps + stable per-edge offset.
  const temps = useMemo(
    () => new Map(EDGES.map((e) => [e.id, segmentTempC(e, ambientTempC, farms, farmAnchors)])),
    [ambientTempC, farms, farmAnchors],
  );

  // ROUTING: depends only on the derived destination.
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
        radius: PIPE_R * 0.55,
        row: 7,
      })),
    [],
  );

  const clearSelection = () => selectAsset(null);

  return (
    <group onPointerMissed={clearSelection}>
      {/* Static ground plane — outside any animated group. */}
      <Grid
        args={[22, 22]}
        cellSize={0.6}
        cellColor="#1B212A"
        sectionSize={3}
        sectionColor="#28303C"
        fadeDistance={26}
        fadeStrength={1.4}
        infiniteGrid={false}
        position={[0, -0.001, 0]}
      />

      {/* Pipes — thermal hue */}
      {EDGES.map((e) => (
        <Pipe key={e.id} edge={e} tempC={temps.get(e.id)!} />
      ))}

      {/* Junction collars — make intersections read as joined */}
      {JUNCTIONS.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[JUNCTION_R, 14, 12]} />
          <meshStandardMaterial color={STRUCT_DIM} roughness={0.62} metalness={0.1} />
        </mesh>
      ))}

      {/* Flow sleeves — routing motion, active edges only */}
      {destination !== 'paused' &&
        [...EDGES, ...riserEdges]
          .filter((e) => activeEdges.has(e.id))
          .map((e) => (
            <FlowSleeve
              key={`flow-${e.id}`}
              edge={e}
              direction={flowDirection(e.id, destination)}
              stripe={stripe}
              animate={!reducedMotion}
            />
          ))}

      {/* Attached assets */}
      {FARM_ANCHORS.map((a, i) => (
        <FarmTower
          key={a.id}
          anchor={a.base}
          label={farms[i]?.label ?? `FARM ${i + 1}`}
          tempC={farms[i]?.tempC ?? 0}
          supplyPct={farms[i]?.heatSupplyPct ?? 0}
          labelLift={i * 0.26}
          selected={selectedAssetId === a.id}
          hovered={hovered === a.id}
          showLabel={showLabels}
          onSelect={() => selectAsset(selectedAssetId === a.id ? null : a.id)}
          onHover={(v) => setHovered(v ? a.id : null)}
        />
      ))}

      <BatteryVessel
        chargePct={heatBatteryChargePct}
        selected={selectedAssetId === 'heat-battery'}
        hovered={hovered === 'heat-battery'}
        showLabel={showLabels}
        onSelect={() => selectAsset(selectedAssetId === 'heat-battery' ? null : 'heat-battery')}
        onHover={(v) => setHovered(v ? 'heat-battery' : null)}
      />

      <EstateManifold
        currentC={estateFeedCurrentTempC}
        targetC={estateFeedTargetTempC}
        selected={selectedAssetId === 'estate'}
        hovered={hovered === 'estate'}
        showLabel={showLabels}
        onSelect={() => selectAsset(selectedAssetId === 'estate' ? null : 'estate')}
        onHover={(v) => setHovered(v ? 'estate' : null)}
      />
    </group>
  );
}

export const __sceneInternals = { edgeTransform, Color };
