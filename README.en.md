# <img src="public/icons/icon-192.png" width="40" alt="" align="top"> Thermal Arteries

[中文](README.md) | **English**

A digital twin prototype for waste heat from the London Underground. Trains warm the tunnels, and that heat can go into a heat battery, to farms, or to homes. You choose a goal, move on one season at a time, and see the 3D model and the readings change.

**Try it live: [thermal-arteries.wuqihang.com](https://thermal-arteries.wuqihang.com)** · Works on desktop, tablet and phone, in English and Chinese

![Choose where the heat goes on the left, the underground network in the middle, the result on the right](docs/readme/desktop.en.webp)

## Try it in 3 steps

1. Choose “Heat homes” and press “Next quarter”. An orange glow rises at the housing estate, and it warms from 10°C to 19°C.
2. Press “Open the layers” to follow the heat from the tunnels to the store and up to the surface.
3. Point at a train, a pipe or a ground layer (tap it on a phone or tablet) to see what it is and what it does.

## Why I built it

The idea and the first demo come from [Cooling the Capital](https://wuqihang.com/en/work/cooling-the-capital), a five-person team project at the Royal College of Art in early 2026. This web version is my own later work.

The team’s demo was made to be presented: someone stood next to it and explained it. On a web page nobody explains. A visitor has to see for themselves where the heat comes from and where it goes. So I turned the model into a cut through the ground, put real London streets above it, and let every part explain itself. The rules of the simulation started from the first demo and have been adjusted since; the look and the way you use it are new.

![Top: the team’s demo, early 2026. Bottom: the web version, December 2026](docs/readme/then-now.en.webp)

## Key decisions

### 1. Cut through the ground to show where heat goes

The first web version looked like a diagram. Adding a city made it richer, but the pipes seemed to lie on top of the streets. So I asked for a cut through the ground: streets above, tunnels below, at one scale. The three layers can also be pulled apart. The AI first made the tunnels sink; I had the layers rise instead, which felt more natural.

![Left to right, top to bottom: first web version; city added; cut through the ground; current version](docs/readme/versions.en.webp)

### 2. Each colour means one thing

In the first demo, warmer pipes turned greener, and green usually means “fine”. Now blue to orange is temperature, orange pulses are heat on the move, white is what you selected or what to press next, and red is only for warnings, always with an icon and words. The rules are on the page under “Design rules”, and in full in [docs/colour-rules.md](docs/colour-rules.md).

![Top: before and after the colour change. Bottom: the design rules, open beside the model](docs/readme/colour.en.webp)

### 3. Make the train look like a train

The trains are the source of the heat, so people have to notice them. At true length a train ran past both ends of the model and read as a row of dashes. I had it shortened to four cars, with a lighter body, warm windows and headlights. It runs on a flat track bed inside a round tunnel, as in the real deep lines.

![Left: before. Right: the train and its track bed can be seen inside the tunnel](docs/readme/train.webp)

### 4. Place the panels by using them on an iPad

I tried the panels at the bottom of the screen, to keep the houses in view. Zooming in on an iPad showed that the tunnels, the part people zoom in to see, have to stay clear. So the panels went back to the top, and each side can be put away to leave the whole model in view.

<details>
<summary>Compare the two layouts</summary>

![Both zoomed in. Top: panels at the bottom. Bottom: the current version with both sides put away](docs/readme/panels.en.webp)

</details>

## How I worked with AI

I set the direction and the finish line, reviewed every version, and decided what to keep, change or undo. Claude Code wrote the code, looked up how the tunnels are built, and tested each change. We kept a record as we went: each decision, its reason, and screenshots before and after.

## What is real and what is simulated

| What | Where it comes from |
| --- | --- |
| Surrounding buildings, the main road and most tree positions | Real, from OpenStreetMap; heights missing there, and all tree sizes, are estimated |
| Farms, housing estate, heat network and heat battery | Designed for this prototype |
| Revenue, temperature, comfort and other readings | Simulated; the rules are in [src/sim/model.ts](src/sim/model.ts) |

This is a speculative student project. It is not made by or connected with Transport for London.

## Run it

You need Node.js 18 or later. No keys are needed.

```bash
npm install
npm run dev
```

Open http://localhost:5180. Run the tests with `npm test`.

<details>
<summary>Stack and code structure</summary>

Vite, React, TypeScript, react-three-fiber and Zustand. The 3D model is generated in code, with no ready-made model files. The panels and the 3D scene read the same state, so the numbers on the cards and on the model always agree.

```
src/
  state/     the single state, and values worked out from it
  sim/       simulation rules
  scene/     3D model
  panels/    data panels and the phone layout
  content/   the design rules, used by both the page and the docs
  ui/        shared components, colours and type sizes
  i18n.ts    English and Chinese wording
scripts/
  build-city.py   turns OpenStreetMap data into src/assets/city.bin
```

</details>

## Data and fonts

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), used under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). `src/assets/city.bin`, made from it, is also available under the ODbL 1.0.
- The number font is Chakra Petch, under the [SIL Open Font License](src/fonts/chakra-petch-OFL.txt).
