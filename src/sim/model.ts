// ─────────────────────────────────────────────────────────────────────────
// Speculative simulation. One pure function: step(state, action) → partial.
// Deterministic. Coefficients in ONE config object. Not real thermodynamics —
// it must feel causal and stay internally consistent. Grounded loosely in the
// GC script (2050, 40°C summers, tunnels historically 14°C).
//
// ATO semantics (explicit, non-ambiguous):
//   • atoEnabled = autopilot orchestrates automatic heat redistribution.
//   • mode routes heat ONLY while atoEnabled (see selectHeatFlow):
//       passenger_comfort → battery,  productive_use → farms.
//   • atoEnabled === false → heat flow PAUSED: advancing a quarter applies
//     only seasonal drift (ambient/comfort); NO battery fill, NO farm
//     activation, NO routing revenue; status = 'manual_hold'.
//   • Manual estate-feed control is ALWAYS available, independent of ATO.
// ─────────────────────────────────────────────────────────────────────────
import type { TwinState, Quarter, Mode } from '../state/twinStore';

export type Action =
  | { type: 'setMode'; mode: Mode }
  | { type: 'toggleAto' }
  | { type: 'adjustEstateFeed'; deltaC: number }
  | { type: 'advanceQuarter' };

export const RANGES = {
  ambientTempC: [0, 45] as const,
  passengerComfortPct: [0, 100] as const,
  energyReservesPct: [0, 100] as const,
  heatBatteryChargePct: [0, 100] as const,
  heatSupplyPct: [0, 100] as const,
  estateFeedTempC: [4, 30] as const,
} as const;

const CFG = {
  // Seasonal heat load applied to ambient (°C), keyed by quarter (season).
  seasonHeatLoad: { 1: -3, 2: +1, 3: +6, 4: +2 } as Record<Quarter, number>,
  passenger: { ambientCool: 1.4, comfortGain: 4, batteryFill: 6, reservesGain: 5, revenuePerQ: 400 },
  revenue: { ambientCool: 0.5, comfortGain: 1.5, farmActivate: 10, revenuePerQ: 1800 },
  estateFeedRate: 0.5,
  comfortFromEstate: 0.6,
};

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export function step(state: TwinState, action: Action): Partial<TwinState> {
  switch (action.type) {
    case 'setMode':
      return { mode: action.mode };

    case 'toggleAto':
      return { atoEnabled: !state.atoEnabled };

    case 'adjustEstateFeed': {
      // Manual lever available ONLY while ATO is disabled. Enforced here in
      // the model layer (not just the disabled UI): reject when ATO is on.
      if (state.atoEnabled) return {};
      const target = clamp(state.estateFeedTargetTempC + action.deltaC, RANGES.estateFeedTempC);
      const current = round1(
        state.estateFeedCurrentTempC + (target - state.estateFeedCurrentTempC) * CFG.estateFeedRate,
      );
      const spend = (state.estateFeedCurrentTempC - current) * CFG.comfortFromEstate;
      return {
        estateFeedTargetTempC: target,
        estateFeedCurrentTempC: current,
        energyReservesPct: clamp(state.energyReservesPct - spend, RANGES.energyReservesPct),
      };
    }

    case 'advanceQuarter': {
      const quarter = ((state.quarter % 4) + 1) as Quarter;
      const fiscalYear = quarter === 1 ? state.fiscalYear + 1 : state.fiscalYear;
      const load = CFG.seasonHeatLoad[quarter];

      // Seasonal drift applies in every case (physics happens regardless).
      const auto = state.atoEnabled;
      const isComfort = state.mode === 'passenger_comfort';
      const modeCfg = isComfort ? CFG.passenger : CFG.revenue;

      const ambientCool = auto ? modeCfg.ambientCool : 0;
      const comfortGain = auto ? modeCfg.comfortGain : 0;
      const ambientTempC = round1(state.ambientTempC + load - ambientCool);
      const passengerComfortPct = clamp(
        state.passengerComfortPct - load * 2 + comfortGain,
        RANGES.passengerComfortPct,
      );

      // Automatic redistribution only when ATO on.
      const heatBatteryChargePct =
        auto && isComfort
          ? clamp(state.heatBatteryChargePct + CFG.passenger.batteryFill, RANGES.heatBatteryChargePct)
          : state.heatBatteryChargePct;
      const energyReservesPct =
        auto && isComfort
          ? clamp(state.energyReservesPct + CFG.passenger.reservesGain, RANGES.energyReservesPct)
          : state.energyReservesPct;
      const farms =
        auto && !isComfort
          ? state.farms.map((f) => ({
              ...f,
              heatSupplyPct: clamp(f.heatSupplyPct + CFG.revenue.farmActivate, RANGES.heatSupplyPct),
              tempC: round1(f.tempC + 0.4),
            }))
          : state.farms.map((f) => ({ ...f, tempC: round1(f.tempC + (auto ? -0.3 : 0)) }));

      const revenueDeltaGbp = !auto ? 0 : isComfort ? CFG.passenger.revenuePerQ : CFG.revenue.revenuePerQ;
      const cumulativeRevenueGbp = state.cumulativeRevenueGbp + revenueDeltaGbp;

      const status = !auto
        ? ('manual_hold' as const)
        : isComfort
          ? ('sub_surface_stabilisation' as const)
          : ('surface_extraction' as const);

      return {
        quarter,
        fiscalYear,
        ambientTempC,
        passengerComfortPct,
        energyReservesPct,
        gridStatus: energyReservesPct < 10 ? 'load_shedding' : 'nominal',
        heatBatteryChargePct,
        farms,
        cumulativeRevenueGbp,
        operationalHistory: [{ fiscalYear, quarter, status, revenueDeltaGbp }, ...state.operationalHistory].slice(0, 6),
      };
    }

    default:
      return {};
  }
}
