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

// ── Plan constants ────────────────────────────────────────────────────────
/** Y of every horizontal pipe centreline. */
export const PIPE_Y = 0.32;
export const PIPE_R = 0.24;
/** Street level. The estate stands on it; everything else is in the cutting. */
export const STREET_Y = 1.25;
/** The pit cut into the street. Its west and south sides sit well clear of the
 *  network, because the camera looks in over them. */
export const PIT = { x0: -5.7, x1: 3.25, z0: -2.75, z1: 3.75 } as const;
/** Slightly fatter so a junction reads as a fitting, not an overlap. */
export const JUNCTION_R = 0.31;

/** Three primary artery runs (constant Z, running along X). */
export const ARTERY_Z = [-1.9, 0, 1.9] as const;
export const ARTERY_X0 = -2.9;
export const ARTERY_X1 = 2.9;

/** Two cross-runs / manifold connections (constant X, running along Z). */
export const CROSS_X = [-1.5, 1.5] as const;

/** Terminal node anchors on the centre artery. */
export const BATTERY_X = -3.85;
export const ESTATE_X = 4.05;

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
        from: [xs[i], PIPE_Y, z],
        to: [xs[i + 1], PIPE_Y, z],
        radius: PIPE_R,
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
        from: [x, PIPE_Y, zs[i]],
        to: [x, PIPE_Y, zs[i + 1]],
        radius: PIPE_R * 0.86,
        row: 3 + c,
      });
    }
  });

  // Terminal spurs to the storage and civic destinations.
  edges.push({
    id: 'spur-battery',
    kind: 'spur',
    from: [ARTERY_X0, PIPE_Y, 0],
    to: [BATTERY_X + 0.34, PIPE_Y, 0],
    radius: PIPE_R * 0.92,
    row: 5,
  });
  edges.push({
    id: 'spur-estate',
    kind: 'spur',
    from: [ARTERY_X1, PIPE_Y, 0],
    to: [PIT.x1 + 0.05, PIPE_Y, 0],
    radius: PIPE_R * 0.92,
    row: 6,
  });

  return edges;
}

export const EDGES: PipeEdge[] = buildEdges();

// ── Junctions ─────────────────────────────────────────────────────────────
/** Every artery × cross-run intersection gets a collar so it reads as joined. */
export const JUNCTIONS: [number, number, number][] = CROSS_X.flatMap((x) =>
  ARTERY_Z.map((z) => [x, PIPE_Y, z] as [number, number, number]),
);

// ── Attached assets ───────────────────────────────────────────────────────
export interface FarmAnchor {
  id: AssetId;
  /** Point on the network the riser leaves from. */
  base: [number, number, number];
  /** Tower base height (top of riser). */
  riserTop: number;
}

/** Farms sit ON the network: two on cross-run junctions, one mid-span. */
export const FARM_ANCHORS: FarmAnchor[] = [
  { id: 'farm-1', base: [CROSS_X[0], PIPE_Y, ARTERY_Z[0]], riserTop: 0.72 },
  { id: 'farm-2', base: [0, PIPE_Y, ARTERY_Z[1]], riserTop: 0.72 },
  { id: 'farm-3', base: [CROSS_X[1], PIPE_Y, ARTERY_Z[2]], riserTop: 0.72 },
];

export const BATTERY_ANCHOR: [number, number, number] = [BATTERY_X, PIPE_Y + 0.06, 0];
export const ESTATE_ANCHOR: [number, number, number] = [ESTATE_X, STREET_Y, 0];
/** Three risers — the source estate reads as a multi-prong manifold. */
export const ESTATE_PRONG_Z = [-0.46, 0, 0.46] as const;

// ── Routing sets (edge ids that carry flow per destination) ───────────────
// DERIVED FROM DESTINATION ONLY. `farms` is shared by farm_supply and
// revenue_priority by design — the directive distinction belongs to the
// dashboard and must not be fabricated here.
const ARTERY_IDS = EDGES.filter((e) => e.kind === 'artery').map((e) => e.id);
const CROSS_IDS = EDGES.filter((e) => e.kind === 'cross').map((e) => e.id);

export const ROUTE_EDGES: Record<'battery' | 'farms' | 'estate', string[]> = {
  battery: [...ARTERY_IDS, ...CROSS_IDS, 'spur-battery'],
  farms: [...ARTERY_IDS, ...CROSS_IDS, 'riser-farm-1', 'riser-farm-2', 'riser-farm-3'],
  estate: [...ARTERY_IDS, ...CROSS_IDS, 'spur-estate'],
};

/**
 * Flow direction along an edge for a destination: +1 = from→to, −1 = to→from.
 * Heat travels west to the battery, east to the estate, and up the risers.
 */
export function flowDirection(edgeId: string, destination: 'battery' | 'farms' | 'estate'): number {
  if (edgeId.startsWith('riser-')) return 1; // always upward into a farm
  if (edgeId === 'spur-battery') return 1; // outward to the vessel
  if (edgeId === 'spur-estate') return 1; // outward to the manifold
  if (edgeId.startsWith('cross-')) return destination === 'battery' ? -1 : 1;
  return destination === 'battery' ? -1 : 1; // arteries: west for storage, east otherwise
}
