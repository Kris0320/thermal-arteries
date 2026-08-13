import { useTwin, type OperatingDirective } from '../state/twinStore';
import {
  DIRECTIVE_LABELS,
  INFERRED_DESTINATION_MAPPINGS,
  destinationForDirective,
  selectDirectiveActive,
} from '../state/selectors';
import { Module } from '../ui/layout';
import { DESTINATION_LABELS } from './labels';

/** Source order of the four Operating Directives (left → right). */
const DIRECTIVE_ORDER: OperatingDirective[] = [
  'passenger_priority',
  'farm_supply',
  'housing_supply',
  'revenue_priority',
];

/**
 * Operating Directives + ATO.
 *
 * A directive is a remembered OBJECTIVE; it is actively EXECUTED only while
 * ATO is on (SPEC §2c). The two are therefore encoded separately: selection
 * via `aria-checked`, execution via the state line and `data-executing`.
 *
 * Keyboard note: every option is tabbable in Pass 1. Roving tabindex with
 * arrow-key navigation is Pass 3 scope.
 */
export function Directives() {
  const directive = useTwin((s) => s.directive);
  const atoEnabled = useTwin((s) => s.atoEnabled);
  const executing = useTwin(selectDirectiveActive);
  const setDirective = useTwin((s) => s.setDirective);
  const toggleAto = useTwin((s) => s.toggleAto);

  return (
    <Module id="directives" label="Operating Directives" meta={executing ? 'Executing' : 'Held'}>
      <div className="dir__options" role="radiogroup" aria-label="Operating directive">
        {DIRECTIVE_ORDER.map((d) => {
          const selected = d === directive;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={selected}
              className="dir__option"
              data-selected={selected || undefined}
              data-executing={(selected && executing) || undefined}
              onClick={() => setDirective(d)}
            >
              <span className="dir__name">{DIRECTIVE_LABELS[d]}</span>
              <span className="mono dir__dest">{DESTINATION_LABELS[destinationForDirective(d)]}</span>
              {INFERRED_DESTINATION_MAPPINGS.includes(d) && (
                <span className="mono dir__prov">Inferred mapping</span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mono dir__state" data-executing={executing || undefined}>
        {executing
          ? `Executing → ${DESTINATION_LABELS[destinationForDirective(directive)]}`
          : 'Held — objective remembered, routing paused'}
      </p>

      <button
        type="button"
        role="switch"
        aria-checked={atoEnabled}
        className="ato"
        onClick={toggleAto}
      >
        <span>ATO · Autopilot</span>
        <span className="mono">{atoEnabled ? 'Enabled' : 'Off'}</span>
      </button>

      {!atoEnabled && (
        <p className="mono prov">
          Manual hold is a prototype extension — the source shows ATO enabled throughout.
        </p>
      )}
    </Module>
  );
}
