import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useCopy, useLang } from './i18n';
import { HoverTip } from './scene/HoverTip';
import { SceneBoundary } from './ui/SceneBoundary';
import { AssetDock, Directives, EstateFeed, Metrics, OperationalHistory, TopBar, ViewControls } from './panels';

// The 3D bundle is by far the heaviest part; the panels should not wait for it.
const TwinCanvas = lazy(() => import('./scene/TwinCanvas').then((m) => ({ default: m.TwinCanvas })));

/** How much of the full-bleed canvas the floating panels cover, per tier.
 *  Keep in step with the widths in index.css. */
function insetsFor(w: number) {
  if (w < 1024) return { x: 0, top: 0, bottom: 0 };
  return { x: w < 1280 ? 262 : 322, top: 84, bottom: 66 };
}

function useInsets() {
  const [insets, setInsets] = useState(() => insetsFor(window.innerWidth));
  useEffect(() => {
    const on = () => setInsets((p) => {
      const n = insetsFor(window.innerWidth);
      return n.x === p.x && n.top === p.top ? p : n;
    });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return insets;
}

/** The model fills the window; everything else floats over it. */
export default function App() {
  const insets = useInsets();
  const t = useCopy();
  const lang = useLang((s) => s.lang);
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t.title;
  }, [lang, t]);
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  return (
    <div className="app">
      <TopBar />
      <div className="side side--left">
        <Metrics />
        <OperationalHistory />
      </div>
      <main className="scene" aria-label={t.scene.label} data-ready={ready || undefined}>
        <SceneBoundary>
          <Suspense fallback={null}>
            <TwinCanvas expanded={expanded} insets={insets} onReady={onReady} />
          </Suspense>
          {!ready && <p className="scene__loading" role="status">{t.scene.loading}</p>}
        </SceneBoundary>
      </main>
      <div className="side side--right">
        <Directives />
        <EstateFeed />
      </div>
      <AssetDock expanded={expanded} onExpand={() => setExpanded((v) => !v)} />
      <ViewControls />
      <a className="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap contributors
      </a>
      <HoverTip />
    </div>
  );
}
