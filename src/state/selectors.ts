// ─────────────────────────────────────────────────────────────────────────
// DERIVED values — computed from TwinState, never stored.
// This is where "one source of truth" is enforced.
//
// Provenance of each rule is annotated:
//   reference — directly visible/stated in source material
//   inferred  — a causal mapping we accept but the source does not state
//   derived   — deterministic computation over confirmed/accepted rules
//   simulated — prototype-only behaviour
// ─────────────────────────────────────────────────────────────────────────
import type {
  TwinState,
  Season,
  Quarter,
  OperatingDirective,
  HeatDestination,
  OperationalStatus,
} from './twinStore';

// ── reference: quarter → season, from the source timeline labels ──────────
const QUARTER_SEASON: Record<Quarter, Season> = {
  1: 'winter',
  2: 'spring',
  3: 'summer',
  4: 'autumn',
};

export const seasonForQuarter = (q: Quarter): Season => QUARTER_SEASON[q];
export const selectSeason = (s: TwinState): Season => QUARTER_SEASON[s.quarter];

/**
 * Directive → heat destination.
 *
 * provenance:
 *   passenger_priority → battery   — reference (transcript: "prioritise
 *                                    passenger comfort by diverting heat to
 *                                    subterranean batteries")
 *   farm_supply        → farms     — reference (transcript: "fuelling
 *                                    vertical farms")
 *   housing_supply     → estate    — reference (tutorial: "sending it to
 *                                    farms, homes"; HOUSING directive +
 *                                    estate node/feed in source UI)
 *   revenue_priority   → farms     — INFERRED. No direct source statement
 *                                    routes the revenue directive; the
 *                                    transcript equates revenue with farms
 *                                    but the UI lists them separately.
 */
const DIRECTIVE_DESTINATION: Record<OperatingDirective, Exclude<HeatDestination, 'paused'>> = {
  passenger_priority: 'battery',
  farm_supply: 'farms',
  housing_supply: 'estate',
  revenue_priority: 'farms', // inferred
};

/** Mappings the source does not directly state (surfaced for the UI/docs). */
export const INFERRED_DESTINATION_MAPPINGS: readonly OperatingDirective[] = ['revenue_priority'];

/**
 * Actual heat routing. `paused` when ATO is off — a PROTOTYPE EXTENSION:
 * the source shows ATO enabled throughout and never demonstrates ATO-off.
 */
export const selectHeatDestination = (s: TwinState): HeatDestination =>
  s.atoEnabled ? DIRECTIVE_DESTINATION[s.directive] : 'paused';

/** Destination a directive WOULD use if ATO were enabled (ignores ATO). */
export const destinationForDirective = (d: OperatingDirective): HeatDestination =>
  DIRECTIVE_DESTINATION[d];

/**
 * Directive → operational status.
 * provenance: INFERRED / ACCEPTED SIMULATION RULE. The source shows only two
 * statuses across all sampled quarters, but never proves the per-directive
 * attribution (directives change mid-quarter in the demo).
 */
export const selectOperationalStatus = (s: TwinState): OperationalStatus => {
  if (!s.atoEnabled) return 'manual_hold'; // prototype extension
  return s.directive === 'passenger_priority' ? 'subsurface_stabilisation' : 'surface_extraction';
};

/**
 * `directive` is a remembered OBJECTIVE; it is actively EXECUTED only while
 * ATO is on. UI must distinguish "selected" from "executing".
 */
export const selectDirectiveActive = (s: TwinState): boolean =>
  selectHeatDestination(s) !== 'paused';

/**
 * Narrative note — derived strictly from confirmed state (directive + ATO).
 * Deliberately carries NO objective-alignment %, and NO risk/governance
 * claims: neither is supported by the source material.
 */
export const selectGridIntelligence = (s: TwinState): string => {
  switch (selectHeatDestination(s)) {
    case 'battery':
      return 'Prioritising sub-surface stabilisation — diverting heat to batteries.';
    case 'farms':
      return 'Prioritising surface extraction — feeding heat to vertical farms.';
    case 'estate':
      return 'Prioritising surface extraction — feeding heat to the housing estate.';
    case 'paused':
      return 'Autopilot disabled — automatic heat redistribution paused.';
  }
};

/**
 * Static reference-only value from the source dashboard ("objective
 * alignment: 73%"). Methodology UNKNOWN, so it is never recomputed and is
 * not stored in TwinState. Use only for static visual fidelity.
 */
export const REFERENCE_OBJECTIVE_ALIGNMENT_PCT = 73;

// ── UI label maps (presentation only — internal values stay semantic) ─────
export const DIRECTIVE_LABELS: Record<OperatingDirective, string> = {
  passenger_priority: 'Passengers',
  farm_supply: 'Farms',
  housing_supply: 'Housing',
  revenue_priority: 'Revenue',
};

export const STATUS_LABELS: Record<OperationalStatus, string> = {
  subsurface_stabilisation: 'Sub-Surface Stabilisation',
  surface_extraction: 'Surface Extraction',
  manual_hold: 'Manual Hold',
};

export const SEASON_LABELS: Record<Season, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

/** UI formats history — the store stores structure, not this string. */
export const formatHistoryPeriod = (e: { fiscalYear: number; quarter: Quarter }): string =>
  `Y${e.fiscalYear} Q${e.quarter} · ${SEASON_LABELS[seasonForQuarter(e.quarter)]}`;
