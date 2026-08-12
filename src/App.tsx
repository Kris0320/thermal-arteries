import { TwinCanvas } from './scene/TwinCanvas';
import { OperatorHeader, AmbientTemp, Comfort, EnergyReserves, SeasonTimeline, Directives } from './panels/Panels';

// Layout: panel rail · 3D twin · panel rail. The canvas is the centre;
// panels arranged around it (see SPEC.md §4 for the full panel set).
export default function App() {
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '300px 1fr 300px', gap: 14, padding: 14 }}>
      <aside style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' }}>
        <OperatorHeader />
        <AmbientTemp />
        <Comfort />
        <EnergyReserves />
      </aside>

      <main style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#0a0c10' }}>
        <TwinCanvas />
        <div className="mono" style={{ position: 'absolute', top: 12, left: 14, fontSize: 12, color: 'var(--muted)' }}>
          THERMAL ARTERIES · drag to orbit
        </div>
      </main>

      <aside style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' }}>
        <SeasonTimeline />
        <Directives />
      </aside>
    </div>
  );
}
