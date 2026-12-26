# <img src="public/icons/icon-192.png" width="40" alt="" align="top"> Thermal Arteries 热动脉

**中文** | [English](README.en.md)

伦敦地铁余热调度的数字孪生原型。列车让隧道变热，这些热量可以存进储热罐，也可以送到农场和住宅。你来选目标，再一个季度一个季度地往前走，看 3D 模型和读数怎么变。

**在线体验：[thermal-arteries.wuqihang.com](https://thermal-arteries.wuqihang.com)** · 电脑、平板和手机都能用，右上角可以切换中英文

![左边选热量去向，中间是地下热网模型，右边看结果](docs/readme/desktop.zh.webp)

## 3 步体验

1. 选“给住宅供暖”，点“过一个季度”。住宅区亮起橙色的光，温度从 10°C 升到 19°C。
2. 点“展开分层”，看热量怎么从隧道到储热罐，再送到地面。
3. 把鼠标放在列车、管道或地层上（手机和平板上点一下），看它是什么、做什么用。

## 为什么做

想法和最早的演示来自 2026 年初皇家艺术学院的五人小组项目 [Cooling the Capital](https://wuqihang.com/zh/work/cooling-the-capital)。这个网页版是我后来自己做的。

小组的演示是用来汇报的，旁边有人讲解。放到网上就没有人讲了，访客要自己看懂热量从哪里来、送到哪里去。所以我把模型改成地下剖面，加上真实的伦敦街道，并让每个部分都能说明自己。模拟的规则以最早的演示为基础，后来做过调整。外观和操作方式是新做的。

![上：2026 年初的小组演示。下：2026 年 12 月的网页版](docs/readme/then-now.zh.webp)

## 几个关键判断

### 1. 用地下剖面讲清楚热量怎么走

第一个网页版看起来像一张示意图。加上城市以后画面丰富了，可是管道看着像铺在街面上。所以我提出做成地下剖面：上面是街道，下面是隧道，用同一个比例。三层还可以拉开。AI 原来让隧道往下沉，我改成往上升，看起来更合理。

![从左到右、从上到下：第一个网页版；加上城市；改成地下剖面；现在的版本](docs/readme/versions.zh.webp)

### 2. 每种颜色只表示一件事

最早的演示里，管道越热越绿，而绿色通常表示“正常”。现在从蓝到橙表示温度，橙色光带表示热量在流动，白色表示选中，或下一步该点的地方，红色只用于警告，而且一定带图标和文字。页面里点“设计规则”就能看到，完整说明在 [docs/colour-rules.md](docs/colour-rules.md)（英文）。

![上：改颜色之前和之后。下：在模型旁边打开的设计规则](docs/readme/colour.zh.webp)

### 3. 让人一眼看出隧道里有列车

热量来自列车，所以要让人注意到它。按真实长度，列车比模型还长，看着像一排短线。我让它缩短到四节，车身变浅，加上暖黄的车窗和车灯。隧道保持圆形，里面铺平的轨道床，和真实的深层地铁一样。

![左：修改前。右：能看出隧道里的列车和轨道床](docs/readme/train.webp)

### 4. 在 iPad 上用过，再定卡片的位置

我试过把卡片放到屏幕下面，让房子露出来。在 iPad 上放大以后发现，隧道才是大家放大想看的地方，不能被挡住。所以卡片回到上面，左右两边还可以分别收起来，露出整个模型。

<details>
<summary>看两种布局的对比图</summary>

![两张都放大过。上：卡片在下面。下：现在的版本，左右两边都收起](docs/readme/panels.zh.webp)

</details>

## 我和 AI 怎么分工

我定方向和完成标准，看每一版，决定哪些保留、哪些改、哪些退回。Claude Code 写代码、查隧道结构的资料，并测试每次改动。过程中一直留着记录：每个决定、原因，还有修改前后的截图。

## 哪些是真实的，哪些是模拟的

| 内容 | 来源 |
| --- | --- |
| 周围的建筑、主路和大部分树的位置 | 真实数据，来自 OpenStreetMap；缺少的楼高和所有树的大小是估计的 |
| 农场、住宅区、热网和储热罐 | 为这个原型设计的 |
| 收入、温度、舒适度等读数 | 模拟的，规则在 [src/sim/model.ts](src/sim/model.ts) |

这是一个思辨性学生项目，不是伦敦交通局的作品，也与其没有关联。

## 运行方式

需要 Node.js 18 或更高版本，不需要任何密钥。

```bash
npm install
npm run dev
```

打开 http://localhost:5180 。运行测试用 `npm test`。

<details>
<summary>技术和代码结构</summary>

Vite、React、TypeScript、react-three-fiber、Zustand。3D 模型由代码生成，没有用现成的模型文件。面板和 3D 场景读同一份状态，所以卡片和模型上的数字总是一致。

```
src/
  state/     唯一的一份状态，和从它算出的值
  sim/       模拟规则
  scene/     3D 模型
  panels/    数据面板和手机布局
  content/   设计规则的内容，页面和文档都从这里生成
  ui/        共用的组件、颜色和字体大小
  i18n.ts    中英文文字
scripts/
  build-city.py   把 OpenStreetMap 数据转成 src/assets/city.bin
```

</details>

## 数据和字体

- 地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 使用。由它生成的 `src/assets/city.bin` 也按 ODbL 1.0 提供。
- 数字字体是 Chakra Petch，按 [SIL Open Font License](src/fonts/chakra-petch-OFL.txt) 使用。
