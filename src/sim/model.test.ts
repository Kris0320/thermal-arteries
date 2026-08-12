import { describe, it, expect } from 'vitest';
import { initialTwinState, type TwinState, type OperatingDirective } from '../state/twinStore';
import { step, type Action, RANGES } from './model';

const apply = (s: TwinState, a: Action): TwinState => ({ ...s, ...step(s, a) });
const base = (patch: Partial<TwinState> = {}): TwinState => ({ ...initialTwinState, ...patch });

const ALL_DIRECTIVES: OperatingDirective[] = [
  'passenger_priority',
  'farm_supply',
  'housing_supply',
  'revenue_priority',
];

describe('reference snapshot (v2 corrections)', () => {
  it('estate target is 25 and current feed 10.0 (source 3D label)', () => {
    expect(initialTwinState.estateFeedTargetTempC).toBe(25);
    expect(initialTwinState.estateFeedCurrentTempC).toBe(10.0);
  });

  it('default directive is passenger_priority', () => {
    expect(initialTwinState.directive).toBe('passenger_priority');
  });
});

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
    const s = apply(base({ quarter: 2, atoEnabled: true, directive: 'farm_supply' }), {
      type: 'advanceQuarter',
    });
    const row = s.operationalHistory[0];
    expect(row).toMatchObject({ fiscalYear: 10, quarter: 3, status: 'surface_extraction' });
    expect(typeof row.revenueDeltaGbp).toBe('number');
    expect('period' in row).toBe(false);
  });

  it('history status matches the directive→status rule for all four', () => {
    const expected = {
      passenger_priority: 'subsurface_stabilisation',
      farm_supply: 'surface_extraction',
      housing_supply: 'surface_extraction',
      revenue_priority: 'surface_extraction',
    } as const;
    ALL_DIRECTIVES.forEach((d) => {
      const s = apply(base({ atoEnabled: true, directive: d }), { type: 'advanceQuarter' });
      expect(s.operationalHistory[0].status).toBe(expected[d]);
    });
  });
});

describe('v2: each directive produces its own effect', () => {
  it('passenger_priority fills battery + reserves', () => {
    const before = base({ directive: 'passenger_priority', heatBatteryChargePct: 0, energyReservesPct: 0 });
    const after = apply(before, { type: 'advanceQuarter' });
    expect(after.heatBatteryChargePct).toBeGreaterThan(before.heatBatteryChargePct);
    expect(after.energyReservesPct).toBeGreaterThan(before.energyReservesPct);
  });

  it('farm_supply and revenue_priority activate farms', () => {
    (['farm_supply', 'revenue_priority'] as const).forEach((d) => {
      const before = base({ directive: d });
      const after = apply(before, { type: 'advanceQuarter' });
      expect(after.farms[0].heatSupplyPct).toBeGreaterThan(before.farms[0].heatSupplyPct);
    });
  });

  it('housing_supply ramps the estate feed toward target, others do not', () => {
    const before = base({ directive: 'housing_supply', estateFeedTargetTempC: 25, estateFeedCurrentTempC: 10 });
    const after = apply(before, { type: 'advanceQuarter' });
    expect(after.estateFeedCurrentTempC).toBeGreaterThan(10);
    expect(after.estateFeedCurrentTempC).toBeLessThanOrEqual(25);

    const other = apply(base({ directive: 'farm_supply', estateFeedCurrentTempC: 10 }), {
      type: 'advanceQuarter',
    });
    expect(other.estateFeedCurrentTempC).toBe(10);
  });

  it('revenue_priority earns more per quarter than passenger_priority', () => {
    const rev = apply(base({ directive: 'revenue_priority' }), { type: 'advanceQuarter' });
    const pax = apply(base({ directive: 'passenger_priority' }), { type: 'advanceQuarter' });
    expect(rev.operationalHistory[0].revenueDeltaGbp).toBeGreaterThan(
      pax.operationalHistory[0].revenueDeltaGbp,
    );
  });
});

