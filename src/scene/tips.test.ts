import { describe, expect, it } from 'vitest';
import { pickPart, type Hit, type HitPart } from './tips';

const ends = { x0: -5, x1: 7 };
const hit = (part: HitPart | undefined, more: Partial<Hit> = {}): Hit => ({ part, x: 0, top: false, depthM: 12, ...more });

describe('what the pointer is on', () => {
  it('sees a train through the glass of its own tunnel only', () => {
    expect(pickPart([hit('tunnel-near'), hit('train-near')], false, ends)).toEqual({ id: 'train' });
    expect(pickPart([hit('tunnel-near'), hit('tunnel-far'), hit('train-far')], false, ends)).toEqual({ id: 'tunnel-near' });
  });
  it('ignores the part of a train beyond the cut faces', () => {
    expect(pickPart([hit('train-near', { x: 9 })], false, ends)).toBeNull();
  });
  it('does not see through the street', () => {
    expect(pickPart([hit('slab', { top: true }), hit('tunnel-far')], false, ends)).toBeNull();
    expect(pickPart([hit('slab', { depthM: 2 })], false, ends)).toEqual({ id: 'ground', depthM: 2 });
  });
  it('knows which parts exist only when the layers are open or closed', () => {
    expect(pickPart([hit('loop')], false, ends)).toBeNull();
    expect(pickPart([hit('loop')], true, ends)).toEqual({ id: 'loop' });
    expect(pickPart([hit('deck'), hit('loop')], true, ends)).toBeNull();
    expect(pickPart([hit('wall')], true, ends)).toBeNull();
    expect(pickPart([hit('wall')], false, ends)).toEqual({ id: 'ground', depthM: 12 });
  });
});
