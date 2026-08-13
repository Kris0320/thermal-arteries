import { useTwin } from '../state/twinStore';
import { selectGridIntelligence, selectOperationalStatus, STATUS_LABELS } from '../state/selectors';
import { Module } from '../ui/layout';
import { NoteBlock } from '../ui/primitives';

/**
 * Grid Intelligence — sits directly beneath Operating Directives + ATO,
 * because it states the routing consequence of the active directive.
 *
 * Two factual lines only: the derived routing note and the derived
 * operational status. Deliberately NO objective-alignment percentage, NO
 * risk/governance claims, and no explanatory prose beyond the derived facts.
 */
export function GridIntelligence() {
  const note = useTwin(selectGridIntelligence);
  const status = useTwin(selectOperationalStatus);
  return (
    <Module id="grid-intelligence" label="Grid Intelligence">
      <NoteBlock>{note}</NoteBlock>
      <NoteBlock meta>Status · {STATUS_LABELS[status]}</NoteBlock>
    </Module>
  );
}
