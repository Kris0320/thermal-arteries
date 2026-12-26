// ── Label layer: one owner for all five asset labels ──────────────────────
// Labels used to be five independent <Html> elements that could not see each
// other. Here a single <Html> holds all of them and a single useFrame projects,
// resolves and writes them together, so a frame is never drawn half-resolved.
//
// Everything per-frame is imperative (no React state), and the whole pass is
// skipped while the camera, canvas size and label content are unchanged and no
// label is still gliding.
import { isReading } from '../ui/numbers';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useRef } from 'react';
import { Box3, Matrix4, Ray, Vector3, type Camera } from 'three';
import { SCENE_TOKENS } from '../ui/tokens';
import { hideTip, showTip } from './tips';
import type { AssetId } from '../state/twinStore';
import { BLOCK, PIPE_Y, TANKS, FLOOR_Y, ESTATE_ANCHOR, FARM_ANCHORS } from './network';
import { layers, lift } from './layers';
import { DOT_SIZE, layoutLabels, type LabelInput, type LabelPlacement, type Rect, type Sides } from './labelLayout';

export interface LabelEntry {
  id: AssetId;
  name: string;
  value: string;
  /** Shown beside the node once it is selected. */
  card: { rows: [string, string][]; note: string };
}

// ── Node volumes ──────────────────────────────────────────────────────────
/** World-space box per node. Node positions are static, so these are too. */
const box = (cx: number, cz: number, hx: number, hz: number, y0: number, y1: number) =>
  new Box3(new Vector3(cx - hx, y0, cz - hz), new Vector3(cx + hx, y1, cz + hz));

/** The pipes: what a visitor is here to look at. */
const TUNNELS = new Box3(new Vector3(BLOCK.x0, FLOOR_Y, -2.1), new Vector3(BLOCK.x1, PIPE_Y + 0.9, 2.1));

const [EX, EY, EZ] = ESTATE_ANCHOR;

const NODE_BOX = Object.fromEntries([
  ...FARM_ANCHORS.map((f) => [f.id, box(f.base[0], f.base[2], 0.68, 0.5, f.riserTop, f.riserTop + 1.4)]),
  ['heat-battery', box(TANKS.x, 0, TANKS.r, 1.35, FLOOR_Y, FLOOR_Y + TANKS.h + 0.2)],
  ['estate', box(EX, EZ, 1.5, 2.3, EY, EY + 2.4)],
]) as Record<AssetId, Box3>;

/** Label height above the node top, in world units. */
const LABEL_RISE = 0.26;

/** Label home, and the node top that the dot and leader attach to. */
const NODE_POINTS = Object.fromEntries(
  Object.entries(NODE_BOX).map(([id, b]) => {
    const top = b.getCenter(new Vector3()).setY(b.max.y);
    return [id, { top, anchor: top.clone().setY(b.max.y + LABEL_RISE) }];
  }),
) as Record<AssetId, { top: Vector3; anchor: Vector3 }>;

/** Boxes and points as they stand now: nodes rise with their layer. */
const LIVE_BOX = Object.fromEntries(Object.entries(NODE_BOX).map(([id, b]) => [id, b.clone()])) as Record<AssetId, Box3>;
const LIVE_POINTS = Object.fromEntries(
  Object.entries(NODE_POINTS).map(([id, p]) => [id, { top: p.top.clone(), anchor: p.anchor.clone() }]),
) as typeof NODE_POINTS;
function liftNodes() {
  for (const key in NODE_BOX) {
    const id = key as AssetId;
    const y = lift(id === 'heat-battery' ? 'store' : 'surface');
    LIVE_BOX[id].min.y = NODE_BOX[id].min.y + y;
    LIVE_BOX[id].max.y = NODE_BOX[id].max.y + y;
    LIVE_POINTS[id].top.y = NODE_POINTS[id].top.y + y;
    LIVE_POINTS[id].anchor.y = NODE_POINTS[id].anchor.y + y;
  }
}

