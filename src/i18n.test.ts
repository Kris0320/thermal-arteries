import { expect, it } from 'vitest';
import { COPY } from './i18n';
import { DESIGN_RULES } from './content/designRules';

/** Every line of a copy tree, by path. Functions are called with a sample. */
function lines(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (typeof node === 'function') return [[path, node(7, 1, '季')]];
  return Object.entries(node as object).flatMap(([k, v]) => lines(v, `${path}.${k}`));
}
const isId = (path: string) => path.endsWith('.id');

it.each([['the interface', COPY], ['the design rules', DESIGN_RULES]])('%s says the same things in both languages', (_, copy) =>
  expect(lines(copy.zh).map(([p]) => p)).toEqual(lines(copy.en).map(([p]) => p)));

it('leaves no English line behind in the Chinese copy', () => {
  const left = [...lines(COPY.zh), ...lines(DESIGN_RULES.zh)].filter(([p, t]) => !isId(p) && !/[\u4e00-\u9fff]/.test(t) && /[a-z]/i.test(t));
  expect(left.map(([, t]) => t)).toEqual(['OpenStreetMap']);
});
