// ── The tip: what this is, what it is for, and one reading ────────────────
// One element for the model and the panels. It never takes the pointer.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useCopy, type Copy } from '../i18n';
import { selectHeatDestination } from '../state/selectors';
import { useTwin, type TwinState } from '../state/twinStore';
import { isReading } from '../ui/numbers';
import { hideTip, useTip, type Tip } from './tips';

interface Words { name: string; text: string; rows?: [string, string][]; more?: string }

function describe({ id, depthM }: Tip, t: Copy, s: TwinState): Words {
  const { parts: p, readings } = t.tips, c = t.places, goingTo = selectHeatDestination(s);
  const degrees = (n: number) => `${n.toFixed(1)}°C`, percent = (n: number) => `${Math.round(n)}%`;
  const shaft = (where: 'farms' | 'estate' | 'battery', words: [string, string]): Words =>
    ({ name: words[0], text: words[1], rows: [[p.state, goingTo === where ? p.inUse : p.idle]] });
  switch (id) {
    case 'revenue': case 'temperature': case 'comfort': case 'reserves':
      return { name: t.metrics[id], text: readings[id] };
    case 'train': return { name: p.train[0], text: p.train[1] };
    case 'tunnel-near': case 'tunnel-far':
      return { name: p.tunnel[0], text: p.tunnel[1], rows: [[t.metrics.temperature, degrees(s.ambientTempC)], [p.depth, p.metres(id === 'tunnel-near' ? 29 : 19)]] };
    case 'pipe': return { name: p.pipe[0], text: p.pipe[1], rows: [[p.goingTo, t.goals.to[goingTo]]] };
    case 'loop': return { name: p.loop[0], text: p.loop[1], rows: [[c.charge, percent(s.heatBatteryChargePct)]] };
    case 'ground': {
      const d = depthM ?? 0, words = d < 4 ? p.made : d < 9 ? p.gravel : p.clay;
      return { name: words[0], text: words[1], rows: [[p.depth, p.metres(d)]] };
    }
    case 'shaft-estate': return shaft('estate', p.shaftEstate);
    case 'shaft-battery': return shaft('battery', p.shaftBattery);
    case 'shaft-farm-1': case 'shaft-farm-2': case 'shaft-farm-3': return shaft('farms', p.shaftFarm);
    case 'heat-battery': return { name: c.battery, text: p.battery, rows: [[c.charge, percent(s.heatBatteryChargePct)]], more: p.more };
    case 'estate':
      return { name: c.estate, text: p.estate, rows: [[c.heatNow, degrees(s.estateFeedCurrentTempC)], [c.target, `${Math.round(s.estateFeedTargetTempC)}°C`]], more: p.more };
    default: {
      const i = Number(id.slice(-1)) - 1, farm = s.farms[i];
      return { name: c.farm(i + 1), text: p.farm, rows: [[c.temperature, degrees(farm.tempC)], [c.supply, percent(farm.heatSupplyPct)]], more: p.more };
    }
  }
}

const GAP = 16, EDGE = 8;
const pointer = { x: 0, y: 0 };

export function HoverTip() {
  const tip = useTip((s) => s.tip);
  const t = useCopy();
  const state = useTwin();
  const ref = useRef<HTMLDivElement>(null);

  const place = () => {
    const el = ref.current, by = useTip.getState().tip?.by;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, { innerWidth: vw, innerHeight: vh } = window;
    // Right of the pointer and below it; on the other side where there is no room.
    let x = by ? by.right + 8 : pointer.x + GAP, y = by ? by.top - 10 : pointer.y + GAP;
    if (x + w > vw - EDGE) x = by ? vw - EDGE - w : pointer.x - GAP - w;
    if (by && x < by.right) y = by.bottom + 8; // no room beside it: underneath
    if (y + h > vh - EDGE) y = by ? vh - EDGE - h : pointer.y - GAP - h;
    el.style.transform = `translate(${Math.round(Math.max(EDGE, x))}px, ${Math.round(Math.max(EDGE, y))}px)`;
  };
  useLayoutEffect(place);

  useEffect(() => {
    const move = (e: PointerEvent) => { pointer.x = e.clientX; pointer.y = e.clientY; place(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hideTip(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', hideTip, true);
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('wheel', hideTip, { capture: true, passive: true });
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', hideTip, true);
      window.removeEventListener('scroll', hideTip, true);
      window.removeEventListener('wheel', hideTip, true);
      window.removeEventListener('keydown', key);
    };
  }, []);

  if (!tip) return null;
  const words = describe(tip, t, state);
  return (
    <div ref={ref} id="tip" className="tip" role="tooltip">
      <strong>{words.name}</strong>
      <p>{words.text}</p>
      {words.rows && <dl>{words.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={isReading(v) ? 'num' : undefined}>{v}</dd></div>)}</dl>}
      {words.more && <small>{words.more}</small>}
    </div>
  );
}
