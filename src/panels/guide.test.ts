import { beforeEach, describe, expect, it } from 'vitest';
import { useTwin, type OperatingDirective } from '../state/twinStore';
import { afterQuarter, changeBetween, readingsOf, useGuide } from './guide';

const GOALS: OperatingDirective[] = ['passenger_priority', 'farm_supply', 'housing_supply', 'revenue_priority'];
const twin = () => useTwin.getState();
beforeEach(() => twin().reset());

describe('what a goal will do', () => {
  it('is exactly what then happens, for every goal, through two years', () => {
    for (const goal of GOALS) {
      twin().reset();
      for (let i = 0; i < 8; i++) {
        const expected = readingsOf(afterQuarter(twin(), goal));
        twin().setDirective(goal);
        twin().advanceQuarter();
        expect(readingsOf(twin())).toEqual(expected);
      }
    }
  });
  it('changes nothing by being looked at', () => {
    const before = twin();
    afterQuarter(before, 'housing_supply');
    expect(twin()).toBe(before);
  });
  it('reads with a sign and a unit', () => {
    const s = twin();
    expect(changeBetween(readingsOf(s), readingsOf(afterQuarter(s, 'housing_supply')))).toEqual({ temperature: '−3.0°', comfort: '+12%', reserves: '−4%', revenue: '+£900' });
    expect(changeBetween(readingsOf(s), readingsOf(s)).revenue).toBe('±£0');
  });
});

describe('the three steps', () => {
  it('goes from picking, to the quarter, to the result, and back to picking', () => {
    expect(useGuide.getState()).toMatchObject({ at: 1, intro: true, was: null });
    useGuide.getState().chose();
    expect(useGuide.getState().at).toBe(2);
    twin().advanceQuarter();
    expect(useGuide.getState()).toMatchObject({ at: 3, intro: false, was: { temperature: 28.5, reserves: 20 } });
    useGuide.getState().chose();
    expect(useGuide.getState().at).toBe(2);
    twin().reset();
    expect(useGuide.getState()).toMatchObject({ at: 1, intro: true, was: null });
  });
  it('lets a quarter pass without picking first', () => {
    twin().advanceQuarter();
    expect(useGuide.getState().at).toBe(3);
  });
});
