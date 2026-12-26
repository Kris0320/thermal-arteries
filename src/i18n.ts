// ── Interface wording, English and Chinese ────────────────────────────────
// Everything a visitor reads lives here or in content/designRules.ts. The
// Chinese copy has the type of the English one, so a missing line will not
// compile. Language is a view setting: it never touches TwinState.
import { create } from 'zustand';
import type { AssetId, HeatDestination, OperatingDirective, OperationalStatus, Quarter, Season } from './state/twinStore';
import type { LayerName } from './scene/layers';
import type { ChangeId } from './panels/quarterLog';

export type Lang = 'en' | 'zh';

/** A place named in a sentence: pressing it picks it out on the model. */
export interface Place { id: AssetId; name: string }

const en = {
  title: 'Thermal Arteries — Digital Twin',
  tagline: 'Underground heat network, London',
  /** For the narrowest phones, where the full one would break in two. */
  taglineShort: 'London heat network',
  close: 'Close',
  switchLanguage: 'Show this page in Chinese',
  seasons: { winter: 'Winter', spring: 'Spring', summer: 'Summer', autumn: 'Autumn' } as Record<Season, string>,
  time: {
    label: 'Timeline',
    play: 'Play simulation',
    pause: 'Pause simulation',
    year: (n: number) => `Year ${n}`,
    next: 'Next quarter',
    when: { past: 'already over', now: 'now', next: 'still to come' },
  },
  actions: { reset: 'Start again', rules: 'Design rules', about: 'About' },
  about: {
    title: 'About this prototype',
    paragraphs: [
      'Deep Tube lines in London have been getting hotter over the years, and passengers feel it. Most of that heat is never put to use.',
      'Thermal Arteries imagines a system that collects this heat, then stores it or sends it to farms and homes. The tunnels cool down, and the heat becomes useful. Here, you decide where it goes.',
      'This is a speculative student project from the Royal College of Art. It is not made by or connected with Transport for London.',
    ],
    /** Three parts: before the link, its text, after it. */
    source: ['The surrounding buildings, the main road and most trees are real, looking north-west from Bermondsey, from ', 'OpenStreetMap', '. Heights missing there, and all tree sizes, are estimated.'],
    figures: 'All figures are simulated. Only one network temperature is modelled; the differences between pipes are illustrative.',
    notes: [
      'On the cut block, the farms, estate, terraced houses and two side lanes are drawn for this prototype. The tunnels, heat network and heat battery are fictional, and the ground layers are approximate.',
      'The two train tunnels stand for two different lines, so they run at different depths: about 19 m and 29 m.',
      'Closed, everything shares one scale, but the trains are shortened to four cars so that both ends can be seen. Opening the layers enlarges the gaps between them, and moves the heat battery to its own level.',
      'In the original demo, the Revenue goal does not say where heat goes. Sending it to the farms is our reading.',
      'Turning autopilot off is an addition made for this prototype.',
    ],
  },
  guide: {
    line: 'Waste heat from the Tube: you decide where it goes.',
    steps: ['Pick a place', 'Go to the next quarter', 'See what changed'],
    /** On a phone the readings stand above the goals. */
    phone: 'Pick one, go to the next quarter, and watch the readings above.',
    idle: 'Read only: these follow your choice',
    ahead: 'After this quarter, expect →',
    over: (goal: string) => `With “${goal}”, expect →`,
    after: (season: string) => `What changed, going into ${season}`,
    from: (a: string, b: string) => `${a} → ${b}`,
    effects: { temperature: 'Tunnels', reserves: 'Energy', farms: 'Heat', homes: 'Heat', revenue: '', shedding: 'Power cut' },
    done: { farms: 'full', homes: 'on target', revenue: '' },
  },
  metrics: {
    title: 'See the result',
    revenue: 'Revenue',
    temperature: 'Tunnel temperature',
    comfort: 'Passenger comfort',
    reserves: 'Energy reserves',
    shedding: 'Load shedding', powered: 'All power on',
    /** What clears the warning, depending on what is running. */
    recover: { choose: 'Power cut: pick “Cool the trains”', wait: 'Power cut: reserves are filling', autopilot: 'Power cut: turn on autopilot' },
    degrees: (n: string) => `${n} degrees Celsius`,
    percent: (n: number) => `${n} percent`,
  },
  history: {
    title: 'Quarter by quarter',
    empty: 'Nothing recorded yet.',
    period: (year: number, q: Quarter, season: string) => `Y${year} Q${q} · ${season}`,
    /** The contract's status names are operator jargon; visitors read these. */
    status: { subsurface_stabilisation: 'Heat stored underground', surface_extraction: 'Heat sent to the surface', manual_hold: 'On hold' } as Record<OperationalStatus, string>,
    moved: { tunnels: 'Tunnels', battery: 'Battery', farms: 'Farm supply', homes: 'Homes' } as Record<ChangeId, string>,
  },
  goals: {
    title: 'Where should the heat go?',
    short: { passenger_priority: 'battery', farm_supply: 'farms, to grow', housing_supply: 'estate', revenue_priority: 'farms, to sell' } as Record<OperatingDirective, string>,
    more: 'More settings', on: 'on', off: 'off',
    label: 'Operating goal',
    names: { passenger_priority: 'Cool the trains', farm_supply: 'Grow food', housing_supply: 'Heat homes', revenue_priority: 'Earn revenue' } as Record<OperatingDirective, string>,
    to: { battery: 'Heat battery', farms: 'Vertical farms', estate: 'Housing estate', paused: 'Nowhere, on hold' } as Record<HeatDestination, string>,
    autopilot: 'Autopilot',
    now: {
      battery: ['Heat is going into the ', { id: 'heat-battery', name: 'heat battery' }, ', which cools the tunnels.'],
      farms: ['Heat is going up the shafts to ', { id: 'farm-1', name: 'Farm 1' }, ', ', { id: 'farm-2', name: 'Farm 2' }, ' and ', { id: 'farm-3', name: 'Farm 3' }, '.'],
      estate: ['Heat is going to the ', { id: 'estate', name: 'housing estate' }, '.'],
      paused: ['Autopilot is off, so no heat is being moved.'],
    } as Record<HeatDestination, (string | Place)[]>,
    full: ['The ', { id: 'heat-battery', name: 'heat battery' }, ' is full.'] as (string | Place)[],
  },
  target: {
    title: 'Target for homes',
    lower: 'Lower target by 1 degree',
    raise: 'Raise target by 1 degree',
  },
  dock: {
    open: 'Open the layers',
    close: 'Close the layers',
    scale: 'Pipe temperature',
    cooler: 'Cooler',
    warmer: 'Warmer',
    flow: 'Heat flow',
    enlarged: 'Spacing enlarged, not to scale',
    label: 'Heat destinations',
    receiving: 'Receiving heat',
    charged: 'charged',
    supply: (n: number) => `${n}% heat supply`,
    target: (n: number) => `target ${n}°C`,
  },
  tips: {
    what: (name: string) => `What is “${name}”?`,
    readings: {
      revenue: 'Money earned so far. Each goal earns a different amount every quarter; “Earn revenue” earns the most.',
      temperature: 'How warm the train tunnels are. It rises in summer, and falls when heat is moved away.',
      comfort: 'How comfortable passengers are. Hot seasons lower it; moving heat out of the tunnels raises it.',
      reserves: 'Energy kept back to run the network. Below 10%, some power is switched off: this is load shedding. It fills when heat goes into the battery, and drains under the other goals.',
    },
    parts: {
      train: ['Train', 'Trains give off heat as they run, most of all when they brake. This is where the heat comes from.'] as [string, string],
      tunnel: ['Train tunnel', 'Heat from the trains collects here. The walls take in much of it, so the tunnel stays warm.'] as [string, string],
      pipe: ['Heat pipe', 'Carries heat from the tunnels to where it is stored or used. Orange bands show which way it moves.'] as [string, string],
      loop: ['Pipe loop', 'Part of the heat battery. The lit part shows how much heat is in store.'] as [string, string],
      shaftFarm: ['Farm shaft', 'Takes heat from the tunnels up to a farm.'] as [string, string],
      shaftEstate: ['Housing shaft', 'Takes heat from the tunnels up to the homes.'] as [string, string],
      shaftBattery: ['Battery shaft', 'Takes heat from the tunnels down to the heat battery.'] as [string, string],
      made: ['Made ground', 'Soil and rubble left by centuries of building.'] as [string, string],
      gravel: ['River gravel', 'Sand and stones, between the made ground and the clay.'] as [string, string],
      clay: ['London Clay', 'Firm and easy to dig, so much of the deep Tube was built in it.'] as [string, string],
      battery: 'Keeps heat that is not needed now, to use later.',
      farm: 'Grows crops indoors, on stacked floors, with heat from the Underground.',
      estate: 'Homes warmed by heat from the Underground.',
      depth: 'Depth',
      metres: (n: number) => `about ${n} m`,
      goingTo: 'Heat is going to',
      state: 'Now',
      inUse: 'In use',
      idle: 'Not in use',
      more: 'Click for details',
    },
  },
  phone: {
    more: 'More',
    controls: 'Controls',
    raise: 'Raise the panel',
    lower: 'Lower the panel',
    openLayers: 'Layers',
    closeLayers: 'Close',
    short: { temperature: 'Tunnels', comfort: 'Comfort', reserves: 'Reserves' },
    tabs: { goals: 'Heat goes to', status: 'Result', history: 'Records' },
  },
  sides: {
    name: { left: 'Heat goes to', right: 'Result' },
    hide: { left: 'Hide the choices', right: 'Hide the result' },
    show: { left: 'Show the choices', right: 'Show the result' },
  },
  view: { label: 'View', in: 'Zoom in', out: 'Zoom out', home: 'Back to the full view' },
  scene: {
    label: '3D model of the heat network',
    loading: 'Loading the 3D model',
    failed: 'The 3D model could not load',
    noWebgl: 'This browser has 3D graphics (WebGL) turned off or unavailable.',
    broke: 'Something went wrong while starting it.',
    rest: 'The rest of the dashboard still works.',
    retry: 'Try again',
    clay: 'London Clay',
    layers: {
      surface: ['Surface', 'Uses the heat'],
      tunnels: ['Tunnels', 'Heat from two lines'],
      store: ['Heat store', 'Keeps the heat'],
    } as Record<LayerName, [string, string]>,
  },
  places: {
    farm: (n: number) => `Farm ${n}`,
    battery: 'Heat battery',
    estate: 'Housing estate',
    temperature: 'Temperature',
    supply: 'Heat supply',
    charge: 'Charge',
    heatNow: 'Heat now',
    target: 'Target',
    off: 'Autopilot is off, so no heat is being moved.',
    farmOn: 'Heat is coming up the shaft from the tunnels. The crops grow taller as supply rises.',
    farmIdle: 'Cooling a little each quarter, because heat is going elsewhere.',
    batteryOn: 'Taking heat from the tunnels. The lit part of the pipe loop shows how full it is.',
    batteryFull: 'Full. It keeps the heat it has, and takes no more.',
    batteryIdle: 'Holding its charge. It fills when the goal is “Cool the trains”.',
    estateOn: 'Taking heat from the tunnels, and closing the gap to the target each quarter.',
    estateIdle: 'Waiting for heat. Choose “Heat homes” to close the gap each quarter.',
  },
};

