import { beforeEach, expect, it } from 'vitest';
import { useTwin } from '../state/twinStore';
import { changesIn, chartYears, tempIn } from './quarterLog';

const latest = () => changesIn(useTwin.getState().operationalHistory[0]).map((c) => `${c.what} ${c.by}`);
beforeEach(() => useTwin.getState().reset());

it('has nothing to say about quarters from before the visit', () => expect(latest()).toEqual([]));
it('records what moved, and where the heat went', () => {
  const s = useTwin.getState();
  s.advanceQuarter();
  expect(latest()).toEqual(['tunnels −4.5°C', 'battery +6%']);
  s.setDirective('farm_supply');
  s.advanceQuarter();
  expect(latest()).toEqual(['tunnels +1.3°C', 'farms +10%']);
});
it('forgets on reset, and keeps up past the six quarters on show', () => {
  const s = useTwin.getState();
  for (let i = 0; i < 9; i++) s.advanceQuarter();
  expect(latest().length).toBeGreaterThan(0);
  s.reset();
  s.advanceQuarter();
  expect(latest()).toEqual(['tunnels −4.5°C', 'battery +6%']);
});
it('keeps the temperature of each quarter seen, and invents none', () => {
  const s = useTwin.getState();
  expect(tempIn(10, 3)).toBeUndefined();
  expect(tempIn(10, 4)).toBe(28.5);
  s.advanceQuarter();
  expect(tempIn(11, 1)).toBe(24);
  s.reset();
  expect(tempIn(11, 1)).toBeUndefined();
  expect(tempIn(10, 4)).toBe(28.5);
});
it('shows this year and the next at first, then last year and this one', () => {
  expect(chartYears(10, 10)).toEqual([10, 11]);
  expect(chartYears(11, 10)).toEqual([10, 11]);
  expect(chartYears(12, 10)).toEqual([11, 12]);
});
