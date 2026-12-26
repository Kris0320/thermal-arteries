// ── Colour and shape rules ────────────────────────────────────────────────
// Read by the Design rules panel and written out (in English) to docs/colour-rules.md by
// designRules.test.ts. Change a rule here, then run `npx vitest run -u`.
export type RuleId = 'temperature' | 'heat' | 'white' | 'flow' | 'good' | 'alert' | 'plain';

export interface Rule {
  id: RuleId;
  colour: string;
  means: string;
  shape: string;
}

export interface DesignRulesCopy {
  intro: string;
  colours: string;
  why: string;
  rules: Rule[];
  exceptions: string;
  decisions: { title: string; text: string }[];
}

const en: DesignRulesCopy = {
  intro: 'Each colour has one job, and always comes with the same shape, icon or words. Nothing is told by colour alone.',

  colours: 'Colours and shapes',
  why: 'Why it looks this way',
  rules: [
  { id: 'temperature', colour: 'Blue to orange', means: 'Temperature, from cool to warm', shape: 'Pipes, and the tunnel temperature reading' },
  { id: 'heat', colour: 'Orange', means: 'Heat arriving, or heat in store', shape: 'Light rising from the ground; the filled part of the heat battery' },
  { id: 'white', colour: 'White', means: 'Selected, switched on, or what to press next', shape: 'A still white edge: down the left of a goal, all round a building or its card; a switch that is on; the solid button for the next step' },
  { id: 'flow', colour: 'Orange pulses', means: 'Heat on the move, and which way', shape: 'Bands with a pale core that travel along pipes and shafts' },
  { id: 'good', colour: 'Green', means: 'In good condition', shape: 'Passenger comfort, at 50% or more' },
  { id: 'alert', colour: 'Red', means: 'Something needs attention', shape: 'Always with a warning icon and words, only in the panels' },
  { id: 'plain', colour: 'Blue-grey', means: 'Background, or a reading with no judgement', shape: 'The city, energy reserves, past quarters' },
],
  exceptions: 'Real things keep their own colours: crops are a dull green, lit windows a pale yellow, and soil brown. They say nothing about the network.',
  decisions: [
  {
    title: 'Warm is orange, not green',
    text: 'The original demo drew warm pipes in green. Green usually means “fine”, so the heat was hard to see. Blue to orange is easier to read, also for people who confuse red and green.',
  },
  {
    title: 'A white edge, not a filled card',
    text: 'The selected goal used to be solid white. It was the brightest thing on the screen and pulled the eye from the model. A tick looked like a finished task. Now a goal gets a white edge and two lit corners, and a building gets a white outline.',
  },
  {
    title: 'The next step is lit',
    text: 'Every panel used to look the same, so it was hard to tell what could be changed from what could only be read. Now the choices come first, the button to go on stands right below them, and the result is on the other side, without a frame. Whichever comes next lights up.',
  },
  {
    title: 'Moving heat is orange',
    text: 'The pulses used to be white. In winter the pipes turn blue, so sending heat to homes looked like sending cold air. Orange pulses show the heat, while the pipe keeps the colour of its temperature. White is now kept for what you picked and what to press next.',
  },
  {
    title: 'Rising light, not rings',
    text: 'White rings used to show where heat was going. They did not look like heat, and were easy to mistake for the selection.',
  },
  {
    title: 'Red for warnings',
    text: 'Warnings used to be amber, which is too close to orange. Red leaves orange for heat alone.',
  },
],
};

const zh: DesignRulesCopy = {
  intro: '每种颜色只管一件事，并且总是配上固定的形状、图标或文字。不会只靠颜色传达信息。',
  colours: '颜色和形状',
  why: '为什么这样设计',
  rules: [
    { id: 'temperature', colour: '蓝到橙', means: '温度，从冷到热', shape: '管道，以及隧道温度的读数' },
    { id: 'heat', colour: '橙色', means: '热量正在送达，或已经存下', shape: '从地面升起的光；储热罐里装满的部分' },
    { id: 'white', colour: '白色', means: '已选中、已打开，或下一步该点的地方', shape: '静止的白色亮边：目标在左侧，建筑和卡片是一整圈；打开的开关；下一步的整块按钮' },
    { id: 'flow', colour: '橙色光带', means: '热量正在流动，以及流动的方向', shape: '中间发亮，沿着管道和竖井移动' },
    { id: 'good', colour: '绿色', means: '状态良好', shape: '乘客舒适度达到 50% 或以上' },
    { id: 'alert', colour: '红色', means: '需要处理', shape: '总是带警告图标和文字，只出现在面板里' },
    { id: 'plain', colour: '灰蓝', means: '背景，或不带好坏判断的读数', shape: '城市、能源储备、过去的季度' },
  ],
  exceptions: '实物保留自己的颜色：作物是暗绿色，亮灯的窗户是淡黄色，土壤是棕色。它们不表示热网的状态。',
  decisions: [
    { title: '热用橙色，不用绿色', text: '原始演示用绿色画较热的管道。绿色通常表示“正常”，所以很难看出热量。蓝到橙更好懂，红绿色弱的人也更容易分清。' },
    { title: '用白色亮边，不用整块填充', text: '以前选中的目标是一整块白色，是画面里最亮的地方，会把视线从模型上拉走。打勾又像“已完成”。现在目标用白色亮边和亮角，建筑用一圈白色描边。' },
    { title: '下一步亮起来', text: '以前每张卡片都长得一样，分不清哪些能改、哪些只能看。现在先是选项，继续的按钮就在选项正下方，结果放在另一边，平时没有边框。轮到哪一步，哪里就亮起来。' },
    { title: '流动的热量用橙色', text: '光带以前是白色的。冬天管道变蓝，给住宅供暖时看起来像在送冷气。改成橙色后，光带表示热量，管道仍按温度显示颜色。白色现在只用在选中的东西和下一步该点的地方。' },
    { title: '用升起的光，不用圆圈', text: '以前用白色圆圈表示热量送到哪里。它看起来不像热，也容易被当成选中状态。' },
    { title: '警告用红色', text: '以前警告是琥珀色，和橙色太接近。改成红色后，橙色只表示热。' },
  ],
};

export const DESIGN_RULES = { en, zh };

export function rulesAsMarkdown() {
  return [
    '<!-- Generated from src/content/designRules.ts by `npx vitest run -u`. Edit that file instead. -->',
    '# Colour and shape rules',
    '',
    en.intro,
    '',
    '| Colour | Means | Where, and in what shape |',
    '| --- | --- | --- |',
    ...en.rules.map((r) => `| ${r.colour} | ${r.means} | ${r.shape} |`),
    '',
    en.exceptions,
    '',
    '## Why',
    '',
    ...en.decisions.flatMap((d) => [`**${d.title}.** ${d.text}`, '']),
    'Colour values live in `src/ui/tokens.ts` and `src/ui/tokens.css`.',
    '',
  ].join('\n');
}
