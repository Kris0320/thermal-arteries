import { describe, it, expect } from 'vitest';
import { initialTwinState, type TwinState } from '../state/twinStore';
import { step, type Action, RANGES } from './model';

const apply = (s: TwinState, a: Action): TwinState => ({ ...s, ...step(s, a) });
const base = (patch: Partial<TwinState> = {}): TwinState => ({ ...initialTwinState, ...patch });

describe('advanceQuarter updates dependent metrics consistently', () => {
  it('cycles quarter 1→2→3→4→1 and bumps fiscal year on wrap', () => {
    let s = base({ quarter: 4, fiscalYear: 10 });
    s = apply(s, { type: 'advanceQuarter' });
    expect(s.quarter).toBe(1);
    expect(s.fiscalYear).toBe(11);
    s = apply(s, { type: 'advanceQuarter' });
    expect(s.quarter).toBe(2);
    expect(s.fiscalYear).toBe(11);
  });

  it('records a typed, structured history entry (no presentation strings)', () => {
    const s = apply(base({ quarter: 2, atoEnabled: true, mode: 'productive_use' }), { type: 'advanceQuarter' });
    const row = s.operationalHistory[0];
    expect(row).toMatchObject({ fiscalYear: 10, quarter: 3, status: 'surface_extraction' });
    expect(typeof row.revenueDeltaGbp).toBe('number');
    expect('period' in row).toBe(false);
  });

  it('passenger_comfort under ATO routes heat to battery + reserves and earns revenue', () => {
    const before = base({ atoEnabled: true, mode: 'passenger_comfort', heatBatteryChargePct: 0, energyReservesPct: 0 });
    const after = apply(before, { type: 'advanceQuarter' });
    expect(after.heatBatteryChargePct).toBeGreaterThan(before.heatBatteryChargePct);
    expect(after.energyReservesPct).toBeGreaterThan(before.energyReservesPct);
    expect(after.cumulativeRevenueGbp).toBeGreaterThan(before.cumulativeRevenueGbp);
    expect(after.operationalHistory[0].status).toBe('sub_surface_stabilisation');
  });

  it('productive_use under ATO activates farms and earns more revenue', () => {
    const before = base({ atoEnabled: true, mode: 'productive_use' });
    const after = apply(before, { type: 'advanceQuarter' });
    expect(after.farms[0].heatSupplyPct).toBeGreaterThan(before.farms[0].heatSupplyPct);
    expect(after.operationalHistory[0].status).toBe('surface_extraction');
  });
});

describe('ATO-off behaviour is deterministic and paused', () => {
  it('advancing a quarter applies seasonal drift but no redistribution, no revenue', () => {
    const before = base({ atoEnabled: false, quarter: 2, heatBatteryChargePct: 40, cumulativeRevenueGbp: 1000 });
    const after = apply(before, { type: 'advanceQuarter' });
    expect(after.heatBatteryChargePct).toBe(before.heatBatteryChargePct); // no fill
    expect(after.farms.map((f) => f.heatSupplyPct)).toEqual(before.farms.map((f) => f.heatSupplyPct)); // no activation
    expect(after.cumulativeRevenueGbp).toBe(before.cumulativeRevenueGbp); // no routing revenue
    expect(after.operationalHistory[0].status).toBe('manual_hold');
    expect(after.operationalHistory[0].revenueDeltaGbp).toBe(0);
    expect(after.ambientTempC).not.toBe(before.ambientTempC); // seasonal drift still happens
  });

  it('is a pure function — same input yields same output', () => {
    const s = base({ atoEnabled: false, quarter: 3 });
    expect(step(s, { type: 'advanceQuarter' })).toEqual(step(s, { type: 'advanceQuarter' }));
  });
});

describe('estate-feed control is gated by ATO (model-enforced)', () => {
  it('rejects adjustment while ATO is enabled — relevant state values unchanged', () => {
    const before = base({ atoEnabled: true, estateFeedTargetTempC: 10, estateFeedCurrentTempC: 10 });
    expect(step(before, { type: 'adjustEstateFeed', deltaC: -4 })).toEqual({}); // empty patch
    const after = apply(before, { type: 'adjustEstateFeed', deltaC: -4 });
    expect(after.estateFeedTargetTempC).toBe(10); // target unchanged
    expect(after.estateFeedCurrentTempC).toBe(10); // current unchanged
  });

  it('allows adjustment while ATO is disabled, clamped to range', () => {
    const after = apply(base({ atoEnabled: false, estateFeedTargetTempC: 10 }), {
      type: 'adjustEstateFeed',
      deltaC: -4,
    });
    expect(after.estateFeedTargetTempC).toBe(6);

    let s = base({ atoEnabled: false, estateFeedTargetTempC: 10 });
    for (let i = 0; i < 20; i++) s = apply(s, { type: 'adjustEstateFeed', deltaC: -5 });
    expect(s.estateFeedTargetTempC).toBeGreaterThanOrEqual(4); // floor holds
  });
});

describe('controls stay within defined ranges', () => {
  it('percentages and temperatures never leave range over many ticks', () => {
    let s = base({ atoEnabled: true, mode: 'passenger_comfort' });
    for (let i = 0; i < 40; i++) {
      s = apply(s, { type: 'advanceQuarter' });
      if (i % 2 === 0) s = apply(s, { type: 'setMode', mode: 'productive_use' });
      else s = apply(s, { type: 'setMode', mode: 'passenger_comfort' });
      if (i % 4 === 0) s = apply(s, { type: 'toggleAto' }); // exercise the ATO-gated estate path
      s = apply(s, { type: 'adjustEstateFeed', deltaC: i % 3 === 0 ? -5 : +4 });

      const inRange = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;
      expect(inRange(s.passengerComfortPct, RANGES.passengerComfortPct)).toBe(true);
      expect(inRange(s.energyReservesPct, RANGES.energyReservesPct)).toBe(true);
      expect(inRange(s.heatBatteryChargePct, RANGES.heatBatteryChargePct)).toBe(true);
      expect(inRange(s.estateFeedTargetTempC, RANGES.estateFeedTempC)).toBe(true);
      s.farms.forEach((f) => expect(inRange(f.heatSupplyPct, RANGES.heatSupplyPct)).toBe(true));
    }
  });
});
