import { useTwin } from '../state/twinStore';
import {
  DIRECTIVE_LABELS,
  INFERRED_DESTINATION_MAPPINGS,
  destinationForDirective,
} from '../state/selectors';
import { ActionButton } from '../ui/controls';
import { DESTINATION_LABELS } from './labels';

/**
 * Minimal utility/provenance row — one line, not a large footer.
 *
 * The inferred-mapping sentence is generated from
 * `INFERRED_DESTINATION_MAPPINGS` so it can never drift from the selector
 * that defines it.
 */
export function UtilityRow() {
  const reset = useTwin((s) => s.reset);
  const inferred = INFERRED_DESTINATION_MAPPINGS.map(
    (d) => `${DIRECTIVE_LABELS[d]} → ${DESTINATION_LABELS[destinationForDirective(d)]}`,
  ).join(', ');

  return (
    <div className="utility">
      <p className="utility__note">
        Speculative prototype · TwinState v2 · Inferred mapping: {inferred}
      </p>
      <ActionButton className="utility__reset" variant="quiet" onClick={reset}>
        Reset to reference snapshot
      </ActionButton>
    </div>
  );
}
