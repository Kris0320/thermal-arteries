// ── Scene topology — pure data, no React, no store ────────────────────────
// The source is a CONNECTED, intersecting lattice: long artery runs with
// perpendicular cross-runs, and consumers/storage physically attached to it.
// Routing cannot be depicted on non-touching geometry, so every node hangs
// off a real edge and every intersection carries a junction collar.
//
// Fidelity target is FUNCTIONAL TOPOLOGY, not engineering reconstruction:
// counts and relationships are source-faithful; exact spacing is a
// legibility choice.
import type { AssetId } from '../state/twinStore';

// ── Scale ─────────────────────────────────────────────────────────────────
/** One unit is 8 metres, for everything: tunnels, trains, depth, buildings. */
export const UNIT_M = 8;
/** Deep tube running tunnels are 3.56 m inside; with the lining, about 3.84 m. */
export const PIPE_R = 1.92 / UNIT_M;
/** Heat pipes: the middle run, the cross-runs and the spurs. Clearly thinner than a
 *  tunnel, so the two never read as the same thing. */
export const HEAT_R = PIPE_R * 0.55;
/** Shafts, up to the surface and down to the store. */
export const RISER_R = HEAT_R * 0.85;
/** Top of the rails, in metres from the centre of the tunnel. */
export const RAIL_TOP_M = -1.19;
/** Siemens 2024 Stock cars: 12.63 m each, 2.648 m wide, 2.844 m high. The real train
 *  has nine and is longer than the block, so neither end would ever be in view; four
 *  are drawn. */
export const TRAIN = { cars: 4, length: (4 * 12.63) / UNIT_M, width: 2.648 / UNIT_M, height: 2.844 / UNIT_M };

// ── Plan constants ────────────────────────────────────────────────────────
/** Centreline of the middle artery. */
export const PIPE_Y = 0.32;
/** Street level, 24 m above the middle artery: the average deep tube depth. */
export const STREET_Y = PIPE_Y + 24 / UNIT_M;
/** Tunnels run at different depths, as they do in reality: 19, 24 and 29 m. */
const ROW_DROP = 5 / UNIT_M;
export const rowY = (z: number) => PIPE_Y - (z / 1.9) * ROW_DROP;
/** The block of ground on show: 102 x 51 m, down to 32 m. The ground in front of
 *  it (west of x1 and south of z0) is dug away; the city stands on the rest. */
export const BLOCK = { x0: -5.2, x1: 7.5, z0: -3.2, z1: 3.2 } as const;
/** Thickness of the street and the ground just under it. */
export const SLAB = 4.8 / UNIT_M;
export const FLOOR_Y = STREET_Y - 32 / UNIT_M;

/** Three primary artery runs (constant Z, running along X). */
export const ARTERY_Z = [-1.9, 0, 1.9] as const;
export const ARTERY_X0 = -2.9;
export const ARTERY_X1 = 2.9;

/** Two cross-runs / manifold connections (constant X, running along Z). */
export const CROSS_X = [-1.5, 1.5] as const;

/** Terminal node anchors on the centre artery. */
export const BATTERY_X = -3.85;
export const ESTATE_X = 5.45;

export type EdgeKind = 'artery' | 'cross' | 'spur' | 'riser';

export interface PipeEdge {
  id: string;
  kind: EdgeKind;
  from: [number, number, number];
  to: [number, number, number];
  radius: number;
  /** Which artery row this belongs to (for the thermal heuristic's stable offset). */
  row: number;
}

// ── Edges ─────────────────────────────────────────────────────────────────
// Arteries are split at each cross-run so segments can hold INDEPENDENT
// thermal states — the source shows mixed blue/green along one run.
function buildEdges(): PipeEdge[] {
  const edges: PipeEdge[] = [];
  const xs = [ARTERY_X0, CROSS_X[0], CROSS_X[1], ARTERY_X1];

  ARTERY_Z.forEach((z, row) => {
    for (let i = 0; i < xs.length - 1; i++) {
      edges.push({
        id: `artery-${row}-${i}`,
        kind: 'artery',
        from: [xs[i], rowY(z), z],
        to: [xs[i + 1], rowY(z), z],
        radius: row === 1 ? HEAT_R : PIPE_R,
        row,
      });
    }
  });

  // Cross-runs, split by the centre artery so they are segmented too.
  CROSS_X.forEach((x, c) => {
    const zs = [ARTERY_Z[0], ARTERY_Z[1], ARTERY_Z[2]];
    for (let i = 0; i < zs.length - 1; i++) {
      edges.push({
        id: `cross-${c}-${i}`,
        kind: 'cross',
        from: [x, rowY(zs[i]), zs[i]],
        to: [x, rowY(zs[i + 1]), zs[i + 1]],
        radius: HEAT_R,
        row: 3 + c,
      });
    }
  });

  // Terminal spurs to the storage and civic destinations.
  edges.push({
    id: 'spur-battery',
    kind: 'spur',
    from: [ARTERY_X0, PIPE_Y, 0],
    to: [BATTERY_X, PIPE_Y, 0],
    radius: HEAT_R,
    row: 5,
  });
  edges.push({
    id: 'spur-estate',
    kind: 'spur',
    from: [ARTERY_X1, PIPE_Y, 0],
    to: [ESTATE_X, PIPE_Y, 0],
    radius: HEAT_R,
    row: 6,
  });

  return edges;
}

