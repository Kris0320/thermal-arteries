import { useTwin } from '../state/twinStore';
import { selectOperationalStatus, STATUS_LABELS } from '../state/selectors';
import { Module } from '../ui/layout';

/**
 * Identity + Operational Status. First module in reading order: who is
 * operating, and what the network is currently doing.
 *
 * `manual_hold` carries its provenance note inline — it is a prototype
 * extension (SPEC §2c), never a source-derived state.
 */
export function IdentityStatus() {
  const status = useTwin(selectOperationalStatus);
  return (
    <Module id="identity" label="Transport for London · Thermal Grid Operations">
      <p className="ident__status">{STATUS_LABELS[status]}</p>
      {status === 'manual_hold' && (
        <p className="mono prov">Prototype extension — the source shows ATO enabled throughout.</p>
      )}
    </Module>
  );
}
