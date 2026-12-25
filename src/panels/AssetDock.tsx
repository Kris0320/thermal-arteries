import { BatteryCharging, Building2, Layers, Sprout } from 'lucide-react';
import { useTwin, type AssetId } from '../state/twinStore';
import { selectHeatDestination } from '../state/selectors';

/** The five places heat can go. Shares selection with the 3D model. */
export function AssetDock({ expanded, onExpand }: { expanded: boolean; onExpand: () => void }) {
  const farms = useTwin((s) => s.farms);
  const battery = useTwin((s) => s.heatBatteryChargePct);
  const estate = useTwin((s) => s.estateFeedCurrentTempC);
  const target = useTwin((s) => s.estateFeedTargetTempC);
  const selected = useTwin((s) => s.selectedAssetId);
  const select = useTwin((s) => s.selectAsset);
  const destination = useTwin(selectHeatDestination);

  const items: { id: AssetId; name: string; value: string; detail: string; icon: typeof Sprout; on: boolean }[] = [
    { id: 'heat-battery', name: 'Heat battery', value: `${Math.round(battery)}%`, detail: 'charged', icon: BatteryCharging, on: destination === 'battery' },
    ...farms.map((f, i) => ({
      id: f.id, name: `Farm ${i + 1}`, value: `${f.tempC.toFixed(1)}°C`, detail: `${Math.round(f.heatSupplyPct)}% heat supply`, icon: Sprout, on: destination === 'farms',
    })),
    { id: 'estate', name: 'Housing estate', value: `${estate.toFixed(1)}°C`, detail: `target ${target}°C`, icon: Building2, on: destination === 'estate' },
  ];

  return (
    <div className="dock">
      <div className="dock__tools">
      <button type="button" className="btn btn--float" aria-pressed={expanded} onClick={onExpand}>
        <Layers size={16} /> {expanded ? 'Close the layers' : 'Open the layers'}
      </button>
      <p className="key">
        <span>Pipe temperature</span>
        <span>Cooler</span><i aria-hidden="true" /><span>Warmer</span>
      </p>
      {expanded && <p className="key" role="status">Spacing enlarged, not to scale</p>}
      </div>
      <ul className="dock__row panel" aria-label="Heat destinations">
        {items.map((a) => (
          <li key={a.id}>
            <button type="button" className="asset" aria-pressed={selected === a.id} data-on={a.on || undefined} onClick={() => select(selected === a.id ? null : a.id)}>
              <span className="asset__name"><a.icon size={16} /> {a.name}</span>
              <strong>{a.value}</strong>
              <small>{a.on ? 'Receiving heat' : a.detail}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
