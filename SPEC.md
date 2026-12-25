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

Hero mechanic — the **Operating Directives** under Autopilot (ATO). The
structural audit of the demo video found **four** mutually-exclusive
directives (not the two the narration describes):

| Directive (internal) | UI label | Heat destination | Provenance of the mapping |
|---|---|---|---|
| `passenger_priority` | Passengers | subterranean **battery** | reference |
| `farm_supply` | Farms | **vertical farms** | reference |
| `housing_supply` | Housing | **housing estate** | reference |
| `revenue_priority` | Revenue | **vertical farms** | **inferred** |

Directives are **objectives naming a beneficiary**, not merely destinations
(source tooltips: heart = "Safety First", house = "Civic Duty"). The
narration's binary "comfort vs revenue" framing is a simplification of the
built UI; both are source.

Plus **seasonal timeline** (fiscal year, Q1 Winter → Q4 Autumn; summer = peak
heat) and **TfL app** surfacing thermal data to commuters.

---

## 2. `TwinState` — stored fields (provenance + ranges)

**Provenance categories** (four — a source-visible state and an inferred
causal mapping must never share a label):

| Category | Meaning |
|---|---|
| `reference` | Directly visible or stated in the source material |
| `inferred` | A causal mapping we accept, but the source does not state it |
| `derived` | Deterministically computed from confirmed or accepted rules |
| `simulated` | Produced by prototype-only behaviour or coefficients |

A value can be **reference at the initial snapshot** while its later
**transitions are simulated** (e.g. `ambientTempC` = 28.5 is reference; how it
moves per quarter is simulated). Derived values are NOT stored — see §2b.

| Stored field | Unit | Range | Provenance | Ref value |
|---|---|---|---|---|
| `fiscalYear` | int | ≥1 | reference | 10 |
| `quarter` | 1–4 | 1–4 | reference | 4 (Autumn) |
| `atoEnabled` | bool | — | reference (only ever `true` in source) | true |
| `directive` | enum | 4 `OperatingDirective` values | reference | passenger_priority |
| `estateFeedTargetTempC` | °C | 4–30 | reference | **25** |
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
| heat destination (`battery`\|`farms`\|`estate`\|`paused`) | `atoEnabled` + `directive` | derived — but the *`revenue_priority`→farms* leg is **inferred** |
| operational status | `atoEnabled` + `directive` | **inferred / accepted simulation rule** (see below) |
| grid-intelligence note (routing fact only) | heat destination | derived |
| directive active/executing | destination ≠ `paused` | derived |
| history "Y10 Q3 · Summer" label | history row | derived |

**Directive → operational status** is an *inferred / accepted simulation
rule*, **not** a direct reference fact. The source shows only two statuses
across all sampled quarters, but never proves the per-directive attribution
(directives change mid-quarter in the demo):

| Directive | Status |
|---|---|
| `passenger_priority` | `subsurface_stabilisation` |
| `farm_supply` · `housing_supply` · `revenue_priority` | `surface_extraction` |

**Not stored, deliberately** (audit decision — no state, no consumers):
red-eye control · valve boxes · bottom asset cards · objective alignment ·
risk/civic claims · manual routing · timeline progress.

The source's "objective alignment: 73%" survives only as a **static reference
constant** (`REFERENCE_OBJECTIVE_ALIGNMENT_PCT`), never recomputed — its
methodology is unknown. The grid-intelligence note carries **no** alignment %,
risk, or governance claims.

Actions (only mutators): `setDirective`, `toggleAto`, `adjustEstateFeed`,
`advanceQuarter`, `selectAsset`, `reset`.

### 2c. ATO semantics — **PROTOTYPE EXTENSION, not a source-supported rule**

> **Provenance warning.** The source demo shows ATO **ENABLED for its entire
> 85s duration** and never demonstrates disabled behaviour (21/21 sampled
> frames). Everything in this section other than "ATO is on" is a labelled
> prototype extension, retained only so the prototype has a coherent
> off-state. It must not be presented as source-derived.

- `atoEnabled` = autopilot orchestrating automatic heat redistribution.
- `directive` is a **remembered objective**; it routes heat **only while
  `atoEnabled`** and persists (never cleared/nullable) when ATO is off. UI
  must distinguish a *selected* directive from an *actively executing* one.
- `atoEnabled === false` → destination **`paused`**: advancing a quarter
  applies only environmental/seasonal drift; no battery fill, no farm
  activation, no estate feed, no routing revenue; status `manual_hold`.
- **No manual destination routing** is offered in any state.
- **ATO does NOT gate the estate target.** (v2 correction — v1 wrongly made
  the estate editable only while ATO was off and rejected the action
  otherwise. The audit found the source operator adjusting the target
  25 → 30 → 20 *with ATO enabled throughout*.) The estate target is
  adjustable in **both** ATO states, always clamped to 4–30 °C.

