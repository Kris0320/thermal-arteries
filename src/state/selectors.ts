// ─────────────────────────────────────────────────────────────────────────
// DERIVED values — computed from TwinState, never stored.
// This is where "one source of truth" is enforced: anything that can be
// computed from stored state lives here as a pure selector.
// ─────────────────────────────────────────────────────────────────────────
import type {
  TwinState,
  Season,
  Quarter,
  Mode,
  OperationalStatus,
} from './twinStore';

/** Heat-flow destination — derived, three-valued (point 7). */
export type HeatFlow = 'battery' | 'farms' | 'paused';

// ── Confirmed source mapping: fiscal quarter → season ─────────────────────
// From the source dashboard timeline (Q1 Winter · Q2 Spring · Q3 Summer ·
// Q4 Autumn). Deterministic, so season is derived — never independently set.
const QUARTER_SEASON: Record<Quarter, Season> = {
  1: 'winter',
  2: 'spring',
  3: 'summer',
  4: 'autumn',
};

export const seasonForQuarter = (q: Quarter): Season => QUARTER_SEASON[q];
export const selectSeason = (s: TwinState): Season => QUARTER_SEASON[s.quarter];

/** Actual heat routing. ATO off → paused (no automatic redistribution). */
export const selectHeatFlow = (s: TwinState): HeatFlow => {
  if (!s.atoEnabled) return 'paused';
  return s.mode === 'passenger_comfort' ? 'battery' : 'farms';
};

/** Operational status of the current tick — derived from mode + ATO. */
export const selectOperationalStatus = (s: TwinState): OperationalStatus => {
  if (!s.atoEnabled) return 'manual_hold';
  return s.mode === 'passenger_comfort' ? 'sub_surface_stabilisation' : 'surface_extraction';
};

/** Estate-feed manual control is available ONLY while ATO is disabled. */
export const selectEstateFeedEditable = (s: TwinState): boolean => !s.atoEnabled;

/** `mode` is a remembered STRATEGY; it is actively EXECUTED only while ATO is
 *  on (heat flow not paused). UI must distinguish "selected" from "executing". */
export const selectStrategyActive = (s: TwinState): boolean => selectHeatFlow(s) !== 'paused';

/** Narrative note — derived strictly from confirmed state (mode + ATO routing).
 *  No objective-alignment %, no governance/risk claims: those are not
 *  supported by the source material. */
export const selectGridIntelligence = (s: TwinState): string => {
  switch (selectOperationalStatus(s)) {
    case 'sub_surface_stabilisation':
      return 'Prioritising sub-surface stabilisation — diverting heat to batteries.';
    case 'surface_extraction':
      return 'Prioritising surface extraction — feeding heat to vertical farms.';
    case 'manual_hold':
      return 'Autopilot disabled — heat redistribution paused; estate feed under manual control.';
  }
};

/** Reference-only static value from the source dashboard ("objective
 *  alignment: 73%"). Its methodology is UNKNOWN, so it is never recomputed.
 *  Use only for static visual fidelity, labelled as `reference`. */
export const REFERENCE_OBJECTIVE_ALIGNMENT_PCT = 73;

// ── UI label maps (presentation only — internal values stay semantic) ─────
export const MODE_LABELS: Record<Mode, string> = {
  passenger_comfort: 'Passengers',
  productive_use: 'Revenue',
};

export const STATUS_LABELS: Record<OperationalStatus, string> = {
  sub_surface_stabilisation: 'Sub-Surface Stabilisation',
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