export type Copy = typeof en;

const zh: Copy = {
  title: 'Thermal Arteries 热动脉 — 数字孪生',
  tagline: '热动脉 · 伦敦地下热网',
  taglineShort: '热动脉 · 伦敦地下热网',
  close: '关闭',
  switchLanguage: '切换到英文',
  seasons: { winter: '冬季', spring: '春季', summer: '夏季', autumn: '秋季' },
  time: { label: '时间', play: '播放模拟', pause: '暂停模拟', year: (n) => `第 ${n} 年`, next: '过一个季度', when: { past: '已经过去', now: '现在', next: '还没到' } },
  actions: { reset: '重新开始', rules: '设计规则', about: '关于' },
  about: {
    title: '关于这个原型',
    paragraphs: [
      '伦敦地铁的深层线路这些年越来越热，乘客坐车很不舒服，而这些热量大多没有被利用。',
      'Thermal Arteries 设想了一套系统：把地铁里的热量收集起来，储存好，或者送到农场和住宅。这样隧道能降温，热量也有了用处。在这个原型里，由你决定热量送去哪里。',
      '这是英国皇家艺术学院的一个思辨性学生项目，不是伦敦交通局的作品，也与其没有关联。',
    ],
    source: ['周围的建筑、主路和大部分树木来自真实地图，视角是从柏蒙西望向西北，数据来自 ', 'OpenStreetMap', '。地图里缺少的建筑高度和所有树木的大小是估计的。'],
    figures: '所有数字都是模拟的。模型里只有一个整体温度，管道之间的差别只作示意。',
    notes: [
      '切开的地块上，农场、住宅区、联排房屋和两条小路是为这个原型画的。隧道、热网和储热罐是虚构的，地层只是大致示意。',
      '两条列车隧道代表两条不同的线路，所以深度不同，分别约 19 米和 29 米。',
      '合上时，所有东西是同一个比例，只有列车缩短到四节，这样能看到车头和车尾。展开分层会拉大层与层之间的距离，并把储热罐移到单独一层。',
      '原始演示没有说明“增加收入”时热量去哪里。送往农场是我们的理解。',
      '关闭自动调度是这个原型新加的功能。',
    ],
  },
  guide: {
    line: '地铁的余热，你来决定送去哪。',
    steps: ['选一个去向', '过一个季度', '看结果怎么变'],
    phone: '选一个，过一个季度，再看上面的数字怎么变。',
    idle: '只能看，跟着你的选择变',
    ahead: '过完这个季度，预计变成 →',
    over: (goal) => `如果选“${goal}”，预计变成 →`,
    after: (season) => `进入${season}后，变了这么多`,
    from: (a, b) => `${a} → ${b}`,
    effects: { temperature: '隧道', reserves: '储备', farms: '供热', homes: '室温', revenue: '收入', shedding: '会限电' },
    done: { farms: '已满', homes: '已达标', revenue: '' },
  },
  metrics: {
    title: '看结果',
    revenue: '收入',
    temperature: '隧道温度',
    comfort: '乘客舒适度',
    reserves: '能源储备',
    shedding: '正在限电', powered: '供电正常',
    recover: { choose: '正在限电：选“给列车降温”可恢复', wait: '正在限电：储备正在恢复', autopilot: '正在限电：打开自动调度才能恢复' },
    degrees: (n) => `${n} 摄氏度`,
    percent: (n) => `百分之 ${n}`,
  },
  history: {
    title: '季度记录',
    empty: '还没有记录。',
    period: (year, q, season) => `第 ${year} 年 Q${q} · ${season}`,
    status: { subsurface_stabilisation: '热量存入地下', surface_extraction: '热量送往地面', manual_hold: '已暂停' },
    moved: { tunnels: '隧道', battery: '储热罐', farms: '农场供热', homes: '住宅' },
  },
  goals: {
    title: '你来决定：热量送去哪？',
    short: { passenger_priority: '储热罐', farm_supply: '农场，多种', housing_supply: '住宅区', revenue_priority: '农场，多卖' },
    more: '更多设置', on: '开', off: '关',
    label: '运行目标',
    names: { passenger_priority: '给列车降温', farm_supply: '种植作物', housing_supply: '给住宅供暖', revenue_priority: '增加收入' },
    to: { battery: '储热罐', farms: '垂直农场', estate: '住宅区', paused: '已暂停' },
    autopilot: '自动调度',
    now: {
      battery: ['热量正在存入', { id: 'heat-battery', name: '储热罐' }, '，隧道会随之降温。'],
      farms: ['热量正沿竖井送往', { id: 'farm-1', name: '农场 1' }, '、', { id: 'farm-2', name: '农场 2' }, '和', { id: 'farm-3', name: '农场 3' }, '。'],
      estate: ['热量正在送往', { id: 'estate', name: '住宅区' }, '。'],
      paused: ['自动调度已关闭，现在没有输送热量。'],
    },
    full: ['', { id: 'heat-battery', name: '储热罐' }, '已满。'],
  },
  target: {
    title: '住宅目标温度',
    lower: '目标降低 1 度',
    raise: '目标提高 1 度',
  },
  dock: {
    open: '展开分层',
    close: '合上分层',
    scale: '管道温度',
    cooler: '较冷',
    warmer: '较热',
    flow: '热量流向',
    enlarged: '层间距已放大，不按比例',
    label: '热量去向',
    receiving: '正在接收热量',
    charged: '已储存',
    supply: (n) => `供热 ${n}%`,
    target: (n) => `目标 ${n}°C`,
  },
  tips: {
    what: (name) => `“${name}”是什么？`,
    readings: {
      revenue: '到现在为止赚到的钱。每个目标每季度的收入不同，“增加收入”赚得最多。',
      temperature: '列车隧道里有多热。夏天会升高，把热量送走就会下降。',
      comfort: '乘客觉得有多舒适。天热时会下降，把隧道里的热量送走就会上升。',
      reserves: '留着维持热网运行的能源。低于 10% 时会停掉一部分用电，这就是限电。热量存入储热罐时会增加，选其他目标时会减少。',
    },
    parts: {
      train: ['列车', '列车行驶时会放热，刹车时最多。这就是热量的来源。'],
      tunnel: ['列车隧道', '列车放出的热量积在这里。隧道壁会吸收其中很大一部分，所以隧道一直很暖。'],
      pipe: ['输热管', '把隧道里的热量送到储存或使用的地方。橙色光带表示热量流动的方向。'],
      loop: ['地下盘管', '储热罐的一部分。亮起的部分表示存了多少热量。'],
      shaftFarm: ['农场竖井', '把隧道里的热量向上送到农场。'],
      shaftEstate: ['住宅竖井', '把隧道里的热量向上送到住宅。'],
      shaftBattery: ['储热竖井', '把隧道里的热量向下送到储热罐。'],
      made: ['人工填土', '几百年来建造房屋留下的泥土和碎石。'],
      gravel: ['河流砾石', '沙子和石头，夹在填土和黏土之间。'],
      clay: ['伦敦黏土', '结实又容易挖，所以很多深层地铁建在这一层。'],
      battery: '把暂时用不完的热量存起来，以后再用。',
      farm: '在室内分层种植作物，用的是地铁的热量。',
      estate: '用地铁的热量供暖的住宅。',
      depth: '深度',
      metres: (n) => `约 ${n} 米`,
      goingTo: '热量正送往',
      state: '现在',
      inUse: '正在使用',
      idle: '未使用',
      more: '点击查看详情',
    },
  },
  phone: {
    more: '更多',
    controls: '操作面板',
    raise: '升起面板',
    lower: '降下面板',
    openLayers: '分层',
    closeLayers: '合上',
    short: { temperature: '隧道温度', comfort: '乘客舒适', reserves: '能源储备' },
    tabs: { goals: '热量去向', status: '结果', history: '记录' },
  },
  sides: {
    name: { left: '热量去向', right: '结果' },
    hide: { left: '收起热量去向卡片', right: '收起结果卡片' },
    show: { left: '展开热量去向卡片', right: '展开结果卡片' },
  },
  view: { label: '视角', in: '放大', out: '缩小', home: '回到全景' },
  scene: {
    label: '热网的 3D 模型',
    loading: '正在加载 3D 模型',
    failed: '3D 模型没有加载成功',
    noWebgl: '这个浏览器关闭了或不支持 3D 图形（WebGL）。',
    broke: '启动时出了问题。',
    rest: '页面的其他部分仍可使用。',
    retry: '再试一次',
    clay: '伦敦黏土',
    layers: { surface: ['地面', '使用热量'], tunnels: ['隧道', '收集两条线路热量'], store: ['储热层', '储存热量'] },
  },
  places: {
    farm: (n) => `农场 ${n}`,
    battery: '储热罐',
    estate: '住宅区',
    temperature: '温度',
    supply: '供热',
    charge: '储热量',
    heatNow: '当前温度',
    target: '目标',
    off: '自动调度已关闭，现在没有输送热量。',
    farmOn: '热量正从隧道沿竖井送上来。供热越多，作物长得越高。',
    farmIdle: '热量送往了别处，所以每个季度会降温一点。',
    batteryOn: '正在吸收隧道的热量。管道亮起的部分表示存了多少。',
    batteryFull: '已经存满，保持现有热量，不再增加。',
    batteryIdle: '保持现有热量。目标选“给列车降温”时会继续存入。',
    estateOn: '正在接收隧道的热量，每个季度都更接近目标。',
    estateIdle: '正在等待热量。选择“给住宅供暖”，每个季度都会更接近目标。',
  },
};

export const COPY: Record<Lang, Copy> = { en, zh };

// ── The visitor's choice ──────────────────────────────────────────────────
const KEY = 'thermal-arteries-lang';

/** Storage can be blocked; the switch then works for this visit only. */
function saved(): Lang {
  try { return localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en'; } catch { return 'en'; }
}

export const useLang = create<{ lang: Lang; setLang: (lang: Lang) => void }>((set) => ({
  lang: saved(),
  setLang: (lang) => {
    try { localStorage.setItem(KEY, lang); } catch { /* this visit only */ }
    set({ lang });
  },
}));

export const useCopy = (): Copy => COPY[useLang((s) => s.lang)];
