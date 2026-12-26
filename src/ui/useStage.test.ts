import { expect, it } from 'vitest';
import { stageFor } from './useStage';

it('keeps the size of a 1080p screen on larger ones, by the shorter fit', () => {
  expect(stageFor(1920, 1080, false).k).toBe(1);
  expect(stageFor(2560, 1440, false).k).toBe(1.25);
  expect(stageFor(3840, 2160, false).k).toBe(2);
  expect(stageFor(2560, 1080, false).k).toBe(1); // wide, but no taller
});
it('gives the time zone only to windows with room for it, and never to a tablet', () => {
  expect(stageFor(1440, 789, false).zone).toBe(true);
  expect(stageFor(3840, 2160, false).zone).toBe(true);
  expect(stageFor(1280, 800, false).zone).toBe(false);
  expect(stageFor(1440, 720, false).zone).toBe(false);
  expect(stageFor(1600, 1000, true).zone).toBe(false);
});
