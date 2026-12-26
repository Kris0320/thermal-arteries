// ── What each quarter changed ─────────────────────────────────────────────
// The contract records status and revenue only. This keeps the readings that
// moved between one quarter and the next, by watching the store: nothing is
// written back. Quarters from before the visit have no such record.
import { useTwin, type TwinState } from '../state/twinStore';

export type ChangeId = 'tunnels' | 'battery' | 'farms' | 'homes';
/** `by` is ready to show: sign, number and unit read the same in any language. */
export interface Change { what: ChangeId; by: string }

const changes = new Map<string, Change[]>();
const keyOf = (e: { fiscalYear: number; quarter: number }) => `${e.fiscalYear}-${e.quarter}`;

/** Tunnel temperature of every quarter seen so far. None is made up for earlier ones. */
const temps = new Map<string, number>();
const noteTemp = (s: TwinState) => temps.set(keyOf(s), s.ambientTempC);
noteTemp(useTwin.getState());
export const tempIn = (fiscalYear: number, quarter: number) => temps.get(keyOf({ fiscalYear, quarter }));

/** The two years on the chart: last year and this one, or, in the first year, this one and the next. */
export const chartYears = (year: number, first: number): [number, number] => {
  const from = Math.max(first, year - 1);
  return [from, from + 1];
};

export function describeChange(now: TwinState, was: TwinState): Change[] {
  const out: Change[] = [];
  const add = (what: ChangeId, by: number, unit: string, digits: number) => {
    const v = Math.abs(by).toFixed(digits);
    if (Number(v) > 0) out.push({ what, by: `${by > 0 ? '+' : '−'}${v}${unit}` });
  };
  add('tunnels', now.ambientTempC - was.ambientTempC, '°C', 1);
  add('battery', now.heatBatteryChargePct - was.heatBatteryChargePct, '%', 0);
  add('farms', now.farms[0].heatSupplyPct - was.farms[0].heatSupplyPct, '%', 0);
  add('homes', now.estateFeedCurrentTempC - was.estateFeedCurrentTempC, '°C', 1);
  return out;
}

// Subscribed on load, so it runs before any component redraws.
useTwin.subscribe((now, was) => {
  if (now.operationalHistory === was.operationalHistory) return;
  const [latest] = now.operationalHistory;
  if (now.quarter !== was.quarter && latest?.fiscalYear === now.fiscalYear && latest.quarter === now.quarter && was.operationalHistory.length <= now.operationalHistory.length
    && now.operationalHistory[1] === was.operationalHistory[0]) changes.set(keyOf(latest), describeChange(now, was));
  else { changes.clear(); temps.clear(); } // reset
  noteTemp(now);
});

export const changesIn = (e: { fiscalYear: number; quarter: number }) => changes.get(keyOf(e)) ?? [];
