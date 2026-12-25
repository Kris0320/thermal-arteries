import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useCopy, useLang } from './i18n';
import { HoverTip } from './scene/HoverTip';
import { SceneBoundary } from './ui/SceneBoundary';
import { AssetDock, Directives, EstateFeed, Metrics, MobileSheet, MobileTop, OperationalHistory, Timeline, TopBar, ViewControls } from './panels';
import type { Insets } from './scene/TwinCanvas';
import { useNarrow } from './ui/useSheet';

// The 3D bundle is by far the heaviest part; the panels should not wait for it.
const TwinCanvas = lazy(() => import('./scene/TwinCanvas').then((m) => ({ default: m.TwinCanvas })));

/** How much of the full-bleed canvas the floating panels cover, per tier.
 *  Keep in step with the widths in index.css. */
const PHONE_TOP = 60, PHONE_TOOLS = 40;
function useInsets(narrow: boolean, sheet: number): Insets {
  const [wide, setWide] = useState(() => window.innerWidth >= 1280);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 1280);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return useMemo(
    () => (narrow ? { x: 0, top: PHONE_TOP, bottom: sheet + PHONE_TOOLS } : { x: wide ? 322 : 262, top: 60, bottom: 110 }),
    [narrow, wide, sheet],
  );
}

/** The model fills the window; everything else floats over it. */
export default function App() {
  const narrow = useNarrow();
  const [sheet, setSheet] = useState(() => Math.round(window.innerHeight * 0.52));
  const insets = useInsets(narrow, sheet);
  const t = useCopy();
  const lang = useLang((s) => s.lang);
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t.title;
  }, [lang, t]);
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onExpand = () => setExpanded((v) => !v);
  return (
    <div className="app">
      {narrow ? <MobileTop /> : <TopBar />}
      {!narrow && (
        <div className="side side--left">
          <Metrics />
          <OperationalHistory />
        </div>
      )}
      <main className="scene" aria-label={t.scene.label} data-ready={ready || undefined}>
        <SceneBoundary>
          <Suspense fallback={null}>
            <TwinCanvas expanded={expanded} insets={insets} onReady={onReady} />
          </Suspense>
          {!ready && <p className="scene__loading" role="status">{t.scene.loading}</p>}
        </SceneBoundary>
      </main>
      {narrow ? <MobileSheet expanded={expanded} onExpand={onExpand} onCover={setSheet} /> : (
        <>
          <div className="side side--right">
            <Directives />
            <EstateFeed />
          </div>
          <AssetDock expanded={expanded} onExpand={onExpand} />
          <Timeline />
          <ViewControls />
          <a className="credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap contributors
          </a>
        </>
      )}
      <HoverTip narrow={narrow} />
    </div>
  );
}