export const EDGES: PipeEdge[] = buildEdges();

// ── Junctions ─────────────────────────────────────────────────────────────
/** Every artery × cross-run intersection gets a collar so it reads as joined. */
export const JUNCTIONS: [number, number, number][] = CROSS_X.flatMap((x) =>
  ARTERY_Z.map((z) => [x, rowY(z), z] as [number, number, number]),
);

// ── Attached assets ───────────────────────────────────────────────────────
export interface FarmAnchor {
  id: AssetId;
  /** Point on the network the riser leaves from. */
  base: [number, number, number];
  /** Tower base height (top of riser). */
  riserTop: number;
}

/** Farms stand at street level, in a row along the lane. All three shafts rise from
 *  the centre artery, which is the heat pipe; the outer two carry trains. */
const FARM_X = [-1.9, 0, 1.9] as const;
export const FARM_ANCHORS: FarmAnchor[] = [
  { id: 'farm-1', base: [FARM_X[0], PIPE_Y, 0], riserTop: STREET_Y },
  { id: 'farm-2', base: [FARM_X[1], PIPE_Y, 0], riserTop: STREET_Y },
  { id: 'farm-3', base: [FARM_X[2], PIPE_Y, 0], riserTop: STREET_Y },
];

/** The battery: four upright tanks in a row, 13 m tall, on the store's floor. */
export const TANKS = { x: -4.55, z: [-1.05, -0.35, 0.35, 1.05], r: 0.29, h: 1.6 } as const;
export const BATTERY_ANCHOR: [number, number, number] = [BATTERY_X, PIPE_Y + 0.06, 0];
export const ESTATE_ANCHOR: [number, number, number] = [ESTATE_X, STREET_Y, 0];

// ── Heat routes ───────────────────────────────────────────────────────────
// DERIVED FROM DESTINATION ONLY. `farms` is shared by farm_supply and
// revenue_priority by design — the directive distinction belongs to the
// dashboard and must not be fabricated here.
/** A stretch of heat pipe with heat moving in it, always from `from` to `to`.
 *  `at` is how far the heat has come from the tunnel wall, so that the bands
 *  carry on from one stretch to the next. */
export interface HeatRun { id: string; from: [number, number, number]; to: [number, number, number]; at: number }
type Destination = 'battery' | 'farms' | 'estate';

const centre = (x: number): [number, number, number] => [x, PIPE_Y, 0];
/** Out of both tunnels, down or up the cross-runs, to the centre pipe. The
 *  tunnels themselves have no bands: they are where the heat comes from. */
const INTO_CENTRE: HeatRun[] = CROSS_X.flatMap((x, c) => [ARTERY_Z[0], ARTERY_Z[2]].map((z, i): HeatRun => {
  const wall = PIPE_R / Math.hypot(z, rowY(z) - PIPE_Y);
  return { id: `cross-${c}-${i}`, from: [x, rowY(z) + (PIPE_Y - rowY(z)) * wall, z * (1 - wall)], to: centre(x), at: 0 };
}));
const CROSS_LENGTH = Math.hypot(ARTERY_Z[2], rowY(ARTERY_Z[2]) - PIPE_Y) - PIPE_R;
const along = (id: string, x0: number, x1: number): HeatRun => ({ id, from: centre(x0), to: centre(x1), at: CROSS_LENGTH });

/** Along the centre pipe, only as far as the place that takes the heat. */
export const HEAT_RUNS: Record<Destination, HeatRun[]> = {
  battery: [...INTO_CENTRE, along('west', CROSS_X[1], BATTERY_X)],
  farms: [
    ...INTO_CENTRE,
    along('to-farm-1', CROSS_X[0], FARM_X[0]),
    along('to-farm-2-west', CROSS_X[0], FARM_X[1]),
    along('to-farm-2-east', CROSS_X[1], FARM_X[1]),
    along('to-farm-3', CROSS_X[1], FARM_X[2]),
  ],
  estate: [...INTO_CENTRE, along('east', CROSS_X[0], ESTATE_X)],
};

/** The uprights that carry the heat on: up to the street, or down to the store.
 *  Same `at` as above, at the foot of the upright. */
export const HEAT_RISERS: Record<Destination, { id: string; up: boolean; at: number }[]> = {
  battery: [{ id: 'riser-battery', up: false, at: CROSS_LENGTH + CROSS_X[1] - BATTERY_X }],
  farms: FARM_X.map((x, i) => ({ id: `riser-farm-${i + 1}`, up: true, at: CROSS_LENGTH + Math.min(...CROSS_X.map((c) => Math.abs(c - x))) })),
  estate: [{ id: 'riser-estate', up: true, at: CROSS_LENGTH + ESTATE_X - CROSS_X[0] }],
};
