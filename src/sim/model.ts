// ─────────────────────────────────────────────────────────────────────────
// Speculative simulation. One pure function: step(state, action) → partial.
// Deterministic. Coefficients in ONE config object. Not real thermodynamics —
// it must feel causal and stay internally consistent.
//
// ATO semantics (v2 — explicitly a PROTOTYPE EXTENSION, not source fact):
//   The source demo shows ATO ENABLED for its entire duration and never
//   demonstrates disabled behaviour. We keep an ATO-off state as a labelled
//   prototype extension:
//     • atoEnabled = autopilot orchestrates automatic heat redistribution.
//     • directive routes heat ONLY while atoEnabled (selectHeatDestination);
//       it persists as a remembered objective when ATO is off.
//     • atoEnabled === false → redistribution PAUSED: advancing a quarter
//       applies only environmental/seasonal drift; no battery fill, no farm
//       activation, no estate feed, no routing revenue; status manual_hold.
//     • NO manual destination routing is offered.
//     • ATO does NOT gate the estate target (v2 correction — the source
//       operator adjusts the estate target with ATO enabled).
// ─────────────────────────────────────────────────────────────────────────
import type { TwinState, Quarter, OperatingDirective } from '../state/twinStore';

export type Action =
  | { type: 'setDirective'; directive: OperatingDirective }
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

