// ── Label layout — pure screen-space maths, no React, no DOM, no three ────
// Greedy priority placement. Labels are placed most-important first and each
// one only has to clear what is already down, so a lower-priority label can
// never move a higher-priority one. With five labels this is a few hundred
// rectangle tests at most, cheap enough to re-run on every orbit frame.

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Width on each side hidden under floating panels. */
export interface Sides { left: number; right: number }

export interface LabelInput {
  id: string;
  /** Projected label anchor, the centre of its home position (px). */
  ax: number;
  ay: number;
  /** Projected top of the node: where the dot and the leader line attach (px). */
  fx: number;
  fy: number;
  /** Measured label size (px). */
  w: number;
  h: number;
  /** 0 = focused (selected, else hovered), 1 = hovered while another node is
   *  selected, 2 = everything else. */
  priority: number;
  /** Hidden by width tier, by occlusion, or behind the camera. */
  hidden: boolean;
  /** Projected silhouette of the node, which OTHER labels try not to cover. */
  body: Rect;
  /** An opened card: stands beside its node instead of on top of it. */
  card?: boolean;
}

export type LabelMode = 'label' | 'dot' | 'hidden';

export interface LabelPlacement {
  mode: LabelMode;
  /** Centre of the label box, or of the dot (px). */
  x: number;
  y: number;
  /** Candidate slot in use. Fed back in as `previous` to stop flicker. */
  slot: number;
}

/** Minimum clear distance between any two placed marks. */
export const LABEL_GAP = 4;
/** Safe padding between a label and the canvas edge. */
export const EDGE_PAD = 12;
export const DOT_SIZE = 6;
/** Extra clearance required before a displaced label may return home. Without
 *  it, a label on the threshold flips between two slots every frame. */
const RETURN_MARGIN = 6;
/** How far a label already in place may drift over another node before it moves. */
const BODY_TOLERANCE = 12;

/** Offsets from home in units of (half width, full height). Near slots first,
 *  so a label moves the least it can. Slot 0 is home. */
const SLOTS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -1],
  [1, 0],
  [-1, 0],
  [1, -1],
  [-1, -1],
  [0, -2],
  [1, 1],
  [-1, 1],
  [-1, -2],
  [0, -3],
];

const hits = (a: Rect, b: Rect, gap: number) =>
  a.x0 - gap < b.x1 && b.x0 < a.x1 + gap && a.y0 - gap < b.y1 && b.y0 < a.y1 + gap;

const clear = (r: Rect, others: readonly Rect[], gap: number) =>
  others.every((o) => !hits(r, o, gap));

const around = (x: number, y: number, w: number, h: number): Rect => ({
  x0: x - w / 2,
  y0: y - h / 2,
  x1: x + w / 2,
  y1: y + h / 2,
});

const clamp = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

/** Slots of a card, numbered after the label slots: left, right, above, below. */
const CARD_SLOT = 100;
const CARD_GAP = 22;
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/** The side of the node where a card hides least of it and of the others. */
function besideNode(l: LabelInput, bodies: readonly Rect[], width: number, height: number, sides: Sides, insetBottom: number, previous?: number) {
  const b = l.body, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const spots = [
    [b.x0 - CARD_GAP - l.w / 2, cy], [b.x1 + CARD_GAP + l.w / 2, cy],
    [cx, b.y0 - CARD_GAP - l.h / 2], [cx, b.y1 + CARD_GAP + l.h / 2],
  ];
  let best = { x: 0, y: 0, slot: 0 }, least = Infinity;
  spots.forEach(([sx, sy], i) => {
    const x = clamp(sx, sides.left + EDGE_PAD + l.w / 2, width - sides.right - EDGE_PAD - l.w / 2);
    const y = clamp(sy, EDGE_PAD + l.h / 2, height - Math.max(EDGE_PAD, insetBottom) - l.h / 2);
    const r = around(x, y, l.w, l.h);
    // its own node counts most; the side in use has to be clearly beaten
    const cost = overlap(r, b) * 3 + bodies.reduce((sum, o) => sum + overlap(r, o), 0) - (previous === CARD_SLOT + i ? 2500 : 0);
    if (cost < least) { least = cost; best = { x, y, slot: CARD_SLOT + i }; }
  });
  return best;
}

