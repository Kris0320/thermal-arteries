// ─────────────────────────────────────────────────────────────────────────
// THE CONTRACT (under review — not yet frozen).
// Single source of truth for panels/ (Area A) and scene/ (Area B).
// Rules enforced by this revision:
//   • No two independently-writable sources of truth. `season`, heat-flow
//     destination, objective alignment, the intelligence note and the
//     operational-status *label* are all DERIVED (see state/selectors.ts) —
//     never stored.
//   • Internal domain terminology is semantic; UI labels are separate.
//   • Field names state their meaning + unit.
//   • Presentation strings are not stored; history is structured + typed.
// ─────────────────────────────────────────────────────────────────────────
import { create } from 'zustand';
import { step, type Action } from '../sim/model';

// ── Domain vocabulary (internal — NOT UI labels) ──────────────────────────
export type Quarter = 1 | 2 | 3 | 4;
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/** Operator objective for the autopilot. UI may render these as
 *  "Passengers" / "Revenue" (see MODE_LABELS) to match the source dashboard. */
export type Mode = 'passenger_comfort' | 'productive_use';

/** Typed operational outcome recorded per quarter. */
export type OperationalStatus =
  | 'sub_surface_stabilisation' // passenger_comfort under ATO
  | 'surface_extraction' //        productive_use under ATO
  | 'manual_hold'; //              ATO disabled — no automatic redistribution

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
  // `season` is intentionally ABSENT — derive it via selectSeason(). The
  // fiscal-quarter → season mapping is confirmed by the source dashboard
  // timeline (Q1 Winter · Q2 Spring · Q3 Summer · Q4 Autumn).
  fiscalYear: number;
  quarter: Quarter;

  // ── control ───────────────────────────────────────────────────────────
  atoEnabled: boolean; // autopilot orchestrating? when false → heat flow paused
  mode: Mode; // objective setting; only *acts* on heat flow while atoEnabled
  estateFeedTargetTempC: number; // °C, manual Housing Estate Feed target

  // ── headline metrics ──────────────────────────────────────────────────
  ambientTempC: number; // °C
  passengerComfortPct: number; // 0–100
  energyReservesPct: number; // 0–100
  gridStatus: GridStatus;
  cumulativeRevenueGbp: number; // £, cumulative

  // ── twin elements ─────────────────────────────────────────────────────
  farms: Farm[];
  heatBatteryChargePct: number; // 0–100
  estateFeedCurrentTempC: number; // °C, actual (tracks target)

  // ── history (structured, typed) ───────────────────────────────────────
  operationalHistory: HistoryEntry[];

  // ── UI–3D selection linkage ───────────────────────────────────────────
  // Persistent selection is shared (both panels + 3D react to it).
  // NOTE: transient *hover* is deliberately NOT here — keep hover local to
  // whichever component owns it; only promote to the store if both surfaces
  // genuinely need the same hover.
  selectedAssetId: AssetId | null;
}

// Reference snapshot (values visible on the source dashboard). Provenance +
// ranges are documented in SPEC.md §Provenance, not per-field at runtime.
export const initialTwinState: TwinState = {
  fiscalYear: 10,
  quarter: 4,

  atoEnabled: true,
  mode: 'passenger_comfort',
  estateFeedTargetTempC: 10,

  ambientTempC: 28.5,
  passengerComfortPct: 77,
  energyReservesPct: 0,
  gridStatus: 'load_shedding',
  cumulativeRevenueGbp: 25928,

  farms: [
    { id: 'farm-1', label: 'FARM 1', tempC: 26.1, heatSupplyPct: 20 },
    { id: 'farm-2', label: 'FARM 2', tempC: 26.1, heatSupplyPct: 20 },
    { id: 'farm-3', label: 'FARM 3', tempC: 26.1, heatSupplyPct: 20 },
  ],
  heatBatteryChargePct: 0,
  estateFeedCurrentTempC: 10.0,

  operationalHistory: [
    { fiscalYear: 10, quarter: 3, status: 'sub_surface_stabilisation', revenueDeltaGbp: 1643 },
    { fiscalYear: 10, quarter: 2, status: 'surface_extraction', revenueDeltaGbp: 1814 },
    { fiscalYear: 9, quarter: 4, status: 'sub_surface_stabilisation', revenueDeltaGbp: 0 },
  ],

  selectedAssetId: null,
};

interface TwinStore extends TwinState {
  setMode: (mode: Mode) => void;
  toggleAto: () => void;
  adjustEstateFeed: (deltaC: number) => void;
  advanceQuarter: () => void;
  selectAsset: (assetId: AssetId | null) => void;
  reset: () => void;
}

export const useTwin = create<TwinStore>((set, get) => ({
  ...initialTwinState,

  setMode: (mode) => set(step(get(), { type: 'setMode', mode })),
  toggleAto: () => set(step(get(), { type: 'toggleAto' })),
  adjustEstateFeed: (deltaC) => set(step(get(), { type: 'adjustEstateFeed', deltaC })),
  advanceQuarter: () => set(step(get(), { type: 'advanceQuarter' })),
  selectAsset: (assetId) => set({ selectedAssetId: assetId }),
  reset: () => set(initialTwinState),
}));

export type { Action };
