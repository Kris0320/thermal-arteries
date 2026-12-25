import { Smile, Thermometer, TriangleAlert, Zap } from 'lucide-react';
import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { thermalCss } from '../ui/heat';
import { Meter, Panel } from '../ui/primitives';

/** The four readings an operator checks first. */
export function Metrics() {
  const revenue = useTwin((s) => s.cumulativeRevenueGbp);
  const tempC = useTwin((s) => s.ambientTempC);
  const comfort = useTwin((s) => s.passengerComfortPct);
  const reserves = useTwin((s) => s.energyReservesPct);
  const shedding = useTwin((s) => s.gridStatus) === 'load_shedding';

  return (
    <Panel title="Network now" className="metrics">
      <div className="metric metric--hero">
        <span className="metric__label">Revenue</span>
        <span className="metric__value">£{revenue.toLocaleString('en-GB')}</span>
      </div>
      <div className="metric">
        <span className="metric__label"><Thermometer size={16} /> Tunnel temperature</span>
        <span className="metric__value" style={{ color: thermalCss(tempC) }}>{tempC.toFixed(1)}<small>°C</small></span>
        <Meter pct={(tempC / RANGES.ambientTempC[1]) * 100} tone="heat" colour={thermalCss(tempC)} label="Tunnel temperature" valueText={`${tempC.toFixed(1)} degrees Celsius`} />
      </div>
      <div className="metric">
        <span className="metric__label"><Smile size={16} /> Passenger comfort</span>
        <span className="metric__value" data-tone={comfort >= 50 ? 'good' : undefined}>{Math.round(comfort)}<small>%</small></span>
        <Meter pct={comfort} tone={comfort >= 50 ? 'good' : 'plain'} label="Passenger comfort" valueText={`${Math.round(comfort)} percent`} />
      </div>
      <div className="metric" data-alert={shedding || undefined}>
        <span className="metric__label"><Zap size={16} /> Energy reserves</span>
        <span className="metric__value" data-tone={shedding ? 'alert' : undefined}>{Math.round(reserves)}<small>%</small></span>
        <Meter pct={reserves} tone={shedding ? 'alert' : 'plain'} label="Energy reserves" valueText={`${Math.round(reserves)} percent`} />
        {shedding && <p className="metric__note"><TriangleAlert size={15} aria-hidden="true" /> Load shedding: reserves are too low</p>}
      </div>
    </Panel>
  );
}
