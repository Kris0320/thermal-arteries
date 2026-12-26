import { CircleCheck, CircleHelp, PoundSterling, Smile, Thermometer, TriangleAlert, Zap } from 'lucide-react';
import { useCopy } from '../i18n';
import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { thermalCss } from '../ui/heat';
import { Meter, Panel } from '../ui/primitives';
import { FoldButton } from './Side';
import { hideTip, showTip, useTip, type ReadingId } from '../scene/tips';

/** A question mark that says in one line what the reading beside it means. */
function Explain({ id }: { id: ReadingId }) {
  const t = useCopy();
  const open = useTip((s) => s.tip?.id === id);
  // Beside the panel, level with the question mark, so that the reading stays in view.
  const show = (e: { currentTarget: HTMLElement }, now = false) => {
    const own = e.currentTarget.getBoundingClientRect(), panel = e.currentTarget.closest('.panel')!.getBoundingClientRect();
    showTip({ id, by: new DOMRect(own.x, own.y, panel.right - own.x, own.height) }, now);
  };
  return (
    <button
      type="button" className="explain" aria-label={t.tips.what(t.metrics[id])} aria-describedby={open ? 'tip' : undefined}
      onPointerEnter={(e) => { if (e.pointerType !== 'touch') show(e); }} onPointerLeave={(e) => { if (e.pointerType !== 'touch') hideTip(); }}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) show(e, true); }} onBlur={hideTip}
      onClick={(e) => show(e, true)}
    ><CircleHelp size={14} aria-hidden="true" /></button>
  );
}

/** The four readings an operator checks first. */
export function Metrics() {
  const t = useCopy();
  const revenue = useTwin((s) => s.cumulativeRevenueGbp);
  const tempC = useTwin((s) => s.ambientTempC);
  const comfort = useTwin((s) => s.passengerComfortPct);
  const reserves = useTwin((s) => s.energyReservesPct);
  const shedding = useTwin((s) => s.gridStatus) === 'load_shedding';
  const recover = useTwin((s) => (!s.atoEnabled ? 'autopilot' : s.directive === 'passenger_priority' ? 'wait' : 'choose'));

  return (
    <Panel title={t.metrics.title} className="metrics" aside={<FoldButton />}>
      <div className="metric metric--hero">
        <span className="metric__label"><Thermometer size={16} /> {t.metrics.temperature} <Explain id="temperature" /></span>
        <span className="metric__value" style={{ color: thermalCss(tempC) }}>{tempC.toFixed(1)}<small>°C</small></span>
        <Meter pct={(tempC / RANGES.ambientTempC[1]) * 100} tone="heat" colour={thermalCss(tempC)} label={t.metrics.temperature} valueText={t.metrics.degrees(tempC.toFixed(1))} />
      </div>
      <div className="metric">
        <span className="metric__label"><Smile size={16} /> {t.metrics.comfort} <Explain id="comfort" /></span>
        <span className="metric__value" data-tone={comfort >= 50 ? 'good' : undefined}>{Math.round(comfort)}<small>%</small></span>
        <Meter pct={comfort} tone={comfort >= 50 ? 'good' : 'plain'} label={t.metrics.comfort} valueText={t.metrics.percent(Math.round(comfort))} />
      </div>
      <div className="metric" data-alert={shedding || undefined}>
        <span className="metric__label"><Zap size={16} /> {t.metrics.reserves} <Explain id="reserves" /></span>
        <span className="metric__value" data-tone={shedding ? 'alert' : undefined}>{Math.round(reserves)}<small>%</small></span>
        <Meter pct={reserves} tone={shedding ? 'alert' : 'plain'} label={t.metrics.reserves} valueText={t.metrics.percent(Math.round(reserves))} />
        {/* Always one line, so that the panel keeps its height when the warning comes and goes. */}
        {shedding
          ? <p className="metric__note"><TriangleAlert size={15} aria-hidden="true" /> {t.metrics.recover[recover]}</p>
          : <p className="metric__note metric__note--ok"><CircleCheck size={15} aria-hidden="true" /> {t.metrics.powered}</p>}
      </div>
      <div className="metric">
        <span className="metric__label"><PoundSterling size={16} /> {t.metrics.revenue} <Explain id="revenue" /></span>
        <span className="metric__value">£{revenue.toLocaleString('en-GB')}</span>
      </div>
    </Panel>
  );
}
