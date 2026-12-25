// ── Shapes that answer the pointer ────────────────────────────────────────
// Plain stand-ins for the tunnels, pipes, shafts, trains and ground. They are on
// a layer the camera does not draw, so they cost no pixels; the one under the
// pointer joins the outline layer (Bloom.tsx).
import { useFrame, useThree, type MeshProps, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Group, Mesh } from 'three';
import type { AssetId } from '../state/twinStore';
import { OUTLINE } from './Bloom';
import { edgeTransform } from './kit';
import { Layer, Stretch } from './Layer';
import { layers, lift, type LayerName } from './layers';
import { ARTERY_Z, BLOCK, FLOOR_Y, PIPE_R, RISER_R, SLAB, STREET_Y, TRAIN, UNIT_M, rowY, type PipeEdge } from './network';
import { NARROW } from './LabelLayer';
import { trainX } from './Nodes';
import { hideModelTip, hideTip, pickPart, pointer, showTip, useTip, type HitPart, type PartId } from './tips';

const HIT_LAYER = 7;

function useHitLayers(lit: boolean) {
  const ref = useRef<Mesh>(null);
  useLayoutEffect(() => {
    ref.current!.layers.set(HIT_LAYER);
    if (lit) ref.current!.layers.enable(OUTLINE.hovered);
  }, [lit]);
  return ref;
}
function Shape({ part, lit = false, children, ...mesh }: MeshProps & { part: HitPart; lit?: boolean }) {
  const ref = useHitLayers(lit);
  return <mesh ref={ref} userData={{ part }} {...mesh}>{children}<meshBasicMaterial /></mesh>;
}

/** A picked place: from the top of its name to the foot of the model. */
function boxOf(id: AssetId) {
  const label = document.querySelector<HTMLElement>(`[data-label="${id}"]`);
  if (!label) return undefined;
  const r = label.getBoundingClientRect();
  return new DOMRect(r.x, r.y, r.width, Math.max(r.height, Number(label.dataset.base ?? 0) - r.y));
}

const ROWS = [{ row: 0, name: 'far' }, { row: 2, name: 'near' }] as const;
const W = BLOCK.x1 - BLOCK.x0, D = BLOCK.z1 - BLOCK.z0, CX = (BLOCK.x0 + BLOCK.x1) / 2, CZ = (BLOCK.z0 + BLOCK.z1) / 2;
const WALL_H = STREET_Y - FLOOR_Y;

interface Shaft { id: string; x: number; z: number; y0: number; from: LayerName; y1: number; to: LayerName }

