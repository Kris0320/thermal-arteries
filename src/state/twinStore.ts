// ─────────────────────────────────────────────────────────────────────────
// THE CONTRACT — TwinState v2 (proposed; not yet frozen).
// Single source of truth for panels/ (Area A) and scene/ (Area B).
//
// v2 changes are evidence-driven, from the structural audit of the source
// demo video.
//
// Invariants:
//   • No two independently-writable sources of truth. Season, heat
//     destination, operational status and the intelligence note are all
//     DERIVED (state/selectors.ts) — never stored.
//   • Internal domain terminology is semantic; UI labels are separate.
//   • Field names state their meaning + unit.
//   • Presentation strings are not stored; history is structured + typed.
//   • NOT stored (deliberately, per audit): red-eye control, valve boxes,
//     bottom asset cards, objective alignment, risk/civic claims, manual
//     routing, timeline progress.
// ─────────────────────────────────────────────────────────────────────────
import { create } from 'zustand';
import { step, type Action } from '../sim/model';

// ── Domain vocabulary (internal — NOT UI labels) ──────────────────────────
export type Quarter = 1 | 2 | 3 | 4;
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/**
 * The four source-observed Operating Directives (v2, was a 2-value `mode`).
 * These are OBJECTIVES naming a beneficiary — not merely destinations.
 * Source: demo video, four mutually-exclusive icons with labels
 * "PASSENGERS / FARMS / HOUSING / REVENUE MODE ENABLED" (t=0, 4, 12, 56).
 */
export type OperatingDirective =
  | 'passenger_priority'
  | 'farm_supply'
  | 'housing_supply'
  | 'revenue_priority';

/**
 * Where redistributed heat is routed. DERIVED from directive + ATO — never
 * stored. `paused` is a prototype extension (ATO-off), not source-observed.
 */
export type HeatDestination = 'battery' | 'farms' | 'estate' | 'paused';

/**
 * Typed operational outcome recorded per quarter. The source only ever shows
 * two statuses; `manual_hold` is a labelled prototype extension.
 */
export type OperationalStatus =
  | 'subsurface_stabilisation' // passenger_priority under ATO
  | 'surface_extraction' //       farm/housing/revenue under ATO
  | 'manual_hold'; //             PROTOTYPE EXTENSION — ATO off (not in source)

export type GridStatus = 'nominal' | 'load_shedding';

/** Stable IDs for selectable twin elements (UI–3D linkage). */
export type AssetId = 'farm-1' | 'farm-2' | 'farm-3' | 'heat-battery' | 'estate';

export interface Farm {
  id: AssetId;
  label: string; // source-given name ("FARM 1"); stable, not free presentation text
  tempC: number; // °C
  heatSupplyPct: number; // 0–100, share of redirected heat this farm receives
}

/** Structured history — the UI formats "Y10 Q3 · Summer" from these. */
export interface HistoryEntry {
  fiscalYear: number;
  quarter: Quarter;
  status: OperationalStatus;
  revenueDeltaGbp: number;
}

export interface TwinState {
  // ── time ──────────────────────────────────────────────────────────────
  // `season` is intentionally ABSENT — derive via selectSeason(). Mapping
  // (Q1 Winter · Q2 Spring · Q3 Summer · Q4 Autumn) is source-confirmed.
  // Intra-quarter progress is intentionally NOT stored
  // (candidate SimulationClock concern).
  fiscalYear: number;
  quarter: Quarter;

  // ── control ───────────────────────────────────────────────────────────
  atoEnabled: boolean; // source shows ATO enabled throughout; off = prototype extension
  directive: OperatingDirective; // remembered objective; executes while ATO on
  estateFeedTargetTempC: number; // °C — operator setpoint, adjustable REGARDLESS of ATO

  // ── headline metrics ──────────────────────────────────────────────────
  ambientTempC: number; // °C
  passengerComfortPct: number; // 0–100
  energyReservesPct: number; // 0–100
  gridStatus: GridStatus;
  cumulativeRevenueGbp: number; // £, cumulative

  // ── twin elements ─────────────────────────────────────────────────────
  farms: Farm[];
  heatBatteryChargePct: number; // 0–100
  estateFeedCurrentTempC: number; // °C, actual delivered feed

  // ── history (structured, typed) ───────────────────────────────────────
  operationalHistory: HistoryEntry[];

  // ── UI–3D selection linkage ───────────────────────────────────────────
  // Persistent selection is shared. Transient hover stays LOCAL to the
  // owning component — deliberately not in the store.
  selectedAssetId: AssetId | null;
}

/**
 * Reference snapshot — values visible on the source dashboard at t=0.
 * v2 correction: estateFeedTargetTempC is 25 (the 3D label reads
 * "ESTATE: 10.0°C / TARGET: 25°C"); v1 incorrectly used 10.
 *
 * Two departures from the source, decided in review (2026-12-26):
 *   • reserves start at 20%, not 0%: a page that opens on a warning reads as a
 *     fault, and one that never clears stops meaning anything;
 *   • the history has no gaps. The source skips Y10 Q1 and Q4; both rows here
 *     are simulated.
 */
export const initialTwinState: TwinState = {
  fiscalYear: 10,
  quarter: 4,

  atoEnabled: true,
  directive: 'passenger_priority',
  estateFeedTargetTempC: 25,

  ambientTempC: 28.5,
  passengerComfortPct: 77,
  energyReservesPct: 20,
  gridStatus: 'nominal',
  cumulativeRevenueGbp: 25928,

  farms: [
    { id: 'farm-1', label: 'FARM 1', tempC: 26.1, heatSupplyPct: 20 },
    { id: 'farm-2', label: 'FARM 2', tempC: 26.1, heatSupplyPct: 20 },
    { id: 'farm-3', label: 'FARM 3', tempC: 26.1, heatSupplyPct: 20 },
  ],
  heatBatteryChargePct: 0,
  estateFeedCurrentTempC: 10.0,

  operationalHistory: [
    { fiscalYear: 10, quarter: 4, status: 'subsurface_stabilisation', revenueDeltaGbp: 400 },
    { fiscalYear: 10, quarter: 3, status: 'subsurface_stabilisation', revenueDeltaGbp: 1643 },
    { fiscalYear: 10, quarter: 2, status: 'surface_extraction', revenueDeltaGbp: 1814 },
    { fiscalYear: 10, quarter: 1, status: 'surface_extraction', revenueDeltaGbp: 900 },
    { fiscalYear: 9, quarter: 4, status: 'subsurface_stabilisation', revenueDeltaGbp: 0 },
  ],

  selectedAssetId: null,
};

interface TwinStore extends TwinState {
  setDirective: (directive: OperatingDirective) => void;
  toggleAto: () => void;
  adjustEstateFeed: (deltaC: number) => void;
  advanceQuarter: () => void;
  selectAsset: (assetId: AssetId | null) => void;
  reset: () => void;
}

export const useTwin = create<TwinStore>((set, get) => ({
  ...initialTwinState,

  setDirective: (directive) => set(step(get(), { type: 'setDirective', directive })),
  toggleAto: () => set(step(get(), { type: 'toggleAto' })),
  adjustEstateFeed: (deltaC) => set(step(get(), { type: 'adjustEstateFeed', deltaC })),
  advanceQuarter: () => set(step(get(), { type: 'advanceQuarter' })),
  selectAsset: (assetId) => set({ selectedAssetId: assetId }),
  reset: () => set(initialTwinState),
}));

export type { Action };