### 2d. Deferred: intra-quarter progress — candidate *SimulationClock* concern

The source timeline **auto-advances** (~8s per quarter) and shows a
"PROGRESSING…" sub-quarter bar. `quarterProgressPct` is **deliberately NOT in
TwinState v2**.

The baseline keeps a deterministic, manual `advanceQuarter()`. Restoring the
timeline *structure* is UI work and needs no contract change (drive
`advanceQuarter` from a timer). A shared continuous clock should be proposed
**separately** — and only if both UI and scene genuinely need all three of:
intra-quarter progress, ramp/decay between quarters, and pause/resume
semantics. Those three travel together; adding just a progress number invites
a second, unsynchronised source of time.

---

## 3. Simulation (`sim/model.ts`)

One pure `step(state, action)`. Coefficients in a single `CFG` object.
Behaviour summary (implemented in the scaffold):

- **advanceQuarter** → season heat load moves ambient/comfort; appends a typed
  history row with the quarter's revenue delta; recomputes grid status.
- **`passenger_priority`** → ambient ↓, comfort ↑, battery + reserves fill;
  lowest revenue; status → Sub-Surface Stabilisation.
- **`farm_supply`** → farms activate, revenue climbs; status → Surface Extraction.
- **`housing_supply`** → estate feed ramps toward target (civic beneficiary),
  modest revenue; status → Surface Extraction.
- **`revenue_priority`** → farms activate hardest, highest revenue, weakest
  comfort gain; status → Surface Extraction.
- **adjustEstateFeed** → target moves (clamped 4–30 °C) in **either** ATO
  state; current feed tracks target; colder feed trades comfort for reserves.

Per-directive coefficients live in `CFG.directive` — all `simulated`.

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
addressable** farm nodes; a heat battery; an estate feed; **distinct** routing
per destination; and stable `AssetId`s with a fixed node↔state mapping. The
precise geometry, materials, camera, lighting and spacing may be redesigned
later without touching the contract.

### 5a. Scene requirements from the audit — DOCUMENTED, NOT YET IMPLEMENTED

These are requirements for the later scene work. **None of them changes
TwinState v2**; all are satisfiable from existing fields/selectors.

1. **Connected network topology.** The source is an intersecting lattice with
   perpendicular cross-runs, not isolated parallel bars. Routing cannot be
   depicted on non-touching geometry. *(Baseline today: 3 parallel cylinders —
   known discrepancy.)*
2. **Farms, battery and estate attached to the network**, not floating beside
   it. *(Baseline: detached; the estate node is absent entirely.)*
3. **Pipe blue/green must be driven by THERMAL STATE, not by the directive.**
   The audit found green appearing at high ambient (28.5 °C) and vanishing at
   lower temperatures across three different directives.
4. **Route flow expressed through a separate visual channel** — flow
   animation, emissive pulse, direction — rather than by recolouring the
   pipes.
5. **Mixed thermal states across connected pipe segments must be possible:**
   the source shows different segments in different states *simultaneously*,
   so colour must be resolved per-segment, never per-network.

> #### ⚠️ Status of the current colouring — temporary instrumentation
>
> The baseline in `scene/TwinCanvas.tsx` recolours the **whole** pipe network
> by heat destination, **including purple for Housing → estate**. This is
> approved **only as functional-baseline instrumentation** — it demonstrates
> that the v2 contract is wired end-to-end from panel to scene.
>
> - It is **not** the approved final visual language.
> - Purple estate routing is **temporary diagnostic encoding**.
> - Source blue/green means **thermal state**; the baseline currently uses
>   colour for **routing** — an inverted encoding.
> - The global (per-network) swap must be replaced by **per-segment** thermal
>   colouring, with routing moved to its own channel.
>
> The refined scene must remove this encoding. No visual refinement has been
> started.

- Scene: dark grid floor, ~isometric camera, `OrbitControls` (damped).
- Geometry **procedural v1**: artery pipes (cylinders), FARM stacks, HEAT
  BATTERY, ESTATE node. r3f renders/animates; no Blender/`.glb` required yet.
- Animation (`useFrame`): emissive flow pulse along pipes; direction/intensity
  driven by `mode` (passengers → battery; revenue → farms).
- Labels via drei `<Html>` bound to the store, so model numbers and card
  numbers can never disagree.

> **Replaced on 2026-12-25** by [docs/colour-rules.md](docs/colour-rules.md): warm is
> now orange, not green, and warnings are red. The structure below still holds
> (hue follows temperature, never the directive); the hues do not.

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

## 9. Prototype assumptions register (v2)

Every non-source decision, so nothing masquerades as a confirmed fact.

