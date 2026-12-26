// ── Phones and tablets: the model fills the screen, a sheet holds the rest ─
import { ChevronUp, Ellipsis, Info, Layers, Maximize, Palette, RotateCcw, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCopy, useLang } from '../i18n';
import { view } from '../scene/view';
import { useTwin } from '../state/twinStore';
import { thermalCss } from '../ui/heat';
import { NEXT_LEVEL } from '../ui/sheet';
import { useSheet } from '../ui/useSheet';
import { AssetDock } from './AssetDock';
import { DesignRules } from './DesignRules';
import { Directives } from './Directives';
import { changeBetween, readingsOf, useGuide } from './guide';
import { Metrics, useOutlook } from './Metrics';
import { OperationalHistory } from './OperationalHistory';
import { Brand } from './Brand';
import { Timeline } from './Timeline';
import { About } from './TopBar';

const TABS = ['goals', 'status', 'history'] as const;
type Tab = (typeof TABS)[number];

export function MobileTop() {
  const t = useCopy();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const reset = useTwin((s) => s.reset);
  const [open, setOpen] = useState<'menu' | 'about' | 'rules' | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open !== 'menu') return;
    menu.current?.querySelector('button')?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); button.current?.focus(); } };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key); };
  }, [open]);

  const items = [
    { icon: Maximize, name: t.view.home, run: () => { view.command = 'home'; setOpen(null); } },
    { icon: RotateCcw, name: t.actions.reset, run: () => { reset(); setOpen(null); } },
    { icon: Palette, name: t.actions.rules, run: () => setOpen('rules') },
    { icon: Info, name: t.actions.about, run: () => setOpen('about') },
  ];
  return (
    <header className="m-top">
      <Brand />
      <button type="button" className="icon-btn btn--float" lang={lang === 'en' ? 'zh-CN' : 'en'} title={t.switchLanguage} aria-label={t.switchLanguage} onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}>
        {lang === 'en' ? '中文' : 'EN'}
      </button>
      <button ref={button} type="button" className="icon-btn btn--float" aria-label={t.phone.more} aria-expanded={open === 'menu'} onClick={() => setOpen(open === 'menu' ? null : 'menu')}>
        <Ellipsis size={20} />
      </button>
      {open === 'menu' && (
        <div ref={menu} className="m-menu panel">
          {items.map((i) => <button key={i.name} type="button" onClick={i.run}><i.icon size={18} aria-hidden="true" /> {i.name}</button>)}
        </div>
      )}
      <DesignRules open={open === 'rules'} onClose={() => setOpen(null)} />
      {open === 'about' && <About onClose={() => setOpen(null)} />}
    </header>
  );
}

/** Three readings that stay in view; each opens the tab with the full ones. */
function Readings({ onOpen }: { onOpen: () => void }) {
  const t = useCopy();
  const temp = useTwin((s) => s.ambientTempC);
  const comfort = useTwin((s) => s.passengerComfortPct);
  const reserves = useTwin((s) => s.energyReservesPct);
  const shedding = useTwin((s) => s.gridStatus) === 'load_shedding';
  const at = useGuide((s) => s.at), was = useGuide((s) => s.was), ahead = useOutlook();
  const moved = at === 3 && was ? changeBetween(was, readingsOf(useTwin.getState())) : null;
  const coming = at === 2 && ahead ? { temperature: `→ ${ahead.temperature.toFixed(1)}`, comfort: `→ ${Math.round(ahead.comfort)}`, reserves: `→ ${Math.round(ahead.reserves)}` } : null;
  const items = [
    { id: 'temperature', value: `${temp.toFixed(1)}°C`, colour: thermalCss(temp) },
    { id: 'comfort', value: `${Math.round(comfort)}%`, colour: comfort >= 50 ? 'var(--c-good)' : undefined },
    { id: 'reserves', value: `${Math.round(reserves)}%`, colour: shedding ? 'var(--c-alert)' : undefined },
  ] as const;
  return (
    <div className="m-readings">
      {items.map((i) => (
        <button key={i.id} type="button" onClick={onOpen}>
          <small>{i.id === 'reserves' && shedding && <TriangleAlert size={12} aria-label={t.metrics.shedding} />}{t.phone.short[i.id]}</small>
          <span className="num" style={{ color: i.colour }}>{i.value}{(moved || coming) && <em>{(moved ?? coming)![i.id]}</em>}</span>
        </button>
      ))}
    </div>
  );
}

export function MobileSheet({ expanded, onExpand, onCover }: { expanded: boolean; onExpand: () => void; onCover: (px: number) => void }) {
  const t = useCopy();
  const { level, setLevel, raise, lower, headRef, dragging, height, covers } = useSheet();
  const [tab, setTab] = useState<Tab>('goals');
  const body = useRef<HTMLDivElement>(null);
  const picked = useTwin((s) => s.selectedAssetId);

  useEffect(() => onCover(covers), [covers, onCover]);
  // A place picked in the sheet has to be seen on the model.
  useEffect(() => { if (picked) lower(); }, [picked, lower]);

  const show = (next: Tab) => { setTab(next); raise(); body.current?.scrollTo(0, 0); };
  return (
    <>
      <div className="m-tools" style={{ bottom: covers }}>
        <button type="button" className="btn btn--float" aria-pressed={expanded} aria-label={expanded ? t.dock.close : t.dock.open} onClick={onExpand}>
          <Layers size={16} aria-hidden="true" /> {expanded ? t.phone.closeLayers : t.phone.openLayers}
        </button>
        <p className="key key--flow"><i aria-hidden="true" /><span>{t.dock.flow}</span></p>
        <p className="key" aria-label={t.dock.scale}><span>{t.dock.cooler}</span><i aria-hidden="true" /><span>{t.dock.warmer}</span></p>
        {expanded && <p className="m-scale" role="status">{t.dock.enlarged}</p>}
      </div>
      <section className="sheet" data-level={level} data-dragging={dragging || undefined} style={{ height }} aria-label={t.phone.controls}>
        <div className="sheet__head" ref={headRef}>
          <button type="button" className="sheet__handle" aria-expanded={level !== 'peek'} aria-label={level === 'full' ? t.phone.lower : t.phone.raise} onClick={() => setLevel(NEXT_LEVEL[level])}>
            <ChevronUp size={18} aria-hidden="true" />
          </button>
          <Timeline next={tab !== 'goals' || level === 'peek'} />
          <Readings onOpen={() => show('status')} />
          <div className="m-tabs" role="tablist" aria-label={t.phone.controls}>
            {TABS.map((id, i) => (
              <button
                key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="sheet-body" tabIndex={tab === id ? 0 : -1}
                onClick={() => show(id)}
                onKeyDown={(e) => {
                  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
                  if (!step) return;
                  const next = TABS[(i + step + TABS.length) % TABS.length];
                  show(next);
                  document.getElementById(`tab-${next}`)?.focus();
                }}
              >{t.phone.tabs[id]}</button>
            ))}
          </div>
        </div>
        <div className="sheet__body" id="sheet-body" role="tabpanel" aria-labelledby={`tab-${tab}`} ref={body}>
          {tab === 'goals' && <Directives />}
          {tab === 'status' && <><Metrics /><AssetDock expanded={expanded} onExpand={onExpand} /></>}
          {tab === 'history' && <OperationalHistory />}
        </div>
      </section>
    </>
  );
}
