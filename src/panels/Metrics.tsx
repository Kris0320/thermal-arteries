import { CircleCheck, CircleHelp, PoundSterling, Smile, Thermometer, TriangleAlert, Zap } from 'lucide-react';
import { useCopy, useLang } from '../i18n';
import { useTwin } from '../state/twinStore';
import { RANGES } from '../sim/model';
import { thermalCss } from '../ui/heat';
import { Meter, Panel } from '../ui/primitives';
import { FoldButton } from './Side';
import { selectSeason } from '../state/selectors';
import { afterQuarter, changeBetween, readingsOf, useGuide, type Readings } from './guide';
import { hideTip, showTip, useTip, type ReadingId } from '../scene/tips';

/** A question mark that says in one line what the reading beside it means. */
function Explain({ id }: { id: ReadingId }) {
  const t = useCopy();
  const open = useTip((s) => s.tip?.id === id);
  // Beside the panel, level with the question mark, so that the reading stays in view.
  const show = (e: { currentTarget: HTMLElement }, now = false) => {
    const own = e.currentTarget.getBoundingClientRect(), panel = e.currentTarget.closest('.panel')!.getBoundingClientRect();
    showTip({ id, by: new DOMRect(panel.x, own.y, panel.width, own.height) }, now);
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

/** The readings one quarter from now, while a goal is being weighed; otherwise nothing. */
export function useOutlook(): Readings | null {
  const twin = useTwin();
  const over = useGuide((s) => s.over);
  const at = useGuide((s) => s.at);
  const goal = over ?? (at === 2 ? twin.directive : null);
  return goal && readingsOf(afterQuarter(twin, goal));
}

/** Step three: what the choice did. Nothing here can be changed, so it only gets a frame when it is its turn. */
export function Metrics() {
  const t = useCopy();
  const revenue = useTwin((s) => s.cumulativeRevenueGbp);
  const tempC = useTwin((s) => s.ambientTempC);
  const comfort = useTwin((s) => s.passengerComfortPct);
  const reserves = useTwin((s) => s.energyReservesPct);
  const shedding = useTwin((s) => s.gridStatus) === 'load_shedding';
  const recover = useTwin((s) => (!s.atoEnabled ? 'autopilot' : s.directive === 'passenger_priority' ? 'wait' : 'choose'));

  const season = useTwin(selectSeason), lang = useLang((s) => s.lang);
  const at = useGuide((s) => s.at), over = useGuide((s) => s.over), was = useGuide((s) => s.was);
  const ahead = useOutlook();
  const moved = !ahead && at === 3 && was ? changeBetween(was, { temperature: tempC, comfort, reserves, revenue }) : null;
  const beside = (id: keyof Readings, show: (n: number) => string) =>
    ahead ? <em className="ahead">→ {show(ahead[id])}</em> : moved && <em className="moved">{moved[id]}</em>;
  const pct = (n: number) => `${Math.round(n)}%`;

  return (
    <Panel step={3} title={t.metrics.title} className={at === 3 ? 'metrics' : 'metrics quiet'} aside={<FoldButton />}>
      <p className="note metrics__what" aria-live="polite">
        {over && ahead ? t.guide.over(t.goals.names[over]) : ahead ? t.guide.ahead : moved ? t.guide.after(lang === 'en' ? season : t.seasons[season]) : t.guide.idle}
      </p>
      <div className="metric metric--hero">
        <span className="metric__label"><Thermometer size={16} /> {t.metrics.temperature} <Explain id="temperature" /></span>
        <span className="metric__value" style={{ color: thermalCss(tempC) }}>{tempC.toFixed(1)}<small>°C</small>{beside('temperature', (n) => `${n.toFixed(1)}°C`)}</span>
        <Meter pct={(tempC / RANGES.ambientTempC[1]) * 100} tone="heat" colour={thermalCss(tempC)} label={t.metrics.temperature} valueText={t.metrics.degrees(tempC.toFixed(1))} />
      </div>
      <div className="metric">
        <span className="metric__label"><Smile size={16} /> {t.metrics.comfort} <Explain id="comfort" /></span>
        <span className="metric__value" data-tone={comfort >= 50 ? 'good' : undefined}>{Math.round(comfort)}<small>%</small>{beside('comfort', pct)}</span>
        <Meter pct={comfort} tone={comfort >= 50 ? 'good' : 'plain'} label={t.metrics.comfort} valueText={t.metrics.percent(Math.round(comfort))} />
      </div>
      <div className="metric" data-alert={shedding || undefined}>
        <span className="metric__label"><Zap size={16} /> {t.metrics.reserves} <Explain id="reserves" /></span>
        <span className="metric__value" data-tone={shedding ? 'alert' : undefined}>{Math.round(reserves)}<small>%</small>{beside('reserves', pct)}</span>
        <Meter pct={reserves} tone={shedding ? 'alert' : 'plain'} label={t.metrics.reserves} valueText={t.metrics.percent(Math.round(reserves))} />
        {/* Always one line, so that the panel keeps its height when the warning comes and goes. */}
        {shedding
          ? <p className="metric__note"><TriangleAlert size={15} aria-hidden="true" /> {t.metrics.recover[recover]}</p>
          : <p className="metric__note metric__note--ok"><CircleCheck size={15} aria-hidden="true" /> {t.metrics.powered}</p>}
      </div>
      <div className="metric">
        <span className="metric__label"><PoundSterling size={16} /> {t.metrics.revenue} <Explain id="revenue" /></span>
        <span className="metric__value">£{revenue.toLocaleString('en-GB')}{ahead ? <em className="ahead">{changeBetween({ temperature: tempC, comfort, reserves, revenue }, ahead).revenue}</em> : beside('revenue', String)}</span>
      </div>
    </Panel>
  );
}
