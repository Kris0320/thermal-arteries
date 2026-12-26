// ── The three steps: pick, let a quarter pass, read the result ────────────
// View state only. TwinState is watched, never written. What a goal will do is
// worked out with the simulation's own step, so it always matches what happens.
import { create } from 'zustand';
import { step } from '../sim/model';
import { useTwin, type OperatingDirective, type TwinState } from '../state/twinStore';

export type GuideStep = 1 | 2 | 3;

export interface Readings { temperature: number; comfort: number; reserves: number; revenue: number }
export const readingsOf = (s: TwinState): Readings => ({
  temperature: s.ambientTempC, comfort: s.passengerComfortPct, reserves: s.energyReservesPct, revenue: s.cumulativeRevenueGbp,
});

/** The network one quarter from now, if this goal is followed. */
export const afterQuarter = (s: TwinState, directive: OperatingDirective): TwinState => ({
  ...s, ...step({ ...s, directive }, { type: 'advanceQuarter' }),
});

const signed = (by: number, digits: number, before = '', after = '') => {
  const v = Math.abs(by).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${Number(Math.abs(by).toFixed(digits)) === 0 ? '±' : by > 0 ? '+' : '−'}${before}${v}${after}`;
};
/** Ready to show: sign, number and unit read the same in any language. */
export const changeBetween = (was: Readings, now: Readings) => ({
  temperature: signed(now.temperature - was.temperature, 1, '', '°'),
  comfort: signed(now.comfort - was.comfort, 0, '', '%'),
  reserves: signed(now.reserves - was.reserves, 0, '', '%'),
  revenue: signed(now.revenue - was.revenue, 0, '£'),
});

/** What this goal is for, and how far the next quarter takes it. Cooling the trains is already the tunnel reading. */
export const ownEffect = (now: TwinState, then: TwinState, goal: OperatingDirective): { what: 'farms' | 'homes' | 'revenue'; by: string; done: boolean } | null => {
  if (goal === 'passenger_priority') return null;
  if (goal === 'revenue_priority') return { what: 'revenue', by: changeBetween(readingsOf(now), readingsOf(then)).revenue, done: false };
  if (goal === 'farm_supply') return { what: 'farms', by: signed(then.farms[0].heatSupplyPct - now.farms[0].heatSupplyPct, 0, '', '%'), done: now.farms[0].heatSupplyPct >= 100 };
  return { what: 'homes', by: signed(then.estateFeedCurrentTempC - now.estateFeedCurrentTempC, 1, '', '°'), done: Math.abs(now.estateFeedTargetTempC - now.estateFeedCurrentTempC) < 0.05 };
};

interface Guide {
  /** Where the visitor is: the part to look at next is lit. */
  at: GuideStep;
  /** The opening line. Gone after the first quarter, or when closed. */
  intro: boolean;
  /** Readings before the last quarter. */
  was: Readings | null;
  /** Goal under the pointer. */
  over: OperatingDirective | null;
  chose: () => void;
  closeIntro: () => void;
  setOver: (d: OperatingDirective | null) => void;
}

export const useGuide = create<Guide>((set) => ({
  at: 1, intro: true, was: null, over: null,
  chose: () => set({ at: 2 }),
  closeIntro: () => set({ intro: false }),
  setOver: (over) => set({ over }),
}));

useTwin.subscribe((now, was) => {
  if (now.operationalHistory === was.operationalHistory) return;
  // Starting again puts the first records back; a quarter adds one to them.
  if (now.operationalHistory[1] === was.operationalHistory[0]) useGuide.setState({ at: 3, intro: false, was: readingsOf(was) });
  else useGuide.setState({ at: 1, intro: true, was: null });
});