/** All coefficients below are `simulated` provenance — tune freely. */
const CFG = {
  // Where the tunnels settle in each season with no heat moved (°C). The
  // temperature goes part of the way there every quarter, so it follows the
  // seasons and never runs away, however many years are played.
  seasonTempC: { 1: 24.5, 2: 28, 3: 33, 4: 31 } as Record<Quarter, number>,
  tempPull: 0.5,

  // Comfort follows the tunnel temperature: 77% at 28.5 °C, as in the source.
  comfort: { atC: 28.5, pct: 77, perDegree: 4 },

  // A farm settles warm while it is fed, and cooler while it is not.
  farm: { fedC: 29, unfedC: 22, pull: 0.15 },

  // Per-directive quarterly effects. `ambientCool` is how far below the season's
  // own level the goal holds the tunnels. Only storing heat builds up reserves.
  directive: {
    passenger_priority: {
      ambientCool: 5,
      batteryFill: 6,
      reservesGain: 5,
      farmActivate: 0,
      estateRamp: 0,
      revenuePerQ: 400,
    },
    farm_supply: {
      ambientCool: 1.5,
      batteryFill: 0,
      reservesGain: -4,
      farmActivate: 10,
      estateRamp: 0,
      revenuePerQ: 1800,
    },
    housing_supply: {
      // Civic beneficiary: heat goes to the estate, modest commercial return.
      ambientCool: 2,
      batteryFill: 0,
      reservesGain: -4,
      farmActivate: 0,
      estateRamp: 0.6, // fraction of the gap closed toward target per quarter
      revenuePerQ: 900,
    },
    revenue_priority: {
      // Sells what the farms already grow: earns most, adds little growth.
      // Otherwise it would beat farm_supply at everything.
      ambientCool: 1,
      batteryFill: 0,
      reservesGain: -4,
      farmActivate: 3,
      estateRamp: 0,
      revenuePerQ: 2200,
    },
  } satisfies Record<OperatingDirective, Record<string, number>>,

  estateFeedRate: 0.5, // gap closed per manual adjustment
  reservesPerDegree: 0.3, // what warming the estate by hand costs
  sheddingBelowPct: 10,
};

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
const gridStatusFor = (reservesPct: number) =>
  reservesPct < CFG.sheddingBelowPct ? ('load_shedding' as const) : ('nominal' as const);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function step(state: TwinState, action: Action): Partial<TwinState> {
  switch (action.type) {
    case 'setDirective':
      return { directive: action.directive };

    case 'toggleAto':
      return { atoEnabled: !state.atoEnabled };

    case 'adjustEstateFeed': {
      // v2: available REGARDLESS of ATO. The source operator adjusts the
      // estate target while ATO is enabled (audit: target 25→30→20 with ATO
      // ENABLED in all sampled frames). No ATO gate here.
      const target = clamp(state.estateFeedTargetTempC + action.deltaC, RANGES.estateFeedTempC);
      const current = round1(
        state.estateFeedCurrentTempC + (target - state.estateFeedCurrentTempC) * CFG.estateFeedRate,
      );
      // Warming costs energy; letting the homes cool gives none back.
      const spend = Math.max(0, current - state.estateFeedCurrentTempC) * CFG.reservesPerDegree;
      const energyReservesPct = clamp(state.energyReservesPct - spend, RANGES.energyReservesPct);
      return {
        estateFeedTargetTempC: target,
        estateFeedCurrentTempC: current,
        energyReservesPct,
        gridStatus: gridStatusFor(energyReservesPct),
      };
    }

    case 'advanceQuarter': {
      const quarter = ((state.quarter % 4) + 1) as Quarter;
      const fiscalYear = quarter === 1 ? state.fiscalYear + 1 : state.fiscalYear;

      const auto = state.atoEnabled;
      const d = CFG.directive[state.directive];

      // The season applies in every case; directive effects only under ATO.
      const settleC = CFG.seasonTempC[quarter] - (auto ? d.ambientCool : 0);
      const ambientTempC = round1(state.ambientTempC + (settleC - state.ambientTempC) * CFG.tempPull);
      const passengerComfortPct = clamp(
        Math.round(CFG.comfort.pct - (ambientTempC - CFG.comfort.atC) * CFG.comfort.perDegree),
        RANGES.passengerComfortPct,
      );

      const heatBatteryChargePct = auto
        ? clamp(state.heatBatteryChargePct + d.batteryFill, RANGES.heatBatteryChargePct)
        : state.heatBatteryChargePct;

      const energyReservesPct = auto
        ? clamp(state.energyReservesPct + d.reservesGain, RANGES.energyReservesPct)
        : state.energyReservesPct;

      const farms = state.farms.map((f) => ({
        ...f,
        heatSupplyPct: auto
          ? clamp(f.heatSupplyPct + d.farmActivate, RANGES.heatSupplyPct)
          : f.heatSupplyPct,
        tempC: auto
          ? round1(f.tempC + ((d.farmActivate > 0 ? CFG.farm.fedC : CFG.farm.unfedC) - f.tempC) * CFG.farm.pull)
          : f.tempC,
      }));

      // Estate is fed only while the housing directive executes.
      const estateFeedCurrentTempC =
        auto && d.estateRamp > 0
          ? clamp(
              round1(
                state.estateFeedCurrentTempC +
                  (state.estateFeedTargetTempC - state.estateFeedCurrentTempC) * d.estateRamp,
              ),
              RANGES.estateFeedTempC,
            )
          : state.estateFeedCurrentTempC;

      const revenueDeltaGbp = auto ? d.revenuePerQ : 0;
      const cumulativeRevenueGbp = state.cumulativeRevenueGbp + revenueDeltaGbp;

      const status = !auto
        ? ('manual_hold' as const)
        : state.directive === 'passenger_priority'
          ? ('subsurface_stabilisation' as const)
          : ('surface_extraction' as const);

      return {
        quarter,
        fiscalYear,
        ambientTempC,
        passengerComfortPct,
        energyReservesPct,
        gridStatus: gridStatusFor(energyReservesPct),
        heatBatteryChargePct,
        farms,
        estateFeedCurrentTempC,
        cumulativeRevenueGbp,
        operationalHistory: [
          { fiscalYear, quarter, status, revenueDeltaGbp },
          ...state.operationalHistory,
        ].slice(0, 6),
      };
    }

    default:
      return {};
  }
}