// ── Projection and occlusion ──────────────────────────────────────────────
const _v = new Vector3();
const _hit = new Vector3();
const _ray = new Ray();

function project(p: Vector3, camera: Camera, width: number, height: number): [number, number] {
  _v.copy(p).project(camera);
  return [((_v.x + 1) / 2) * width, ((1 - _v.y) / 2) * height];
}

function projectBox(b: Box3, camera: Camera, width: number, height: number): Rect {
  const r: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < 8; i++) {
    _hit.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
    const [x, y] = project(_hit, camera, width, height);
    r.x0 = Math.min(r.x0, x);
    r.y0 = Math.min(r.y0, y);
    r.x1 = Math.max(r.x1, x);
    r.y1 = Math.max(r.y1, y);
  }
  return r;
}

/**
 * Is the top of this node hidden behind another node?
 * Analytic ray-vs-box against the four other nodes, instead of drei's
 * `occlude`, which raycasts every triangle mesh in the scene once per label.
 * Pipes are left out on purpose: they lie below every node top, so from any
 * allowed (above-horizon) camera they cannot come between it and the viewer.
 */
function isOccluded(id: AssetId, camera: Camera): boolean {
  const target = LIVE_POINTS[id].top;
  _ray.origin.setFromMatrixPosition(camera.matrixWorld);
  _ray.direction.subVectors(target, _ray.origin);
  const reach = _ray.direction.length();
  _ray.direction.divideScalar(reach);
  for (const other in LIVE_BOX) {
    if (other === id) continue;
    const hit = _ray.intersectBox(LIVE_BOX[other as AssetId], _hit);
    if (hit && hit.distanceTo(_ray.origin) < reach) return true;
  }
  return false;
}

// ── Label hierarchy by canvas width ───────────────────────────────────────
/** Below this a picked place opens the tip (HoverTip.tsx), not a card. */
export const NARROW = 1024;
type LabelPlan = { show: boolean; compact: boolean; strong: boolean };

/** Exactly one label is `focused`: the selected one, else the hovered one. */
function labelPlan(focused: boolean, width: number): LabelPlan {
  if (width < NARROW) return { show: true, compact: true, strong: focused }; // name only: the tip has the rest
  if (focused) return { show: true, compact: false, strong: true };
  return { show: true, compact: false, strong: false };
}

// ── DOM parts ─────────────────────────────────────────────────────────────
interface Parts {
  box?: HTMLDivElement | null;
  dot?: HTMLDivElement | null;
  leader?: HTMLDivElement | null;
  /** Element the cached content and size below belong to. */
  measured?: HTMLDivElement;
  /** Element the last pass wrote to; a remount forces a fresh pass. */
  seen?: HTMLDivElement;
  /** Content + style currently in the DOM; size is only re-read when it changes. */
  signature?: string;
  w: number;
  h: number;
  /** Slot in use, and where the label was last drawn relative to its anchor. */
  slot?: number;
  relX: number;
  relY: number;
  /** Offset still to glide away after a slot change. */
  glide?: { x: number; y: number; start: number };
}

// ── Slot changes glide ────────────────────────────────────────────────────
const GLIDE_MS = 150;

/**
 * Where to draw the label now. Only the CHANGE of slot is eased: the leftover
 * offset is relative to the anchor, so the label keeps tracking its node at
 * full speed while orbiting. (A CSS transition on `transform` would make every
 * label trail behind its node for the whole drag.)
 */
