import { useTwin } from '../state/twinStore';
import { selectHeatDestination } from '../state/selectors';
import { DESTINATION_LABELS } from './labels';

/**
 * Contents of the ScenePlate's external legend row (~32–40px), rendered as
 * DOM BELOW the canvas — never as an overlay inside it.
 *
 * The thermal colour key is deliberately NOT asserted yet: the scene still
 * carries temporary diagnostic colouring (SPEC §5a), and publishing a key for
 * it would legitimise an encoding that is due to be replaced.
 */
export function SceneLegend() {
  const destination = useTwin(selectHeatDestination);
  return (
    <>
      <span className="mono legend__item">Heat route: {DESTINATION_LABELS[destination]}</span>
      <span className="mono legend__item legend__thermal">
        Thermal colour key: pending scene refinement
      </span>
      <span className="mono legend__item legend__geometry">
        Geometry: functional topology (provisional)
      </span>
    </>
  );
}
