import { useTwin } from '../state/twinStore';
import { selectHeatDestination } from '../state/selectors';
import { DESTINATION_LABELS } from './labels';

/**
 * Contents of the ScenePlate's external legend row (~32–40px), rendered as
 * DOM BELOW the canvas — never as an overlay inside it.
 *
 * The thermal swatches are filled from --c-temp / --c-comfort, which carry the
 * same values the scene reads as SCENE_TOKENS.thermalCool / thermalWarm. Key
 * and geometry therefore cannot drift apart.
 *
 * "simulated" is accuracy, not hedging: TwinState v2 stores a single global
 * `ambientTempC`, so the per-segment variation is produced in presentation by
 * scene/thermal.ts — a labelled heuristic — and is not measured per segment.
 * The label is shortened to "Thermal:" so "(simulated)" survives the row's
 * fixed width — the provenance marker is the whole point of the key, so it
 * must never be the part that gets truncated away.
 * The geometry note is cut to SPEC 9's own wording, "geometry provisional".
 * "functional topology" is the fidelity target, which belongs in the spec
 * rather than in a one-line legend that cannot hold it without truncating.
 * The swatches never stand alone: "cooler"/"warmer" carry the same meaning in
 * text, so the key does not depend on colour.
 */
export function SceneLegend() {
  const destination = useTwin(selectHeatDestination);
  return (
    <>
      <span className="legend__item">Heat route: {DESTINATION_LABELS[destination]}</span>
      <span className="legend__item legend__thermal">
        Thermal:
        <span className="legend__swatch" data-tone="cool" aria-hidden="true" /> cooler →
        <span className="legend__swatch" data-tone="warm" aria-hidden="true" /> warmer (simulated)
      </span>
      <span className="legend__item legend__geometry">
        Geometry: provisional
      </span>
    </>
  );
}
