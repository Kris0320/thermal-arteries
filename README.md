# Thermal Arteries — interactive digital-twin prototype

Standalone rebuild of the *Cooling the Capital* (Grand Challenge) "Proposed
Solution" dashboard: a governed heat-redistribution twin for the London
Underground. Deployed on its own URL; the portfolio links out to it.

## Run

```bash
npm install
npm run dev        # http://localhost:5180
```

Requires Node 18+. First `npm install` pulls three.js / r3f / drei / zustand.

## Architecture — two work-streams, one contract

Everything binds to **one store**: `src/state/twinStore.ts` (`TwinState`).
The two areas never import each other — only from `state/`, `sim/`, `ui/`.
Freeze `TwinState`'s shape before parallel work.

```
src/
  state/twinStore.ts   ← THE CONTRACT (frozen first) + zustand actions
  sim/model.ts         ← speculative step(state, action) logic + tunable config
  scene/               ← AREA B: 3D twin (react-three-fiber) — procedural v1
    TwinCanvas.tsx
  panels/              ← AREA A: data cards (build with Claude Code / Codex)
    Panels.tsx
  ui/                  ← shared primitives (Card / Stat / Bar)
```

**Division of labour:** whoever builds the cards owns `panels/` + `ui/`;
whoever builds the twin owns `scene/`. Both read the same store, so there is
no "merge two codebases" step — it is one app from day one.

## Decisions (this prototype)

- **Stack:** Vite + React + TS + react-three-fiber + drei + Zustand. Vite (not
  Next) because it is client-only interaction — no SEO/SSR/routing needed, and
  it avoids r3f's SSR/`ssr:false` handling in Next.
- **Geometry is procedural for v1.** r3f/three renders + drives the scene; the
  pipes/farms/battery are basic primitives generated in code — no Blender/Spline
  or `.glb` needed yet. Add authored models later only if the look demands it.
- **Colour = state first, identity second.** The dynamic encoding is thermal:
  blue = cool, orange = warm, green = in good condition, red = needs attention.
  The full set is in [docs/colour-rules.md](docs/colour-rules.md). Tube-line colours (the script's "iconic colours") are an
  *accent/identity* layer (labels, static tints) — they must not fight the
  data encoding. See SPEC §5.
- **v1 can be low-interaction.** Build against the store from day one, but it is
  fine to ship a mostly-static/auto-animating v1 and wire the remaining actions
  after the dashboard is done — "adding interaction later" = wiring actions, not
  refactoring, because the contract is already there.
- **Numbers are simulated-but-plausible** (see `sim/model.ts` config), grounded
  loosely in the script (2050, 40°C summers, tunnels historically 14°C).

## Reusable building blocks (don't start from zero)

- **r3f ecosystem:** `@react-three/drei` (OrbitControls, Grid, Html labels,
  Instances), `@react-three/postprocessing` (Bloom for heat glow). MIT.
- **Charts (optional, for history/trends):** Recharts or Apache ECharts — only
  if a panel needs a real chart; simple bars stay CSS. MIT/Apache.
- **Free assets IF you want authored models:** Poly Haven (HDRIs/textures, CC0),
  Kenney / Quaternius (low-poly, CC0), Sketchfab (filter to CC). For abstract
  pipes, procedural is *less* work than sourcing models.
- **Flowing-pipe look:** drei `<Line>` + a scrolling-UV/emissive shader, or
  `meshline`; see r3f "curve flow" examples for the pattern.
- **TfL:** line **colours** are public hex values and fine to use. The roundel
  and the official Tube map are TfL trademarks/copyright — use sparingly and
  only in the academic/portfolio framing; don't ship the official map raster.

## Portfolio integration (later)

Deploy standalone → the portfolio adds a prototype card whose primary action is
"View live prototype ↗" linking here. Keeps the main bundle light and keeps a
clean product boundary (portfolio explains; prototype is experienced).