describe('v2: estate target is adjustable while ATO is ENABLED (source-corrected)', () => {
  it('allows adjustment with ATO on — target changes', () => {
    const before = base({ atoEnabled: true, estateFeedTargetTempC: 25 });
    const after = apply(before, { type: 'adjustEstateFeed', deltaC: +5 });
    expect(after.estateFeedTargetTempC).toBe(30);
    expect(step(before, { type: 'adjustEstateFeed', deltaC: +5 })).not.toEqual({});
  });

  it('allows adjustment with ATO off too (no gate in either direction)', () => {
    const after = apply(base({ atoEnabled: false, estateFeedTargetTempC: 25 }), {
      type: 'adjustEstateFeed',
      deltaC: -5,
    });
    expect(after.estateFeedTargetTempC).toBe(20);
  });

  it('reproduces the observed source sequence 25 → 30 → 20', () => {
    let s = base({ atoEnabled: true, estateFeedTargetTempC: 25 });
    s = apply(s, { type: 'adjustEstateFeed', deltaC: +5 });
    expect(s.estateFeedTargetTempC).toBe(30);
    s = apply(s, { type: 'adjustEstateFeed', deltaC: -10 });
    expect(s.estateFeedTargetTempC).toBe(20);
  });

  it('clamps the target to the defined range', () => {
    let s = base({ atoEnabled: true, estateFeedTargetTempC: 25 });
    for (let i = 0; i < 20; i++) s = apply(s, { type: 'adjustEstateFeed', deltaC: -5 });
    expect(s.estateFeedTargetTempC).toBe(RANGES.estateFeedTempC[0]);
    for (let i = 0; i < 40; i++) s = apply(s, { type: 'adjustEstateFeed', deltaC: +5 });
    expect(s.estateFeedTargetTempC).toBe(RANGES.estateFeedTempC[1]);
  });
});

describe('ATO-off behaviour (PROTOTYPE EXTENSION — not source-supported)', () => {
  it('pauses redistribution and revenue but keeps seasonal drift', () => {
    const before = base({ atoEnabled: false, quarter: 2, heatBatteryChargePct: 40, cumulativeRevenueGbp: 1000 });
    const after = apply(before, { type: 'advanceQuarter' });
    expect(after.heatBatteryChargePct).toBe(before.heatBatteryChargePct);
    expect(after.farms.map((f) => f.heatSupplyPct)).toEqual(before.farms.map((f) => f.heatSupplyPct));
    expect(after.cumulativeRevenueGbp).toBe(before.cumulativeRevenueGbp);
    expect(after.operationalHistory[0].status).toBe('manual_hold');
    expect(after.operationalHistory[0].revenueDeltaGbp).toBe(0);
    expect(after.ambientTempC).not.toBe(before.ambientTempC);
  });

  it('does NOT feed the estate while paused, even under housing_supply', () => {
    const before = base({ atoEnabled: false, directive: 'housing_supply', estateFeedCurrentTempC: 10 });
    expect(apply(before, { type: 'advanceQuarter' }).estateFeedCurrentTempC).toBe(10);
  });

  it('is a pure function — same input yields same output', () => {
    const s = base({ atoEnabled: false, quarter: 3 });
    expect(step(s, { type: 'advanceQuarter' })).toEqual(step(s, { type: 'advanceQuarter' }));
  });
});

describe('controls stay within defined ranges', () => {
  it('percentages and temperatures never leave range over many ticks', () => {
    let s = base();
    for (let i = 0; i < 60; i++) {
      s = apply(s, { type: 'advanceQuarter' });
      s = apply(s, { type: 'setDirective', directive: ALL_DIRECTIVES[i % 4] });
      if (i % 5 === 0) s = apply(s, { type: 'toggleAto' });
      s = apply(s, { type: 'adjustEstateFeed', deltaC: i % 3 === 0 ? -5 : +4 });

      const inRange = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;
      expect(inRange(s.passengerComfortPct, RANGES.passengerComfortPct)).toBe(true);
      expect(inRange(s.energyReservesPct, RANGES.energyReservesPct)).toBe(true);
      expect(inRange(s.heatBatteryChargePct, RANGES.heatBatteryChargePct)).toBe(true);
      expect(inRange(s.estateFeedTargetTempC, RANGES.estateFeedTempC)).toBe(true);
      expect(inRange(s.estateFeedCurrentTempC, RANGES.estateFeedTempC)).toBe(true);
      s.farms.forEach((f) => expect(inRange(f.heatSupplyPct, RANGES.heatSupplyPct)).toBe(true));
    }
  });
});
