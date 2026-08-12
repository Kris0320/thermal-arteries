# Thermal Arteries — Prototype Spec (v2)

Rebuild of the *Cooling the Capital* (Grand Challenge) "Proposed Solution"
dashboard as a live, interactive web prototype.

Sources: `gc-thermal-arteries-dashboard.png` (panel layout) +
`GC Submission Group 16 v2 - transcript.txt` (system logic);
`gc-thermal-arteries-demo.mp4` is the motion reference. **Speculative
service-design prototype** — the spec fixes the *state contract* and
*interactions*, not real thermodynamics.

---

## 1. The system (from the script)

**Thermal Arteries** = a *governed heat-redistribution network*: captures
excess Underground heat and routes it into adjacent programmes — "cooling the
commute while warming the community." Mitigation → **orchestration**.

Hero mechanic — the **Autopilot (ATO) objective toggle**:

| Mode | Heat routed to | Effect |
|---|---|---|
| **Passenger comfort** | subterranean **heat batteries** | ambient ↓, comfort ↑, reserves ↑, revenue flat |
| **Revenue** | **vertical farms** | revenue ↑, farms active, comfort improves less |

Plus **seasonal timeline** (fiscal year, Q1 Winter → Q4 Autumn; summer = peak
heat) and **TfL app** surfacing thermal data to commuters.

---

## 2. `TwinState` — stored fields (provenance + ranges)

`reference` = value visible in the source dashboard · `simulated` = invented
for the prototype (tune in `sim/model.ts`). Derived values are NOT stored —
see §2b.

| Stored field | Unit | Range | Provenance | Ref value |
|---|---|---|---|---|
| `fiscalYear` | int | ≥1 | reference | 10 |
| `quarter` | 1–4 | 1–4 | reference | 4 (Autumn) |
| `atoEnabled` | bool | — | reference | true |
| `mode` | enum | `passenger_comfort` \| `productive_use` | reference | passenger_comfort |
| `estateFeedTargetTempC` | °C | 4–30 | reference | 10 |
| `ambientTempC` | °C | 0–45 | reference | 28.5 |
| `passengerComfortPct` | % | 0–100 | reference | 77 |
| `energyReservesPct` | % | 0–100 | reference | 0 |
| `gridStatus` | enum | `nominal` \| `load_shedding` | reference | load_shedding |
| `cumulativeRevenueGbp` | £ | ≥0 | reference | 25928 |
| `farms[].tempC` | °C | 0–45 | reference | 26.1 |
| `farms[].heatSupplyPct` | % | 0–100 | simulated | 20 |
| `heatBatteryChargePct` | % | 0–100 | reference | 0 |
| `estateFeedCurrentTempC` | °C | 4–30 | reference | 10.0 |
| `operationalHistory[]` | struct | — | reference (rows) | Y10 Q3 … |
| `selectedAssetId` | id\|null | AssetId | simulated (UI) | null |
| *all transition coefficients* | — | — | **simulated** | see `sim/model.ts` `CFG` |

### 2b. Derived (NOT stored — `state/selectors.ts`)

| Derived | From | Provenance |
|---|---|---|
| `season` | `quarter` (Q1 Winter…Q4 Autumn) | reference mapping |
| heat-flow destination (`battery`\|`farms`\|`paused`) | `atoEnabled` + `mode` | derived |
| operational status | `atoEnabled` + `mode` | derived |
| grid-intelligence note (routing fact only) | operational status | derived |
| estate-feed editable | `!atoEnabled` | derived |
| strategy active/executing | heat-flow ≠ `paused` | derived |
| history "Y10 Q3 · Summer" label | history row | derived |

**Removed:** dynamic objective-alignment %. The source's "73%" is kept only as
a **static reference constant** (`REFERENCE_OBJECTIVE_ALIGNMENT_PCT`), never
recomputed; its methodology is unknown. The grid-intelligence note carries
**no** alignment %, risk, or governance claims — only the derived routing fact.

Provenance categories used throughout:
- **reference** — directly visible/stated in the source material;
- **derived** — deterministically computed from confirmed or explicitly
  accepted rules;
- **simulated** — produced by prototype-only behaviour or coefficients.

A value can be **reference at the initial snapshot** while its later
**transitions are simulated** (e.g. `ambientTempC` = 28.5 is reference; how it
moves each quarter is simulated).