export function Hits({ place, selected, pipes, shafts, onMiss }: {
  /** The building under the pointer: it goes before anything it is seen through. */
  place: AssetId | null;
  selected: AssetId | null;
  pipes: PipeEdge[];
  shafts: Shaft[];
  /** A click on a part selects nothing, as a click beside the model does. */
  onMiss: () => void;
}) {
  const narrow = useThree((s) => s.size.width) < NARROW;
  const [found, setFound] = useState<{ id: PartId; depthM?: number } | null>(null);
  const trains = useRef<(Group | null)[]>([]);
  const raycaster = useThree((s) => s.raycaster), events = useThree((s) => s.events);
  useEffect(() => { raycaster.layers.enable(HIT_LAYER); }, [raycaster]);

  // Counts the tips a finger has closed. On a slow frame React may see the closing and the
  // next tap as one change; on a thing of the same kind that is no change at all.
  const [closed, setClosed] = useState(0);

  const part = place ? null : found;
  const id = part?.id, depthM = part?.depthM;
  useEffect(() => {
    // A selected building has its card open, which says more.
    if (place && place !== selected) showTip({ id: place });
    else if (id) showTip({ id, depthM }, pointer.touch);
    else if (selected && narrow) showTip({ id: selected, by: boxOf(selected) }, true);
    else hideModelTip();
  }, [place, selected, id, depthM, narrow, closed]);
  useEffect(() => hideTip, []);
  // With no hover to end, closing the tip is what lets go of the thing it was about.
  useEffect(() => useTip.subscribe((s) => {
    if (s.tip || !pointer.touch) return;
    setClosed((n) => n + 1);
    setFound(null);
    if (narrow) onMiss();
  }), [narrow, onMiss]);

  // Trains move under a pointer that rests, so look again now and then.
  const wait = useRef(0);
  useFrame((_, dt) => {
    ROWS.forEach(({ row }, i) => trains.current[i]?.position.setX(trainX[row]));
    if (pointer.touch || id !== 'train' && id !== 'tunnel-near' && id !== 'tunnel-far') return;
    if ((wait.current += dt) > 0.15) { wait.current = 0; events.update?.(); }
  });

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === 'touch') return;
    const next = e.buttons ? null : partAt(e);
    setFound((was) => (was?.id === next?.id && was?.depthM === next?.depthM ? was : next));
  };
  const partAt = (e: ThreeEvent<MouseEvent>) => pickPart(e.intersections.map((h) => ({
      part: h.object.userData.part,
      x: h.point.x,
      top: (h.face?.normal.y ?? 0) > 0.5,
      depthM: Math.max(1, Math.round((STREET_Y + (h.object.userData.part === 'slab' ? lift('surface') : 0) - h.point.y) * UNIT_M)),
    })), layers.open > 0.5, BLOCK);
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (pointer.touch) {
      const at = e.delta <= 8 && partAt(e);
      if (!at) return;
      e.stopPropagation(); // not on to a building behind it
      onMiss();
      setFound(at);
    } else if (e.delta <= 2 && e.intersections.every((h) => h.object.userData.part)) onMiss();
  };

  return (
    <group onPointerMove={onPointerMove} onPointerLeave={() => { if (!pointer.touch) setFound(null); }} onClick={onClick}>
      <Layer name="tunnels">
        {ROWS.map(({ row, name }, i) => (
          <group key={row} position={[0, rowY(ARTERY_Z[row]), ARTERY_Z[row]]}>
            <Shape part={`tunnel-${name}`} lit={id === `tunnel-${name}`} position={[CX, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[PIPE_R, PIPE_R, W, 24]} />
            </Shape>
            <group ref={(g) => void (trains.current[i] = g)}>
              <Shape part={`train-${name}`} lit={id === 'train'}><boxGeometry args={[TRAIN.length, TRAIN.height, TRAIN.width]} /></Shape>
            </group>
          </group>
        ))}
        {pipes.map((e) => {
          const { mid, length, quaternion } = edgeTransform(e.from, e.to);
          return <Shape key={e.id} part="pipe" lit={id === 'pipe'} position={mid} quaternion={quaternion}><cylinderGeometry args={[e.radius, e.radius, length, 16]} /></Shape>;
        })}
        <Shape part="deck" position={[CX, FLOOR_Y, CZ]}><boxGeometry args={[W, 0.1, D]} /></Shape>
      </Layer>

      {shafts.map((s) => {
        const shaft = s.id.replace('riser', 'shaft') as PartId;
        return <Stretch key={s.id} {...s} radius={RISER_R} hit={{ part: shaft, layer: HIT_LAYER, outline: id === shaft ? OUTLINE.hovered : undefined }}><meshBasicMaterial /></Stretch>;
      })}

      <Layer name="surface">
        <Shape part="slab" position={[CX, STREET_Y - SLAB / 2, CZ]}><boxGeometry args={[W, SLAB, D]} /></Shape>
      </Layer>
      <Shape part="wall" position={[CX, FLOOR_Y + WALL_H / 2, BLOCK.z0]}><planeGeometry args={[W, WALL_H]} /></Shape>
      <Shape part="wall" position={[BLOCK.x1, FLOOR_Y + WALL_H / 2, CZ]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[D, WALL_H]} /></Shape>
      {/* The part of the store's floor that the pipe loop covers. */}
      <Shape part="loop" lit={id === 'loop'} position={[2, FLOOR_Y + 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[10.6, 5.4]} /></Shape>
    </group>
  );
}
