import { useTwin, type OperatingDirective } from '../state/twinStore';
import {
  DIRECTIVE_LABELS,
  INFERRED_DESTINATION_MAPPINGS,
  destinationForDirective,
  selectDirectiveActive,
} from '../state/selectors';
import { Module } from '../ui/layout';
import { ProvenanceTag } from '../ui/primitives';
import { SegmentedControl, Toggle, type SegmentedOption } from '../ui/controls';
import { DESTINATION_LABELS } from './labels';

/** Source order of the four Operating Directives. */
const DIRECTIVE_ORDER: OperatingDirective[] = [
  'passenger_priority',
  'farm_supply',
  'housing_supply',
  'revenue_priority',
];

const OPTIONS: SegmentedOption<OperatingDirective>[] = DIRECTIVE_ORDER.map((d) => ({
  value: d,
  name: DIRECTIVE_LABELS[d],
  detail: DESTINATION_LABELS[destinationForDirective(d)],
  provenance: INFERRED_DESTINATION_MAPPINGS.includes(d) ? 'Inferred mapping' : undefined,
}));

/**
 * Operating Directives + ATO.
 *
 * A directive is a remembered OBJECTIVE; it is actively EXECUTED only while
 * ATO is on (SPEC §2c). Selection and execution are therefore separate visual
 * channels: selection raises the row and marks it checked, execution fills the
 * marker and solidifies the accent rule.
 *
 * ATO's indicator is deliberately NEUTRAL, not green/amber — autopilot is an
 * operating mode, not a measured state, and semantic hue is reserved for
 * measures and warnings.
 *
 * Keyboard note: every option is tabbable. Roving tabindex with arrow-key
 * navigation is Pass 3 scope.
 */
export function Directives() {
  const directive = useTwin((s) => s.directive);
  const atoEnabled = useTwin((s) => s.atoEnabled);
  const executing = useTwin(selectDirectiveActive);
  const setDirective = useTwin((s) => s.setDirective);
  const toggleAto = useTwin((s) => s.toggleAto);

  return (
    <Module id="directives" label="Operating Directives" meta={executing ? 'Executing' : 'Held'}>
      <SegmentedControl
        label="Operating directive"
        options={OPTIONS}
        selected={directive}
        executing={executing}
        onSelect={setDirective}
      />

      <p className="seg__state" data-executing={executing || undefined}>
        {executing
          ? `Executing → ${DESTINATION_LABELS[destinationForDirective(directive)]}`
          : 'Held — objective remembered, routing paused'}
      </p>

      <Toggle
        label="ATO · Autopilot"
        checked={atoEnabled}
        onLabel="Enabled"
        offLabel="Off"
        onToggle={toggleAto}
      />

      {!atoEnabled && (
        <ProvenanceTag block>
          Manual hold is a prototype extension — the source shows ATO enabled throughout.
        </ProvenanceTag>
      )}
    </Module>
  );
}
