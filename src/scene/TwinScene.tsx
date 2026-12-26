// ── Area B — the connected thermal-network twin ───────────────────────────
// Two INDEPENDENT visual channels, never sharing one signal:
//   • HUE    = thermal state, per segment (thermal.ts) — blue↔orange only.
//   • MOTION = active routing (flow bands) — a SECONDARY, restrained signal.
//
// Pass 2 rebalances the hierarchy: in Pass 1 the routing sleeves were bright,
// dense and additive, which read as a glowing circuit board and buried the
// thermal layer they sit on. The pipe material is now unambiguously the
// primary layer; routing is a sparse travelling highlight over it.
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackSide,
  CanvasTexture,
  Color,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  DoubleSide,
  FrontSide,
  Vector3,
  type Texture,
} from 'three';
import { useCopy } from '../i18n';
import { SCENE_TOKENS } from '../ui/tokens';
import { useTwin, type AssetId } from '../state/twinStore';
import { selectHeatDestination } from '../state/selectors';
import {
  EDGES,
  JUNCTIONS,
  FARM_ANCHORS,
  BATTERY_ANCHOR,
  ROUTE_EDGES,
  PIPE_Y,
  PIPE_R,
  HEAT_R,
  RISER_R,
  BLOCK,
  BATTERY_X,
  ESTATE_X,
  FLOOR_Y,
  TANKS,
  STREET_Y,
  rowY,
  ARTERY_X0,
  ARTERY_X1,
  ARTERY_Z,
  flowDirection,
  type PipeEdge,
} from './network';
import { segmentTempC, thermalColor } from './thermal';
import type { Sides } from './labelLayout';
import { LabelLayer, type LabelEntry } from './LabelLayer';
import { Ground } from './Ground';
import { Street } from './Street';
import { BatteryVessel, ESTATE_BLOCKS, Estate, FarmTower, Shadows, Train, type NodeCommonProps } from './Nodes';
import { Tracks } from './Track';
import { Hits } from './Hits';
import { edgeTransform } from './kit';
import { Layer, Stretch } from './Layer';
import { layers, lift, stepLayers, type LayerName } from './layers';

/** Structural, non-semantic. Hue is reserved for state, so nodes stay neutral. */
const STRUCT_DIM = '#6F8499';
/** Travelling heat: orange like all heat, with a pale core that still shows on a warm
 *  pipe. Painted over the hue, not added: orange light on blue would come out pink. */
const ROUTE_CORE = '#FFF1E4';

/** Routing appearance: sparse orange bands travelling over the thermal hue. */
const ROUTE = {
  opacity: 1,
  radiusScale: 1.02,
  bandsPerUnit: 0.6,
  speed: 0.5,
} as const;

/** Cross-runs join the tunnels at the wall: inside is the railway. Drawing only;
 *  the temperature of an edge is worked out from its full length. */
const DRAWN = new Map(EDGES.map((e) => {
  if (e.kind !== 'cross') return [e.id, e];
  const a = new Vector3(...e.from), b = new Vector3(...e.to), step = b.clone().sub(a).setLength(PIPE_R);
  if (e.from[2] !== 0) a.add(step);
  if (e.to[2] !== 0) b.sub(step);
  return [e.id, { ...e, from: a.toArray(), to: b.toArray() }];
}));
const drawn = (e: PipeEdge) => DRAWN.get(e.id)!;

/**
 * Sparse band: a soft pulse occupying ~30% of the tile, the rest clear.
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
    const heat = SCENE_TOKENS.thermalWarm;
    g.addColorStop(0.35, `${heat}00`);
    g.addColorStop(0.43, `${heat}F2`);
    g.addColorStop(0.5, ROUTE_CORE);
    g.addColorStop(0.57, `${heat}F2`);
    g.addColorStop(0.65, `${heat}00`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, H);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    return tex;
  }, []);
}

// ── Pipe: carries THERMAL HUE only — the PRIMARY layer ────────────────────
/** Lit glass: a dark core, a bright rim and a bright lining ring every tile.
 *  Self-lit, so the hue is exact and does not depend on scene lighting. */
