import { expect, it } from 'vitest';
import css from '../ui/tokens.css?raw';
import { SCENE_TOKENS } from '../ui/tokens';
import { rulesAsMarkdown } from './designRules';

const read = (name: string) => css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim().toLowerCase();
const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

it('keeps docs/colour-rules.md in step with the panel', () =>
  expect(rulesAsMarkdown()).toMatchFileSnapshot('../../docs/colour-rules.md'));

it('gives the interface and the scene the same heat colours', () => {
  expect(read('t-cool')).toBe(SCENE_TOKENS.thermalCool.toLowerCase());
  expect(read('t-mid')).toBe(SCENE_TOKENS.thermalMid.toLowerCase());
  expect(read('t-warm')).toBe(SCENE_TOKENS.thermalWarm.toLowerCase());
  expect(read('accent')).toBe(SCENE_TOKENS.accent.toLowerCase());
});

it.each(['ink', 'ink-2', 'ink-3', 't-cool', 't-mid', 't-warm', 'c-good', 'c-alert'])('--%s is readable on a panel', (name) =>
  expect(contrast(read(name)!, read('panel-solid')!)).toBeGreaterThanOrEqual(4.5));
