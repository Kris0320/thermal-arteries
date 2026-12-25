import { expect, it } from 'vitest';
import { settle, sheetHeights } from './sheet';

const phone = sheetHeights(844, 170);

it.each([[640, 170], [780, 170], [844, 180], [932, 190], [1024, 170]])('leaves the model room on a %i px screen', (screen, low) => {
  const h = sheetHeights(screen, low);
  expect(screen - h.half).toBeGreaterThanOrEqual(334);
  expect(h.peek < h.half && h.half < h.full && h.full < screen).toBe(true);
});
it('stops at the nearest height', () => {
  expect(settle(phone.peek + 20, 0, phone)).toBe('peek');
  expect(settle(phone.half - 30, 0, phone)).toBe('half');
  expect(settle(phone.full - 40, 0, phone)).toBe('full');
});
it('follows a flick to the next height', () => {
  expect(settle(phone.peek + 40, 1.2, phone)).toBe('half');
  expect(settle(phone.half - 40, -1.2, phone)).toBe('peek');
});