const HIDDEN: LabelPlacement = { mode: 'hidden', x: 0, y: 0, slot: 0 };

export function layoutLabels(
  inputs: readonly LabelInput[],
  width: number,
  height: number,
  previous?: ReadonlyMap<string, LabelPlacement>,
  sides: Sides = { left: 0, right: 0 },
  /** What an opened card should keep clear of besides the nodes. */
  avoid: readonly Rect[] = [],
  /** Height at the top that belongs to the title. */
  insetTop = 0,
  /** Height at the bottom under the time and the tools, which would cover a card. */
  insetBottom = 0,
): Map<string, LabelPlacement> {
  const out = new Map<string, LabelPlacement>();
  const placed: Rect[] = [];
  // Array.sort is stable, so equal priorities keep their input order and the
  // same view always resolves the same way.
  const order = [...inputs].sort((a, b) => a.priority - b.priority);

  for (const l of order) {
    const nodeOnCanvas = l.fx >= sides.left && l.fx <= width - sides.right && l.fy >= 0 && l.fy <= height;
    // A label clamped to the edge for a node that is off-canvas would point at
    // nothing, so it goes entirely.
    if (l.hidden || !nodeOnCanvas) {
      out.set(l.id, HIDDEN);
      continue;
    }

    const at = (slot: number) => {
      const [kx, ky] = SLOTS[slot];
      const x = clamp(l.ax + kx * (l.w / 2 + 10), sides.left + EDGE_PAD + l.w / 2, width - sides.right - EDGE_PAD - l.w / 2);
      const y = clamp(l.ay + ky * (l.h + LABEL_GAP + 1), insetTop + EDGE_PAD + l.h / 2, height - EDGE_PAD - l.h / 2);
      return { x, y, rect: around(x, y, l.w, l.h) };
    };

    const bodies = inputs.filter((o) => o.id !== l.id).map((o) => o.body);
    const prev = previous?.get(l.id);
    const prevSlot = prev?.mode === 'label' && prev.slot < SLOTS.length ? prev.slot : 0;

    if (l.card) {
      const { x, y, slot: side } = besideNode(l, [...bodies, ...avoid], width, height, sides, insetBottom, prev?.slot);
      placed.push(around(x, y, l.w, l.h));
      out.set(l.id, { mode: 'label', x, y, slot: side });
      continue;
    }

    let slot = -1;
    if (l.priority === 0) {
      slot = 0; // the focused label is placed first and never gives way
    } else {
      const free = (n: number, labelGap: number, bodyGap: number) =>
        clear(at(n).rect, placed, labelGap) && clear(at(n).rect, bodies, bodyGap);
      const find = (test: (n: number) => boolean) => SLOTS.findIndex((_, n) => test(n));

      // 1. Go home once there is comfortable room, 2. else stay put, letting
      // the box graze a node, 3. else the nearest slot clear of labels and
      // nodes, 4. else clear of labels only. Label overlap is never allowed;
      // covering a node is only discouraged.
      if (prevSlot !== 0 && free(0, LABEL_GAP + RETURN_MARGIN, RETURN_MARGIN)) slot = 0;
      else if (free(prevSlot, LABEL_GAP, -BODY_TOLERANCE)) slot = prevSlot;
      else slot = find((n) => free(n, LABEL_GAP, 0));
      if (slot < 0) slot = free(prevSlot, LABEL_GAP, -Infinity) ? prevSlot : find((n) => free(n, LABEL_GAP, -Infinity));
    }

    if (slot >= 0) {
      const { x, y, rect } = at(slot);
      placed.push(rect);
      out.set(l.id, { mode: 'label', x, y, slot });
      continue;
    }

    // No room for text: fall back to a dot on the node, then to nothing.
    const dot = around(l.fx, l.fy, DOT_SIZE, DOT_SIZE);
    if (clear(dot, placed, LABEL_GAP)) {
      placed.push(dot);
      out.set(l.id, { mode: 'dot', x: l.fx, y: l.fy, slot: 0 });
    } else {
      out.set(l.id, HIDDEN);
    }
  }
  return out;
}