### Superseded by the structural audit
- ~~ATO gates the estate control~~ — **falsified**: the source operator moves
  the target 25 → 30 → 20 with ATO enabled. Gate removed in v2.
- ~~`estateFeedTargetTempC` initial = 10~~ — **reference-value error**; the 3D
  label reads `TARGET: 25°C`. Corrected to 25.
- ~~Two operating modes~~ — the source has **four** directives.

### Live assumptions (v2)
1. **ATO-off = `paused` / `manual_hold`.** *Prototype extension* — the source
   shows ATO enabled for all 85s and never demonstrates an off-state. Kept
   only for coherence; must never be described as source-derived. Does **not**
   lock the estate target. No manual destination routing.
2. **`revenue_priority` → farms** — **inferred**. The UI lists Farms and
   Revenue as separate directives; no source statement routes Revenue.
3. **Directive → operational status** — **inferred / accepted simulation
   rule**. Only two statuses are observed, but per-directive attribution is
   unproven (directives change mid-quarter in the demo).
4. **`directive` persists** as a remembered objective when ATO is off; it
   executes only when ATO is on.
5. **Fiscal-quarter → season** (Q1 Winter…Q4 Autumn) is *reference*; the
   fiscal-year alignment is an accepted modelling choice.
6. **Objective alignment 73%** — static `reference` constant only; methodology
   unknown; never recomputed.
7. **Grid-intelligence note** states only the derived routing fact.
8. **All transition coefficients** (`CFG`, incl. every per-directive effect
   and `housing_supply`'s estate ramp rate) are *simulated*.
9. **Twin fidelity = functional topology**; geometry provisional (§5a).
10. `farms[].heatSupplyPct` initial 20% is *simulated* (no source value).
11. **Estate ramp/decay** is modelled as a discrete per-quarter step under
    `housing_supply` only. The source shows continuous ramp **and decay**
    whose coupling to directive is ambiguous at the available sampling rate —
    deferred with §2d.

### Unresolved source questions (carried forward — do not invent behaviour)
- **Red eye control** — function unknown; never changes state in 85s.
- **Orange-topped valve boxes** — junctions? pumps? extraction taps?
- **Bottom 5 asset cards** — never activate (luma 80.8–83.8 across all 85s);
  ship disabled, or omit entirely?
- **Exact directive↔status rule** — indicated, not proven.
- **Estate ramp/decay law** — mode-coupled, or global relaxation?
- **"Risk accepted: Civic"** — decoration, or derived from the active
  directive? (Note its lexical tie to Housing's "Civic Duty" tooltip.)
- **Was ATO ever meant to be switchable?**

### Still needs your input (does not block freezing)
- Exact Tube-line accent palette (which lines map to which pipes).
- TfL app panel: interactive or static mock.
- Whether to display the static 73% at all, for visual fidelity.

---

## 10. Contract status

**`TwinState v2` — FROZEN** (approved after the source-to-prototype structural
audit; supersedes the frozen v1). Stored shape, actions and the derived-selector
surface are stable — build `panels/` and `scene/` against them.

Migration from v1 (breaking):

| v1 | v2 |
|---|---|
| `mode: 'passenger_comfort' \| 'productive_use'` | `directive: OperatingDirective` (4 values) |
| `setMode(mode)` | `setDirective(directive)` |
| `selectHeatFlow → battery\|farms\|paused` | `selectHeatDestination → battery\|farms\|estate\|paused` |
| `MODE_LABELS` | `DIRECTIVE_LABELS` (4 entries) |
| `selectEstateFeedEditable` | **removed** (no ATO gate) |
| `selectStrategyActive` | `selectDirectiveActive` |
| `estateFeedTargetTempC: 10` | `estateFeedTargetTempC: 25` |
| `sub_surface_stabilisation` | `subsurface_stabilisation` |

Additive, non-breaking: `destinationForDirective`,
`INFERRED_DESTINATION_MAPPINGS`.

Changing a stored field or an action now requires an explicit **v3** bump by
agreement; additive selectors are always fine.

### Provenance statements that must remain documented

1. `revenue_priority → farms` is **inferred** (§1, `selectors.ts`).
2. Directive → operational status is **inferred / accepted simulation rule**
   (§2b) — not a direct reference fact.
3. ATO-off / `manual_hold` is a **prototype extension**, not source-supported
   (§2c) — the source shows ATO enabled throughout.
4. Continuous **SimulationClock** behaviour (intra-quarter progress,
   ramp/decay, pause/resume) is **deferred** (§2d); the baseline keeps a
   deterministic manual `advanceQuarter()`.
5. Estate **ramp/decay** behaviour remains **unresolved** (§9) — the source
   shows continuous ramp and decay whose directive-coupling is ambiguous at
   the available sampling rate.