function glideTo(p: Parts, at: LabelPlacement, input: LabelInput, now: number, reducedMotion: boolean): LabelPlacement {
  if (at.mode !== 'label') {
    p.slot = undefined;
    p.glide = undefined;
    return at;
  }
  const homeX = at.x - input.ax;
  const homeY = at.y - input.ay;
  if (reducedMotion) p.glide = undefined;
  // A label that was not showing has nowhere to glide from.
  else if (p.slot !== undefined && p.slot !== at.slot) {
    p.glide = { x: p.relX - homeX, y: p.relY - homeY, start: now };
  }
  p.slot = at.slot;

  let left = 0;
  if (p.glide) {
    left = Math.pow(1 - Math.min(1, (now - p.glide.start) / GLIDE_MS), 3); // ease-out
    if (left === 0) p.glide = undefined;
  }
  const x = at.x + (p.glide ? p.glide.x * left : 0);
  const y = at.y + (p.glide ? p.glide.y * left : 0);
  p.relX = x - input.ax;
  p.relY = y - input.ay;
  return { ...at, x, y };
}

/** One value; a bare number takes the number font. */
function valueNode(tag: string, text: string) {
  const n = document.createElement(tag);
  n.textContent = text;
  if (isReading(text)) n.className = 'num';
  return n;
}

/** The label opened into a card. Built by hand, as this layer runs outside React. */
function writeCard(el: HTMLDivElement, entry: LabelEntry) {
  const make = (tag: string, text?: string, ...children: HTMLElement[]) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    n.append(...children);
    return n;
  };
  const close = make('i', '×');
  close.setAttribute('aria-hidden', 'true');
  const card = make('div', undefined,
    make('header', undefined, make('strong', entry.name), close),
    make('dl', undefined, ...entry.card.rows.map(([k, v]) => make('div', undefined, make('dt', k), valueNode('dd', v)))),
    make('p', entry.card.note));
  card.className = 'card';
  el.replaceChildren(card);
}

function writeContent(p: Parts, entry: LabelEntry, plan: LabelPlan, open: boolean, scale: number) {
  const el = p.box!;
  const text = plan.compact ? entry.name : `${entry.name} · ${entry.value}`;
  // The fonts' state is in here so that a label is measured again once they arrive.
  const signature = `${document.fonts.status}|${scale}|${open ? JSON.stringify(entry) : `${plan.strong}|${text}`}`;
  if (signature === p.signature && el === p.measured) return;
  if (open) writeCard(el, entry);
  else if (plan.compact) el.textContent = text;
  else el.replaceChildren(`${entry.name} · `, valueNode('span', entry.value));
  el.style.padding = (open ? [11, 13] : plan.strong ? [5, 10] : [4, 8]).map((n) => `${n * scale}px`).join(' ');
  el.style.fontSize = `${(plan.strong ? 13 : 12) * scale}px`;
  el.style.color = plan.strong ? SCENE_TOKENS.labelInk : SCENE_TOKENS.labelInkMuted;
  el.style.borderColor = plan.strong ? 'rgba(190,222,250,0.9)' : 'rgba(120,170,215,0.4)';
  p.w = el.offsetWidth;
  p.h = el.offsetHeight;
  p.signature = signature;
  p.measured = el;
}