Actions (only mutators): `setMode`, `toggleAto`, `adjustEstateFeed`,
`advanceQuarter`, `selectAsset`, `reset`.

### 2c. ATO semantics (explicit — PROTOTYPE ASSUMPTION, not confirmed source fact)

- `atoEnabled` = autopilot orchestrating automatic heat redistribution.
- `mode` is a **remembered operating strategy**; it routes heat **only while
  `atoEnabled`** (`passenger_comfort`→battery, `productive_use`→farms) and
  persists (never cleared/nullable) when ATO is off. UI must distinguish a
  *selected* strategy from an *actively executing* one.
- `atoEnabled === false` → heat flow **paused** (`selectHeatFlow` = `paused`):
  advancing a quarter applies only environmental/seasonal drift; no automatic
  battery fill, farm activation, or routing revenue; status `manual_hold`.
  **No manual battery/farm routing is added at this stage.**
- **Estate-feed control:** manual adjustment is available **only while ATO is
  disabled**. While ATO is enabled the control is read-only/auto-managed and
  the **model layer rejects `adjustEstateFeed`** (no-op) — not merely a disabled
  UI. A local estate-feed adjustment does **not** imply manual control of the
  full heat-routing network.

> The paused/`manual_hold` interpretation and the estate-gating rule are
> deliberate **prototype assumptions**, not established from the source video.

---

## 3. Simulation (`sim/model.ts`)

One pure `step(state, action)`. Coefficients in a single `CFG` object.
Behaviour summary (implemented in the scaffold):

- **advanceQuarter** → season heat load moves ambient/comfort; appends a typed
  history row with the quarter's revenue delta; recomputes grid status.
- **setMode(passengers)** → per tick ambient ↓, comfort ↑, battery + reserves
  fill; note → "Sub-Surface Stabilisation".
- **setMode(revenue)** → farms activate, revenue climbs faster, comfort gains
  less; note → "Surface Extraction".
- **adjustEstateFeed** → current feed tracks target; colder feed trades comfort
  for reserves.

Not real physics — must feel causal and stay internally consistent.

---

## 4. Area A — data panels (Claude Code / Codex)

Ten panels. Each reads `TwinState`; only the marked ones dispatch actions.
(Scaffold ships 6 examples; add the rest.)

| Panel | Binds | Interactive |
|---|---|---|
| OperatorHeader (TfL · Network Revenue) | `cumulativeRevenueGbp` | — |
| AmbientTemp (°C + bar) | `ambientTempC` | — |
| Comfort (% + bar) | `passengerComfortPct` | — |
| EnergyReserves (bar + grid status) | `energyReservesPct`, `gridStatus` | — |
| SeasonTimeline (FY, Q1–Q4, season) | time + `selectSeason` | **advanceQuarter** |
| Directives (strategy, ATO) | `mode`, `atoEnabled`, `selectStrategyActive` | **setMode / toggleAto**; show selected≠executing |
| OperationalHistory (period·status·£) | `operationalHistory` + `formatHistoryPeriod` | — |
| EstateFeed (−/+ target, current) | estate fields + `selectEstateFeedEditable` | **adjustEstateFeed**, enabled only when ATO off; else read-only "auto-managed" |
| GridIntelligence (routing note) | `selectGridIntelligence` | — |
| TflAppPanel (map + thermal cue) | thermal summary | **static v1** |

Look: dark ops console, light frosted cards, mono labels, colour-coded values.
Its own visual language — independent of the portfolio's editorial brand.

---

## 5. Area B — 3D twin (react-three-fiber) + the colour decision

**Fidelity = functional topology, not pixel-perfect geometry.** Preserve (these
are contract, not cosmetics): three thermal arteries; three **independently
addressable** farm nodes; a heat battery; an estate feed; **distinct** battery
vs farm routing; and stable `AssetId`s with a fixed node↔state mapping. The
precise geometry, materials, camera, lighting and spacing may be redesigned
later without touching the contract.

- Scene: dark grid floor, ~isometric camera, `OrbitControls` (damped).
- Geometry **procedural v1**: artery pipes (cylinders), FARM stacks, HEAT
  BATTERY, ESTATE node. r3f renders/animates; no Blender/`.glb` required yet.
- Animation (`useFrame`): emissive flow pulse along pipes; direction/intensity
  driven by `mode` (passengers → battery; revenue → farms).
- Labels via drei `<Html>` bound to the store, so model numbers and card
  numbers can never disagree.

