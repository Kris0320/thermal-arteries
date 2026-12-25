// ── Per-segment thermal state — SIMULATED PRESENTATION HEURISTIC ──────────
// Not a physical model and not a source-derived rule. TwinState v2 stores a
// single global `ambientTempC` plus per-farm `tempC`; the source scene shows
// MIXED blue/green segments at one moment, so the spatial variation has to be
// produced here, in presentation.
//
// ⚠️ HARD INVARIANT — the reason this file exists separately:
//    The thermal channel MUST be independent of the operating directive and
//    of the heat destination. Nothing in this module may accept, import or
//    read `directive`, `HeatDestination`, `selectHeatDestination`, or
//    `atoEnabled`. Cycling directives changes ROUTING MOTION ONLY; hue may
//    change only when temperature-bearing state changes (quarter advance,
//    ambient or farm temperatures).
//
// If this file ever needs the directive, that is a design error — raise it as
// a TwinState v3 discussion instead of widening the signature.
import { Color } from 'three';
import { thermalStops } from '../ui/heat';
import type { Farm } from '../state/twinStore';
import type { PipeEdge } from './network';

/** Deterministic, stable per-edge offset — never random at runtime, so a
 *  given state always renders identically. */
function stableOffset(edgeId: string): number {
  let h = 2166136261;
  for (let i = 0; i < edgeId.length; i++) {
    h ^= edgeId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // → roughly −2.4 … +2.4 °C
  return (((h >>> 0) % 1000) / 1000 - 0.5) * 4.8;
}

const midpoint = (e: PipeEdge): [number, number, number] => [
  (e.from[0] + e.to[0]) / 2,
  (e.from[1] + e.to[1]) / 2,
  (e.from[2] + e.to[2]) / 2,
];

/**
 * Influence of nearby farms — the only spatially-varying *state* input.
 * Farms run warmer than ambient, so segments near them bias warm.
 */
function farmInfluence(edge: PipeEdge, ambientTempC: number, farms: Farm[], anchors: [number, number, number][]): number {
  const [mx, , mz] = midpoint(edge);
  let total = 0;
  anchors.forEach((a, i) => {
    const farm = farms[i];
    if (!farm) return;
    const d = Math.hypot(mx - a[0], mz - a[2]);
    const falloff = Math.max(0, 1 - d / 2.6); // no influence beyond ~2.6 units
    total += (farm.tempC - ambientTempC) * 0.45 * falloff;
  });
  return total;
}

/**
 * Effective temperature of one pipe segment.
 * Inputs: ambient + stable spatial offset + adjacent farm temperatures.
 * Deliberately NO directive, NO destination, NO ATO state.
 */
export function segmentTempC(
  edge: PipeEdge,
  ambientTempC: number,
  farms: Farm[],
  farmAnchors: [number, number, number][],
): number {
  return ambientTempC + stableOffset(edge.id) + farmInfluence(edge, ambientTempC, farms, farmAnchors);
}

const _to = new Color();
/** Thermal hue for a segment temperature, from the shared scale. */
export function thermalColor(tempC: number, target = new Color()): Color {
  const { from, to, t } = thermalStops(tempC);
  return target.set(from).lerp(_to.set(to), t);
}