function writePlacement(p: Parts, at: LabelPlacement, input: LabelInput, strong: boolean, occluded: boolean) {
  const { box, dot, leader } = p as Required<Parts>;
  const isLabel = at.mode === 'label';
  box!.dataset.mode = at.mode;
  // `visibility` flips at once while only opacity fades, so a label that gives
  // way is gone in the same frame and never ghosts under its replacement.
  box!.style.visibility = isLabel ? 'visible' : 'hidden';
  box!.style.opacity = !isLabel ? '0' : occluded ? '0.55' : '1';
  box!.style.zIndex = strong ? '3' : '2';
  if (isLabel) {
    box!.style.transform = `translate(${(at.x - p.w / 2).toFixed(1)}px, ${(at.y - p.h / 2).toFixed(1)}px)`;
  }

  dot!.style.visibility = at.mode === 'dot' ? 'visible' : 'hidden';
  if (at.mode === 'dot') {
    dot!.style.transform = `translate(${(at.x - DOT_SIZE / 2).toFixed(1)}px, ${(at.y - DOT_SIZE / 2).toFixed(1)}px)`;
  }

  // Leader only once a label has left home, to keep its owner unambiguous.
  const moved = isLabel && Math.hypot(at.x - input.ax, at.y - input.ay) > 3;
  leader!.style.visibility = moved ? 'visible' : 'hidden';
  if (moved) {
    const ex = Math.min(at.x + p.w / 2, Math.max(at.x - p.w / 2, input.fx));
    const ey = Math.min(at.y + p.h / 2, Math.max(at.y - p.h / 2, input.fy));
    const dx = ex - input.fx;
    const dy = ey - input.fy;
    leader!.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
    leader!.style.transform = `translate(${input.fx.toFixed(1)}px, ${input.fy.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
  }
}

const PINNED: () => number[] = () => [0, 0];

export function LabelLayer({
  entries,
  selectedId,
  hoveredId,
  reducedMotion,
  sides,
  scale,
  zone,
  onSelect,
  onHover,
}: {
  /** Size of the interface, for wall displays. */
  scale: number;
  /** The taller time zone stands along the bottom. */
  zone: boolean;
  onSelect?: (id: AssetId) => void;
  onHover: (id: AssetId, over: boolean) => void;
  sides: Sides;
  entries: LabelEntry[];
  selectedId: AssetId | null;
  hoveredId: AssetId | null;
  reducedMotion: boolean;
}) {
  const size = useThree((s) => s.size);
  const parts = useRef(new Map<AssetId, Parts>());
  const last = useRef({
    view: new Matrix4(),
    projection: new Matrix4(),
    key: '',
    placements: new Map<string, LabelPlacement>(),
    inputs: [] as LabelInput[],
    meta: new Map<string, { strong: boolean; occluded: boolean }>(),
  });

  const part = (id: AssetId) => {
    let p = parts.current.get(id);
    if (!p) parts.current.set(id, (p = { w: 0, h: 0, relX: 0, relY: 0 }));
    return p;
  };

  useFrame(({ camera }) => {
    // <Html> renders into its own React root, so nodes can arrive a frame late.
    if (!entries.every((e) => part(e.id).box && part(e.id).dot && part(e.id).leader)) return;

    camera.updateMatrixWorld();
    const { width, height } = size;
    const l = last.current;
    const key = `${scale}|${zone}|${layers.open}|${width}x${height}|${sides.left}-${sides.right}|${selectedId}|${hoveredId}|${entries.map((e) => e.name + e.value + e.card.rows + e.card.note).join('|')}`;
    const mounted = entries.every((e) => part(e.id).box === part(e.id).seen);
    const draw = () => {
      const now = performance.now();
      for (const input of l.inputs) {
        const p = part(input.id as AssetId);
        const { strong, occluded } = l.meta.get(input.id)!;
        writePlacement(p, glideTo(p, l.placements.get(input.id)!, input, now, reducedMotion), input, strong, occluded);
      }
    };
    if (mounted && key === l.key && l.view.equals(camera.matrixWorld) && l.projection.equals(camera.projectionMatrix)) {
      // Nothing to lay out again; only finish glides that are under way.
      if (entries.some((e) => part(e.id).glide)) draw();
      return;
    }
    l.key = key;
    for (const e of entries) part(e.id).seen = part(e.id).box!;
    l.view.copy(camera.matrixWorld);
    l.projection.copy(camera.projectionMatrix);

    const bottom = width < NARROW ? 0 : (zone ? 120 : 104) * scale;
    const focusId = selectedId ?? hoveredId;
    l.meta.clear();

    liftNodes();
    l.inputs = entries.map((e): LabelInput => {
      const p = part(e.id);
      const plan = labelPlan(e.id === focusId, width);
      const occluded = plan.show && isOccluded(e.id, camera);
      const open = e.id === selectedId && plan.strong && !plan.compact;
      if (plan.show) writeContent(p, e, plan, open, scale);
      l.meta.set(e.id, { strong: plan.strong, occluded });
      const { anchor, top } = LIVE_POINTS[e.id];
      const [ax, ay] = project(anchor, camera, width, height);
      const [fx, fy] = project(top, camera, width, height);
      return {
        id: e.id,
        ax,
        ay,
        fx,
        fy,
        w: p.w,
        card: open,
        h: p.h,
        priority: e.id === focusId ? 0 : e.id === hoveredId ? 1 : 2,
        // An occluded label goes, unless it has focus: then it only dims, so
        // the operator never loses the reading they asked for.
        // On a phone the name of the opened store layer stands in the same place as the battery's.
        hidden: !plan.show || (occluded && !plan.strong) || (plan.compact && !plan.strong && e.id === 'heat-battery' && layers.open > 0.5),
        body: projectBox(LIVE_BOX[e.id], camera, width, height),
      };
    });

    l.placements = layoutLabels(l.inputs, width, height, l.placements, sides, [
      projectBox(TUNNELS.clone().translate(_v.set(0, lift('tunnels'), 0)), camera, width, height),
      { x0: 0, y0: 0, x1: width, y1: width < NARROW ? 0 : 64 * scale }, // the top bar
      { x0: 0, y0: height - bottom, x1: width, y1: height }, // the tools along the bottom
    ], width < NARROW ? (height > 520 ? 48 : 0) : sides.left && sides.right ? 0 : 106 * scale, bottom); // a side put away leaves its button under the title
    // The tip of a picked place stands clear of the model itself (Hits.tsx).
    for (const i of l.inputs) part(i.id as AssetId).box!.dataset.base = i.body.y1.toFixed();
    draw();
  });

  return (
    <Html calculatePosition={PINNED} zIndexRange={[20, 0]} pointerEvents="none" style={{ pointerEvents: 'none' }}>
      {entries.map((e) => (
        <div key={e.id}>
          <div
            ref={(el) => void (part(e.id).leader = el)}
            style={{
              position: 'absolute',
              visibility: 'hidden',
              height: 1,
              transformOrigin: '0 0',
              background: SCENE_TOKENS.labelInkMuted,
              opacity: 0.55,
              zIndex: 1,
            }}
          />
          <div
            ref={(el) => void (part(e.id).dot = el)}
            style={{
              position: 'absolute',
              visibility: 'hidden',
              width: DOT_SIZE,
              height: DOT_SIZE,
              borderRadius: '50%',
              background: SCENE_TOKENS.labelInkMuted,
              zIndex: 2,
            }}
          />
          <div
            ref={(el) => void (part(e.id).box = el)}
            data-label={e.id}
            // The same choice as clicking the model, and the way in by keyboard.
            // Stopped here, or the canvas would read it as a click on nothing.
            role="button"
            tabIndex={onSelect ? 0 : -1}
            aria-pressed={selectedId === e.id}
            onPointerDown={(ev) => ev.stopPropagation()}
            onClick={(ev) => { ev.stopPropagation(); onSelect?.(e.id); }}
            onFocus={(ev) => { if (onSelect && selectedId !== e.id && ev.currentTarget.matches(':focus-visible')) showTip({ id: e.id, by: ev.currentTarget.getBoundingClientRect() }); }}
            onBlur={hideTip}
            onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); hideTip(); onSelect?.(e.id); } }}
            onPointerEnter={() => onSelect && onHover(e.id, true)}
            onPointerLeave={() => onHover(e.id, false)}
            style={{
              position: 'absolute',
              visibility: 'hidden',
              pointerEvents: onSelect ? 'auto' : 'none',
              cursor: 'pointer',
              width: 'max-content',
              boxSizing: 'border-box',
              borderRadius: 3,
              borderWidth: 1,
              borderStyle: 'solid',
              whiteSpace: 'nowrap',
              fontFamily: 'var(--font-sans)',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              boxShadow: '0 2px 10px rgba(0,0,0,0.5)',
              background: SCENE_TOKENS.labelSurface,
              transition: reducedMotion ? 'none' : 'opacity 140ms ease-out',
            }}
          />
        </div>
      ))}
    </Html>
  );
}
