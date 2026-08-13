import { useTwin, type AssetId } from '../state/twinStore';
import { Module, ExpandableRow } from '../ui/layout';
import { DataRows } from '../ui/primitives';
import { assetLabel } from './labels';

/**
 * Network Assets — the first dashboard home for `heatBatteryChargePct` and
 * `farms[]`, which previously existed only as 3D labels.
 *
 * Selection is shared: a row dispatches `selectAsset`, and the row whose id
 * matches `selectedAssetId` expands its detail IN PLACE. There is deliberately
 * no separate SelectedAsset panel — `selectedAssetId` stays the single source
 * of selection truth for both this module and the twin.
 */
export function NetworkAssets() {
  const farms = useTwin((s) => s.farms);
  const batteryPct = useTwin((s) => s.heatBatteryChargePct);
  const estateCurrentC = useTwin((s) => s.estateFeedCurrentTempC);
  const estateTargetC = useTwin((s) => s.estateFeedTargetTempC);
  const selectedAssetId = useTwin((s) => s.selectedAssetId);
  const selectAsset = useTwin((s) => s.selectAsset);

  const toggle = (id: AssetId) => selectAsset(selectedAssetId === id ? null : id);

  return (
    <Module
      id="assets"
      label="Network Assets"
      meta={selectedAssetId ? assetLabel(selectedAssetId, farms) : 'None selected'}
    >
      <ul className="assets">
        <ExpandableRow
          id="heat-battery"
          label="Heat Battery"
          value={`${Math.round(batteryPct)}%`}
          expanded={selectedAssetId === 'heat-battery'}
          onToggle={() => toggle('heat-battery')}
        >
          <DataRows items={[{ key: 'Charge', value: `${Math.round(batteryPct)}%` }]} />
        </ExpandableRow>

        {farms.map((farm) => (
          <ExpandableRow
            key={farm.id}
            id={farm.id}
            label={farm.label}
            value={`${farm.tempC.toFixed(1)}°C`}
            expanded={selectedAssetId === farm.id}
            onToggle={() => toggle(farm.id)}
          >
            <DataRows
              items={[
                { key: 'Temperature', value: `${farm.tempC.toFixed(1)}°C` },
                { key: 'Heat supply share', value: `${Math.round(farm.heatSupplyPct)}%` },
              ]}
            />
          </ExpandableRow>
        ))}

        <ExpandableRow
          id="estate"
          label="Estate Feed"
          value={`${estateCurrentC.toFixed(1)}°C`}
          expanded={selectedAssetId === 'estate'}
          onToggle={() => toggle('estate')}
        >
          <DataRows
            items={[
              { key: 'Current feed', value: `${estateCurrentC.toFixed(1)}°C` },
              { key: 'Target', value: `${estateTargetC}°C` },
            ]}
          />
        </ExpandableRow>
      </ul>
    </Module>
  );
}
