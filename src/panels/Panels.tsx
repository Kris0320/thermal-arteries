// ── Area A — data panels (build the rest here, with Claude Code / Codex) ───
// Example panels showing the pattern: read TwinState via useTwin (with
// selectors for derived values), dispatch actions for interactive ones.
// Add the remaining panels from SPEC.md §4.
import { useTwin } from '../state/twinStore';
import { selectSeason, MODE_LABELS } from '../state/selectors';
import { Card, Stat, Bar } from '../ui/primitives';

export function OperatorHeader() {
  const revenue = useTwin((s) => s.cumulativeRevenueGbp);
  return (
    <Card title="Transport for London · Thermal Grid Operations">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 }}>
        <span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>NETWORK REVENUE</span>
        <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--good)' }}>£{revenue.toLocaleString()}</span>
      </div>
    </Card>
  );
}

export function AmbientTemp() {
  const t = useTwin((s) => s.ambientTempC);
  return (
    <Card title="Core Ambient Temperature">
      <Stat value={t.toFixed(1)} unit="°C" color="var(--temp)" />
      <Bar pct={(t / 45) * 100} color="var(--temp)" />
    </Card>
  );
}

export function Comfort() {
  const c = useTwin((s) => s.passengerComfortPct);
  return (
    <Card title="Passenger Comfort">
      <Stat value={Math.round(c)} unit="%" color="var(--good)" />
      <Bar pct={c} color="var(--good)" />
    </Card>
  );
}

export function EnergyReserves() {
  const e = useTwin((s) => s.energyReservesPct);
  const status = useTwin((s) => s.gridStatus);
  return (
    <Card title="Energy Reserves">
      <Stat value={Math.round(e)} unit="%" color="var(--warn)" />
      <Bar pct={e} color="var(--warn)" />
      <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 8, textTransform: 'uppercase' }}>
        Grid status: {status.replace('_', ' ')}
      </div>
    </Card>
  );
}

export function SeasonTimeline() {
  const fiscalYear = useTwin((s) => s.fiscalYear);
  const quarter = useTwin((s) => s.quarter);
  const season = useTwin(selectSeason);
  const advanceQuarter = useTwin((s) => s.advanceQuarter);
  return (
    <Card title="Subsurface Timeline">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
        <span style={{ fontWeight: 700 }}>FISCAL YEAR {fiscalYear}</span>
        <span className="mono" style={{ fontSize: 12, background: 'var(--good)', color: '#fff', padding: '2px 8px', borderRadius: 6, textTransform: 'uppercase' }}>{season}</span>
      </div>
      <div className="mono" style={{ display: 'flex', gap: 6, marginTop: 10, fontSize: 10, color: 'var(--muted)' }}>
        {(['Q1', 'Q2', 'Q3', 'Q4'] as const).map((q, i) => (
          <span key={q} style={{ fontWeight: quarter === i + 1 ? 700 : 400, color: quarter === i + 1 ? 'var(--card-ink)' : 'var(--muted)' }}>{q}</span>
        ))}
        <button onClick={advanceQuarter} style={{ marginLeft: 'auto', fontSize: 11, cursor: 'pointer' }}>Advance ▸</button>
      </div>
    </Card>
  );
}

export function Directives() {
  const mode = useTwin((s) => s.mode);
  const atoEnabled = useTwin((s) => s.atoEnabled);
  const setMode = useTwin((s) => s.setMode);
  const toggleAto = useTwin((s) => s.toggleAto);
  return (
    <Card title="Operating Directives">
      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
        <button onClick={() => setMode('passenger_comfort')} style={{ flex: 1, padding: 6, cursor: 'pointer', fontWeight: mode === 'passenger_comfort' ? 700 : 400 }}>
          {MODE_LABELS.passenger_comfort}
        </button>
        <button onClick={() => setMode('productive_use')} style={{ flex: 1, padding: 6, cursor: 'pointer', fontWeight: mode === 'productive_use' ? 700 : 400 }}>
          {MODE_LABELS.productive_use}
        </button>
      </div>
      <button onClick={toggleAto} className="mono" style={{ width: '100%', marginTop: 8, padding: 6, fontSize: 11, cursor: 'pointer', background: atoEnabled ? '#1d4ed8' : '#333', color: '#fff', border: 0, borderRadius: 6 }}>
        {atoEnabled ? 'ATO ENABLED' : 'ATO OFF'}
      </button>
    </Card>
  );
}