**Colour rule (your Q1).** Two competing uses of colour; resolve by priority:
1. **State (primary):** it is a *thermal* system, so the dynamic encoding must
   carry meaning — blue = cool/temperature, green = farm/comfort/positive,
   amber/red = energy/heat stress. This matches the dashboard's blue/green pipes.
2. **Identity (secondary):** the script prizes the Tube lines' "iconic colours".
   Use them as an *accent/identity* layer only — line-coloured labels, static
   base tints, the estate/route markers — never on the values that encode state.

Rationale: in every serious data-twin/data-viz product, colour that changes is
reserved for meaning; brand colour that competes with it reads as noise. This
honours both the thermal semantics and the project's "feels local/legible" story.

---

## 6. Interaction contract (both directions)

- **Card → model:** an action (`setMode`, `advanceQuarter`, …) mutates the
  store; the scene reads it in `useFrame`/selectors and re-expresses it
  (flow direction, battery fill, farm glow).
- **Model → card:** `selectedAssetId` + `selectAsset(id)` already exist on the
  store (stable `AssetId`s). Clicking a twin element sets it; panels scope/
  highlight to it. Wire the visuals when the scene is built. Transient **hover**
  stays local to the owning component — not in the store.

Because both halves share one Zustand store, either direction is just a store
read/write — no cross-module wiring.

---

## 7. MVP boundary (your Q2 — v1 can be low-interaction)

**In v1 (ship this):**
- The full panel layout rendered from the store snapshot.
- The 3D twin, auto-animating + orbitable.
- The **mode toggle** and **advanceQuarter** wired (they show the system's
  point most directly).

**Deferred (wire after the dashboard is done):**
- EstateFeed +/- live coupling, model→card selection, TfL app interactivity,
  charts, postprocessing bloom, authored geometry.

Building against the store from day one means deferring = *not yet wiring an
action*, never a refactor.

---

## 8. Portfolio integration & the WebGL question (corrected)

Ship standalone (own URL); portfolio adds a prototype card → "View live
prototype ↗". 

Note on the earlier "two WebGL contexts conflict" claim — that was overstated:
browsers *can* run multiple WebGL canvases. The real reasons to keep the twin
out of the portfolio bundle are **performance and a clean product boundary**:
extra GPU/memory, mobile frame drops, canvases that keep rendering on scroll,
heavier first load, context-loss risk on low-end devices, and a narrative page
dragged down by a full app. So: link out first; consider iframe-on-click later;
native inline import last (and only with `dynamic(..., { ssr:false })`).

---

## 9. Prototype assumptions register (v1)

Every non-source decision baked into the contract, so nothing masquerades as a
confirmed fact:

1. **ATO-off = paused / `manual_hold`** (no automatic redistribution or revenue;
   seasonal drift continues; no manual battery/farm routing). *Assumption.*
2. **Estate-feed editable only while ATO off**; model rejects the action while
   ATO on. *Assumption.*
3. **`mode` persists as a remembered strategy** when ATO off (never nullable);
   executes only when ATO on. *Assumption.*
4. **Fiscal-quarter → season** mapping (Q1 Winter…Q4 Autumn) — from the source
   timeline labels; treated as *reference*, but the fiscal-year alignment is an
   accepted modelling choice.
5. **Objective alignment 73%** kept only as a static `reference` constant;
   dynamic calculation removed (methodology unknown).
6. **Grid-intelligence note** states only the derived routing fact — no
   alignment/risk/governance claims.
7. **All transition coefficients** (`sim/model.ts` `CFG`) are *simulated*;
   only initial-snapshot values are *reference*.
8. **Twin fidelity = functional topology** (3 arteries · 3 addressable farms ·
   battery · estate · distinct routing · stable IDs); geometry is provisional.
9. `farms[].heatSupplyPct` initial 20% is *simulated* (no source value).

### Still needs your input (does NOT block freezing)

- Exact Tube-line accent palette (which lines map to which pipes).
- TfL app panel: interactive or static mock.
- Whether to display the static 73% at all, for visual fidelity.

---

## 10. Contract status

**`TwinState v1` — FROZEN.** Stored shape, actions, and the derived-selector
surface are stable; build `panels/` and `scene/` against them in parallel.
Changing a stored field or an action now requires an explicit contract bump
(v2) by agreement — additive selectors are always fine.
