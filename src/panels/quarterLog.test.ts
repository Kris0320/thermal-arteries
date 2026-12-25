import { beforeEach, expect, it } from 'vitest';
import { useTwin } from '../state/twinStore';
import { changesIn } from './quarterLog';

const latest = () => changesIn(useTwin.getState().operationalHistory[0]);
beforeEach(() => useTwin.getState().reset());

it('has nothing to say about quarters from before the visit', () => expect(latest()).toEqual([]));
it('records what moved, and where the heat went', () => {
  const s = useTwin.getState();
  s.advanceQuarter();
  expect(latest()).toEqual(['Tunnels −4.4°C', 'Battery +6%']);
  s.setDirective('farm_supply');
  s.advanceQuarter();
  expect(latest()).toEqual(['Tunnels +0.5°C', 'Farm supply +10%']);
});
it('forgets on reset, and keeps up past the six quarters on show', () => {
  const s = useTwin.getState();
  for (let i = 0; i < 9; i++) s.advanceQuarter();
  expect(latest().length).toBeGreaterThan(0);
  s.reset();
  s.advanceQuarter();
  expect(latest()).toEqual(['Tunnels −4.4°C', 'Battery +6%']);
});
