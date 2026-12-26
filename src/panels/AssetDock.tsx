import { BatteryCharging, Building2, Layers, Sprout } from 'lucide-react';
import { useCopy } from '../i18n';
import { useTwin, type AssetId } from '../state/twinStore';
import { selectHeatDestination } from '../state/selectors';

/** The five places heat can go. Shares selection with the 3D model. */
export function AssetDock({ expanded, onExpand }: { expanded: boolean; onExpand: () => void }) {
  const t = useCopy();
  const farms = useTwin((s) => s.farms);
  const battery = useTwin((s) => s.heatBatteryChargePct);
  const estate = useTwin((s) => s.estateFeedCurrentTempC);
  const target = useTwin((s) => s.estateFeedTargetTempC);
  const selected = useTwin((s) => s.selectedAssetId);
  const select = useTwin((s) => s.selectAsset);
  const destination = useTwin(selectHeatDestination);

  const items: { id: AssetId; name: string; value: string; detail: string; icon: typeof Sprout; on: boolean }[] = [
    { id: 'heat-battery', name: t.places.battery, value: `${Math.round(battery)}%`, detail: t.dock.charged, icon: BatteryCharging, on: destination === 'battery' && battery < 100 },
    ...farms.map((f, i) => ({
      id: f.id, name: t.places.farm(i + 1), value: `${f.tempC.toFixed(1)}°C`, detail: t.dock.supply(Math.round(f.heatSupplyPct)), icon: Sprout, on: destination === 'farms',
    })),
    { id: 'estate', name: t.places.estate, value: `${estate.toFixed(1)}°C`, detail: t.dock.target(target), icon: Building2, on: destination === 'estate' },
  ];

  return (
    <div className="dock">
      <div className="dock__tools">
      <button type="button" className="btn btn--float" aria-pressed={expanded} onClick={onExpand}>
        <Layers size={16} /> {expanded ? t.dock.close : t.dock.open}
      </button>
      <p className="key key--flow"><i aria-hidden="true" /><span>{t.dock.flow}</span></p>
      <p className="key">
        <span>{t.dock.scale}</span>
        <span>{t.dock.cooler}</span><i aria-hidden="true" /><span>{t.dock.warmer}</span>
      </p>
      {expanded && <p className="key key--note" role="status">{t.dock.enlarged}</p>}
      </div>
      <ul className="dock__row panel" aria-label={t.dock.label}>
        {items.map((a) => (
          <li key={a.id}>
            <button type="button" className="asset" aria-pressed={selected === a.id} data-on={a.on || undefined} onClick={() => select(selected === a.id ? null : a.id)}>
              <span className="asset__name"><a.icon size={16} /> {a.name}</span>
              <strong>{a.value}</strong>
              <small>{a.on ? t.dock.receiving : a.detail}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
