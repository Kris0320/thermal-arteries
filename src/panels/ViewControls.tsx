import { Maximize, Minus, Plus } from 'lucide-react';
import { view, type ViewCommand } from '../scene/view';

const ITEMS: { command: ViewCommand; label: string; icon: typeof Plus }[] = [
  { command: 'in', label: 'Zoom in', icon: Plus },
  { command: 'out', label: 'Zoom out', icon: Minus },
  { command: 'home', label: 'Back to the full view', icon: Maximize },
];

/** Same stack as on any map: closer, further, everything. */
export function ViewControls() {
  return (
    <div className="view" role="group" aria-label="View">
      {ITEMS.map((i) => (
        <button key={i.command} type="button" aria-label={i.label} title={i.label} onClick={() => { view.command = i.command; }}>
          <i.icon size={17} />
        </button>
      ))}
    </div>
  );
}
