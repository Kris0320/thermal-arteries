// ── The tip: what this is, what it is for, and one reading ────────────────
// One element for the model and the panels. It never takes the pointer.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useCopy, type Copy } from '../i18n';
import { seasonForQuarter, selectHeatDestination } from '../state/selectors';
import { useTwin, type Quarter, type TwinState } from '../state/twinStore';
import { isReading } from '../ui/numbers';
import { hideTip, pointer, useTip, type Tip } from './tips';

interface Words { name: string; text: string; rows?: [string, string][]; more?: string }

function describe({ id, depthM }: Tip, t: Copy, s: TwinState): Words {
  const { parts: p, readings } = t.tips, c = t.places, goingTo = selectHeatDestination(s);
  const degrees = (n: number) => `${n.toFixed(1)}°C`, percent = (n: number) => `${Math.round(n)}%`;
  const shaft = (where: 'farms' | 'estate' | 'battery', words: [string, string]): Words =>
    ({ name: words[0], text: words[1], rows: [[p.state, goingTo === where ? p.inUse : p.idle]] });
  switch (id) {
    case 'revenue': case 'temperature': case 'comfort': case 'reserves':
      return { name: t.metrics[id], text: readings[id] };
    case 'q1': case 'q2': case 'q3': case 'q4': {
      const q = Number(id[1]) as Quarter, when = q < s.quarter ? 'past' : q === s.quarter ? 'now' : 'next';
      return { name: `Q${q} · ${t.seasons[seasonForQuarter(q)]}`, text: `${t.time.year(s.fiscalYear)} · ${t.time.when[when]}` };
    }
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
/** On a phone: under the title, above the sheet. */
function placeNarrow(w: number, h: number, by?: DOMRect) {
  const at = by ? { x: by.left + by.width / 2, top: by.top, bottom: by.bottom } : { x: pointer.x, top: pointer.y - 14, bottom: pointer.y + 14 };
  const sheet = document.querySelector('.sheet')?.getBoundingClientRect().top ?? window.innerHeight;
  const floor = at.top > sheet ? window.innerHeight : sheet;
  const x = Math.min(window.innerWidth - EDGE - w, Math.max(EDGE, at.x - w / 2));
  const above = at.top - 10 - h, below = at.bottom + 10;
  return { x, y: above >= 60 ? above : below + h <= floor - EDGE ? below : Math.max(EDGE, above) };
}

export function HoverTip({ narrow }: { narrow: boolean }) {
  const tip = useTip((s) => s.tip);
  const t = useCopy();
  const state = useTwin();
  const ref = useRef<HTMLDivElement>(null);

  const place = () => {
    const el = ref.current, tip = useTip.getState().tip, by = tip?.by;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, { innerWidth: vw, innerHeight: vh } = window;
    if (narrow) {
      const p = placeNarrow(w, h, by);
      el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
      return;
    }
    // Right of the pointer and below it; on the other side where there is no room.
    let x = by ? by.right + 8 : pointer.x + GAP, y = by ? by.top - 10 : pointer.y + GAP;
    if (x + w > vw - EDGE) x = by ? Math.max(EDGE, by.left - 8 - w) : pointer.x - GAP - w;
    if (by && /^q\d$/.test(tip!.id)) { x = by.left + (by.width - w) / 2; y = by.top - 8 - h; } // centred over its stretch of the bar
    else if (by && x < by.right) y = by.bottom + 8; // no room beside it: underneath
    if (y + h > vh - EDGE) y = by ? vh - EDGE - h : pointer.y - GAP - h;
    el.style.transform = `translate(${Math.round(Math.max(EDGE, x))}px, ${Math.round(Math.max(EDGE, y))}px)`;
  };
  useLayoutEffect(place);

  useEffect(() => {
    const read = (e: PointerEvent) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.touch = e.pointerType === 'touch'; };
    const down = (e: PointerEvent) => { read(e); hideTip(); };
    // A tip opened by a finger stays where it was tapped.
    const move = (e: PointerEvent) => { if (e.pointerType === 'touch') return; read(e); place(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hideTip(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('scroll', hideTip, true);
    window.addEventListener('wheel', hideTip, { capture: true, passive: true });
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('scroll', hideTip, true);
      window.removeEventListener('wheel', hideTip, true);
      window.removeEventListener('keydown', key);
    };
  }, [narrow]);

  if (!tip) return null;
  const words = describe(tip, t, state);
  return (
    <div ref={ref} id="tip" className="tip" role="tooltip">
      {/* Scaled inside, so that the box itself is measured in window pixels. */}
      <div>
        <strong>{words.name}</strong>
        <p>{words.text}</p>
        {words.rows && <dl>{words.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={isReading(v) ? 'num' : undefined}>{v}</dd></div>)}</dl>}
        {words.more && !narrow && !pointer.touch && <small>{words.more}</small>}
      </div>
    </div>
  );
}