const RING_PITCH = 0.24;
function Pipe({ edge, tempC, tunnel = false }: { edge: PipeEdge; tempC: number; tunnel?: boolean }) {
  const { mid, length, quaternion } = useMemo(() => edgeTransform(edge.from, edge.to), [edge]);
  const color = useMemo(() => new Color(), []);
  const [outer, inside] = useMemo(
    () => [false, true].map((inner) =>
      new ShaderMaterial({
        side: inner ? BackSide : FrontSide,
        transparent: !inner,
        uniforms: { uColor: { value: color }, uLen: { value: length }, uGlass: { value: inner ? 1 : tunnel ? TUNNEL_GLASS : 0.86 }, uDim: { value: inner ? (tunnel ? 0.42 : 0.22) : 1 } },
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
            float c = vY / ${(tunnel ? RING_PITCH * 2 : RING_PITCH).toFixed(2)};
            float d = abs(fract(c) - 0.5);
            float ring = smoothstep(${tunnel ? '0.46' : '0.42'} - fwidth(c), ${tunnel ? '0.47' : '0.44'}, d);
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
    [length, tunnel, color],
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
/** The outer arteries are running tunnels: clear glass, fewer rings, and the hue on
 *  the wall behind the train. */
const TUNNEL_GLASS = 0.07;
const isTunnel = (e: PipeEdge) => e.kind === 'artery' && e.row !== 1;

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
        args={[edge.radius * ROUTE.radiusScale, edge.radius * ROUTE.radiusScale, length, 40, 1, true] /* as round as the pipe, or its wall cuts through */}
      />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={isTunnel(edge) ? 0.6 : ROUTE.opacity}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Where things stand on the street, and on the store's floor. */
const STREET_PADS: [number, number, number, number, number][] = [
  ...FARM_ANCHORS.map((f): [number, number, number, number, number] => [f.base[0], f.base[2], 1.4, 1.05, 0.4]),
  ...ESTATE_BLOCKS.map((b): [number, number, number, number, number] => [ESTATE_X + b.x, b.z, b.w, b.d, 0.45]),
  [1.35, -2.55, 2.4, 0.8, 0.3],
];
const STORE_PADS: [number, number, number, number, number][] = [[TANKS.x, 0, 0.8, 2.95, 0.45]];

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
    <Stretch {...riser} radius={RISER_R * 1.04} open renderOrder={2}>
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </Stretch>
  );
}

/** Advances the opening before anything reads it this frame. */
function LayerClock({ expanded, instant }: { expanded: boolean; instant: boolean }) {
  layers.target = expanded ? 1 : 0;
  useFrame((_, dt) => stepLayers(dt, instant), -3);
  return null;
}

/** Everything that carries heat between the tunnels and the places. */
const HEAT_PIPES = EDGES.filter((e) => !isTunnel(e)).map(drawn);

const LAYER_NAMES: { name: LayerName; y: number }[] = [
  { name: 'surface', y: STREET_Y - 0.6 },
  { name: 'tunnels', y: FLOOR_Y },
  { name: 'store', y: FLOOR_Y - 0.14 },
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
      <meshBasicMaterial color={SCENE_TOKENS.thermalWarm} transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
}

// ── Network assembly ──────────────────────────────────────────────────────
export function TwinScene({
  reducedMotion,
  interactive,
  sides,
  scale,
  zone,
  expanded,
}: {
  scale: number;
  zone: boolean;
  expanded: boolean;
  sides: Sides;
  reducedMotion: boolean;
  interactive: boolean;
}) {
  const t = useCopy();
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
  const clearSelection = useCallback(() => selectAsset(null), [selectAsset]);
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

  const paused = destination === 'paused';
  const c = t.places;
  const labels: LabelEntry[] = [
    ...FARM_ANCHORS.map((a, i): LabelEntry => {
      const temp = `${(farms[i]?.tempC ?? 0).toFixed(1)}°C`;
      return {
        id: a.id, name: c.farm(i + 1), value: temp,
        card: {
          rows: [[c.temperature, temp], [c.supply, `${Math.round(farms[i]?.heatSupplyPct ?? 0)}%`]],
          note: paused ? c.off : destination === 'farms'
            ? c.farmOn
            : c.farmIdle,
        },
      };
    }),
    {
      id: 'heat-battery', name: c.battery, value: `${Math.round(heatBatteryChargePct)}%`,
      card: {
        rows: [[c.charge, `${Math.round(heatBatteryChargePct)}%`]],
        note: heatBatteryChargePct >= 100 ? c.batteryFull : paused ? c.off : destination === 'battery'
          ? c.batteryOn
          : c.batteryIdle,
      },
    },
    {
      id: 'estate', name: c.estate,
      value: `${estateFeedCurrentTempC.toFixed(1)}°C → ${Math.round(estateFeedTargetTempC)}°C`,
      card: {
        rows: [[c.heatNow, `${estateFeedCurrentTempC.toFixed(1)}°C`], [c.target, `${Math.round(estateFeedTargetTempC)}°C`]],
        note: paused ? c.off : destination === 'estate'
          ? c.estateOn
          : c.estateIdle,
      },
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
          <Pipe key={e.id} edge={drawn(e)} tempC={temps.get(e.id)!} tunnel={isTunnel(e)} />
        ))}
        {RUN_ONS.map((r) => (
          <Pipe key={r.edge.id} edge={r.edge} tempC={temps.get(r.source)!} tunnel />
        ))}
        {[0, 2].map((row) => (
          <Train key={row} row={row} still={still} />
        ))}
        <Tracks />

        {/* Junction collars: short sleeves along the artery, not spheres —
            reads as a fitting joining the runs. */}
        {JUNCTIONS.map((p, i) => {
          const heat = p[2] === 0, r = heat ? HEAT_R * 1.3 : PIPE_R * 1.08;
          return (
            <mesh key={i} position={p} rotation={[0, 0, Math.PI / 2]}>
              {/* open on the tunnels, so that trains run through it */}
              <cylinderGeometry args={[r, r, 0.4, 32, 1, !heat]} />
              <meshStandardMaterial color={STRUCT_DIM} roughness={0.7} metalness={0.1} side={heat ? FrontSide : DoubleSide} />
            </mesh>
          );
        })}
        {/* elbows where the centre artery turns up to the estate and down to the store */}
        {[ESTATE_X, BATTERY_X].map((x) => (
          <mesh key={x} position={[x, PIPE_Y, 0]}>
            <sphereGeometry args={[HEAT_R * 1.3, 24, 16]} /><meshStandardMaterial color={STRUCT_DIM} roughness={0.7} metalness={0.1} />
          </mesh>
        ))}

        {/* SECONDARY layer — routing */}
        {destination !== 'paused' && EDGES.filter((e) => activeEdges.has(e.id)).map((e) =>
          still ? <RouteMarker key={`route-${e.id}`} edge={drawn(e)} />
            : <FlowBand key={`route-${e.id}`} edge={drawn(e)} direction={flowDirection(e.id, destination)} band={band} />,
        )}
      </Layer>

      {RISERS.map((r) => (
        <Stretch key={r.id} {...r} radius={RISER_R}><meshStandardMaterial color={STRUCT_DIM} roughness={0.6} metalness={0.2} /></Stretch>
      ))}
      {destination !== 'paused' && RISERS.filter((r) => activeEdges.has(r.id)).map((r) => (
        <RiserBand key={`route-${r.id}`} riser={r} direction={flowDirection(r.id, destination)} band={band} still={still} />
      ))}

      <Layer name="surface">
        <Street />
        <Shadows pads={STREET_PADS} y={STREET_Y + 0.026} />
        {FARM_ANCHORS.map((a, i) => (
          <FarmTower key={a.id} anchor={a.base} supplyPct={farms[i]?.heatSupplyPct ?? 0} {...nodeProps(a.id)} />
        ))}
        <Estate {...nodeProps('estate')} />
      </Layer>
      <Layer name="store">
        <Shadows pads={STORE_PADS} y={FLOOR_Y + 0.012} />
        <BatteryVessel chargePct={heatBatteryChargePct} {...nodeProps('heat-battery')} />
      </Layer>
      {interactive && <Hits place={hovered} selected={selectedAssetId} pipes={HEAT_PIPES} shafts={RISERS} onMiss={clearSelection} />}
      {LAYER_NAMES.map((l) => (
        <Layer key={l.name} name={l.name}>
          <Html position={[BLOCK.x0, l.y, BLOCK.z0]} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <div className="layer-name" data-open={expanded || undefined}><strong>{t.scene.layers[l.name][0]}</strong><span>{t.scene.layers[l.name][1]}</span></div>
          </Html>
        </Layer>
      ))}

      <LabelLayer
        entries={labels}
        selectedId={selectedAssetId}
        hoveredId={hovered}
        reducedMotion={reducedMotion}
        sides={sides}
        scale={scale}
        zone={zone}
        onSelect={interactive ? (id) => toggle(id)() : undefined}
        onHover={(id, v) => hoverHandler(id)(v)}
      />
    </group>
  );
}
