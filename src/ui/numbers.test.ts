import { expect, it } from 'vitest';
import { isReading } from './numbers';

it.each(['26.1°C', '£1,643', '+£900', '−3.6°C', '20%', '10.0°C → 25°C'])('%s is a reading', (t) => expect(isReading(t)).toBe(true));
it.each(['Heat battery', '储热罐', 'Farm 1', 'C', ''])('"%s" is not', (t) => expect(isReading(t)).toBe(false));
