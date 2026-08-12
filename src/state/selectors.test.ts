import { describe, it, expect } from 'vitest';
import { initialTwinState, type TwinState, type Quarter } from './twinStore';
import {
  seasonForQuarter,
  selectSeason,
  selectHeatFlow,
  selectOperationalStatus,
  selectEstateFeedEditable,
  selectStrategyActive,
  selectGridIntelligence,
} from './selectors';

const at = (patch: Partial<TwinState>): TwinState => ({ ...initialTwinState, ...patch });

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
});

describe('heat-flow routing is derived', () => {
  it('passenger_comfort under ATO → battery', () => {
    expect(selectHeatFlow(at({ atoEnabled: true, mode: 'passenger_comfort' }))).toBe('battery');
  });
  it('productive_use under ATO → farms', () => {
    expect(selectHeatFlow(at({ atoEnabled: true, mode: 'productive_use' }))).toBe('farms');
  });
  it('ATO off → paused, regardless of mode', () => {
    expect(selectHeatFlow(at({ atoEnabled: false, mode: 'passenger_comfort' }))).toBe('paused');
    expect(selectHeatFlow(at({ atoEnabled: false, mode: 'productive_use' }))).toBe('paused');
  });
});

describe('operational status is derived from mode + ATO', () => {
  it('maps the three cases', () => {
    expect(selectOperationalStatus(at({ atoEnabled: true, mode: 'passenger_comfort' }))).toBe('sub_surface_stabilisation');
    expect(selectOperationalStatus(at({ atoEnabled: true, mode: 'productive_use' }))).toBe('surface_extraction');
    expect(selectOperationalStatus(at({ atoEnabled: false }))).toBe('manual_hold');
  });
});

describe('estate-feed editability + strategy execution are derived from ATO', () => {
  it('estate feed editable only while ATO is disabled', () => {
    expect(selectEstateFeedEditable(at({ atoEnabled: false }))).toBe(true);
    expect(selectEstateFeedEditable(at({ atoEnabled: true }))).toBe(false);
  });
  it('a selected strategy executes only while ATO is on', () => {
    expect(selectStrategyActive(at({ atoEnabled: true, mode: 'passenger_comfort' }))).toBe(true);
    expect(selectStrategyActive(at({ atoEnabled: false, mode: 'passenger_comfort' }))).toBe(false);
  });
});

describe('grid-intelligence note carries no unsupported claims', () => {
  it('states only the derived routing fact (no alignment %, no risk/governance)', () => {
    const note = selectGridIntelligence(at({ atoEnabled: true, mode: 'passenger_comfort' }));
    expect(note.toLowerCase()).toContain('batteries');
    expect(note).not.toMatch(/%|alignment|risk|civic/i);
    expect(selectGridIntelligence(at({ atoEnabled: false }))).toMatch(/paused/i);
  });
});
