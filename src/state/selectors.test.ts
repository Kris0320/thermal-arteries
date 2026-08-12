import { describe, it, expect } from 'vitest';
import {
  initialTwinState,
  type TwinState,
  type Quarter,
  type OperatingDirective,
  type HeatDestination,
  type OperationalStatus,
} from './twinStore';
import {
  seasonForQuarter,
  selectSeason,
  selectHeatDestination,
  destinationForDirective,
  selectOperationalStatus,
  selectDirectiveActive,
  selectGridIntelligence,
  DIRECTIVE_LABELS,
} from './selectors';

const at = (patch: Partial<TwinState>): TwinState => ({ ...initialTwinState, ...patch });

const ALL_DIRECTIVES: OperatingDirective[] = [
  'passenger_priority',
  'farm_supply',
  'housing_supply',
  'revenue_priority',
];

describe('time: quarter and season cannot disagree', () => {
  it('season is derived deterministically from quarter (source mapping)', () => {
    const map: Record<Quarter, string> = { 1: 'winter', 2: 'spring', 3: 'summer', 4: 'autumn' };
    ([1, 2, 3, 4] as Quarter[]).forEach((q) => {
      expect(seasonForQuarter(q)).toBe(map[q]);
      expect(selectSeason(at({ quarter: q }))).toBe(map[q]);
    });
  });

  it('season is NOT stored on state (single source of truth)', () => {
    expect('season' in initialTwinState).toBe(false);
  });

  it('intra-quarter progress is NOT stored (deferred SimulationClock concern)', () => {
    expect('quarterProgressPct' in initialTwinState).toBe(false);
  });
});

describe('v2: all four directive → heat-destination mappings', () => {
  const expected: Record<OperatingDirective, HeatDestination> = {
    passenger_priority: 'battery',
    farm_supply: 'farms',
    housing_supply: 'estate',
    revenue_priority: 'farms', // inferred
  };

  ALL_DIRECTIVES.forEach((d) => {
    it(`${d} → ${expected[d]} under ATO`, () => {
      expect(selectHeatDestination(at({ atoEnabled: true, directive: d }))).toBe(expected[d]);
      expect(destinationForDirective(d)).toBe(expected[d]);
    });
  });

  it('every directive has a label and a destination', () => {
    ALL_DIRECTIVES.forEach((d) => {
      expect(DIRECTIVE_LABELS[d]).toBeTruthy();
      expect(destinationForDirective(d)).toBeTruthy();
    });
  });

  it('ATO off → paused for every directive (prototype extension)', () => {
    ALL_DIRECTIVES.forEach((d) => {
      expect(selectHeatDestination(at({ atoEnabled: false, directive: d }))).toBe('paused');
    });
  });
});

describe('v2: all four directive → operational-status mappings', () => {
  const expected: Record<OperatingDirective, OperationalStatus> = {
    passenger_priority: 'subsurface_stabilisation',
    farm_supply: 'surface_extraction',
    housing_supply: 'surface_extraction',
    revenue_priority: 'surface_extraction',
  };

  ALL_DIRECTIVES.forEach((d) => {
    it(`${d} → ${expected[d]}`, () => {
      expect(selectOperationalStatus(at({ atoEnabled: true, directive: d }))).toBe(expected[d]);
    });
  });

  it('ATO off → manual_hold (prototype extension)', () => {
    expect(selectOperationalStatus(at({ atoEnabled: false }))).toBe('manual_hold');
  });
});

describe('directive execution vs selection', () => {
  it('a selected directive executes only while ATO is on', () => {
    ALL_DIRECTIVES.forEach((d) => {
      expect(selectDirectiveActive(at({ atoEnabled: true, directive: d }))).toBe(true);
      expect(selectDirectiveActive(at({ atoEnabled: false, directive: d }))).toBe(false);
    });
  });
});

describe('grid-intelligence note carries no unsupported claims', () => {
  it('never emits alignment %, risk or governance language', () => {
    ALL_DIRECTIVES.forEach((d) => {
      [true, false].forEach((ato) => {
        const note = selectGridIntelligence(at({ atoEnabled: ato, directive: d }));
        expect(note).not.toMatch(/%|alignment|risk|civic/i);
      });
    });
  });

  it('states the derived routing fact for each destination', () => {
    expect(selectGridIntelligence(at({ directive: 'passenger_priority' }))).toMatch(/batter/i);
    expect(selectGridIntelligence(at({ directive: 'farm_supply' }))).toMatch(/farm/i);
    expect(selectGridIntelligence(at({ directive: 'housing_supply' }))).toMatch(/estate/i);
    expect(selectGridIntelligence(at({ atoEnabled: false }))).toMatch(/paused/i);
  });
});
