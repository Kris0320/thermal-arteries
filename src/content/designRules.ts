// ── Colour and shape rules ────────────────────────────────────────────────
// Read by the Design rules panel and written out to docs/colour-rules.md by
// designRules.test.ts. Change a rule here, then run `npx vitest run -u`.
export type RuleId = 'temperature' | 'heat' | 'white' | 'flow' | 'good' | 'alert' | 'plain';

export interface Rule {
  id: RuleId;
  colour: string;
  means: string;
  shape: string;
}

export const INTRO =
  'Each colour has one job, and always comes with the same shape, icon or words. Nothing is told by colour alone.';

export const RULES: Rule[] = [
  { id: 'temperature', colour: 'Blue to orange', means: 'Temperature, from cool to warm', shape: 'Pipes, and the tunnel temperature reading' },
  { id: 'heat', colour: 'Orange', means: 'Heat arriving, or heat in store', shape: 'Light rising from the ground; the filled part of the heat battery' },
  { id: 'white', colour: 'White', means: 'Selected, or switched on', shape: 'A still outline round a goal, a building or its card; a switch that is on' },
  { id: 'flow', colour: 'White pulses', means: 'The way heat is moving', shape: 'Bands that travel inside pipes and shafts' },
  { id: 'good', colour: 'Green', means: 'In good condition', shape: 'Passenger comfort, at 50% or more' },
  { id: 'alert', colour: 'Red', means: 'Something needs attention', shape: 'Always with a warning icon and words, only in the panels' },
  { id: 'plain', colour: 'Blue-grey', means: 'Background, or a reading with no judgement', shape: 'The city, energy reserves, past quarters' },
];

export const EXCEPTIONS =
  'Real things keep their own colours: crops are a dull green, lit windows a pale yellow, and soil brown. They say nothing about the network.';

export const DECISIONS: { title: string; text: string }[] = [
  {
    title: 'Warm is orange, not green',
    text: 'The original demo drew warm pipes in green. Green usually means “fine”, so the heat was hard to see. Blue to orange is easier to read, also for people who confuse red and green.',
  },
  {
    title: 'A white outline, not a filled card',
    text: 'The selected goal used to be solid white. It was the brightest thing on the screen and pulled the eye from the model. Now a goal and a building are selected in the same way.',
  },
  {
    title: 'Rising light, not rings',
    text: 'White rings used to show where heat was going. They did not look like heat, and were easy to mistake for the selection.',
  },
  {
    title: 'Red for warnings',
    text: 'Warnings used to be amber, which is too close to orange. Red leaves orange for heat alone.',
  },
];

export function rulesAsMarkdown() {
  return [
    '<!-- Generated from src/content/designRules.ts by `npx vitest run -u`. Edit that file instead. -->',
    '# Colour and shape rules',
    '',
    INTRO,
    '',
    '| Colour | Means | Where, and in what shape |',
    '| --- | --- | --- |',
    ...RULES.map((r) => `| ${r.colour} | ${r.means} | ${r.shape} |`),
    '',
    EXCEPTIONS,
    '',
    '## Why',
    '',
    ...DECISIONS.flatMap((d) => [`**${d.title}.** ${d.text}`, '']),
    'Colour values live in `src/ui/tokens.ts` and `src/ui/tokens.css`.',
    '',
  ].join('\n');
}
