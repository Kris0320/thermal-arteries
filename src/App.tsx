import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useCopy, useLang } from './i18n';
import { HoverTip } from './scene/HoverTip';
import { SceneBoundary } from './ui/SceneBoundary';
import { AssetDock, Directives, Intro, Metrics, MobileSheet, MobileTop, OperationalHistory, Side, Timeline, TimeZone, TopBar, ViewControls } from './panels';
import type { SideName } from './panels/Side';
import type { Insets } from './scene/TwinCanvas';
import { useNarrow } from './ui/useSheet';
import { useStage, type Stage } from './ui/useStage';

// The 3D bundle is by far the heaviest part; the panels should not wait for it.
const TwinCanvas = lazy(() => import('./scene/TwinCanvas').then((m) => ({ default: m.TwinCanvas })));

/** How much of the full-bleed canvas the floating panels cover, per tier.
 *  Keep in step with the widths in index.css. */
const PHONE_TOP = 60, PHONE_TOOLS = 40;
function useInsets(narrow: boolean, sheet: number, open: Record<SideName, boolean>, { wide, zone, k }: Stage): Insets {
  return useMemo(
    () => {
      if (narrow) return { x: 0, top: PHONE_TOP, bottom: sheet + PHONE_TOOLS };
      const x = (wide ? 322 : 262) * k;
      // The framing stays when a side is put away, so the view does not jump; only the labels get the room.
      // With the time zone the ground around the model is dark, so the model can stand closer and lower.
      return { x, top: 60 * k, bottom: 110 * k, tight: zone, scale: k, sides: { left: open.left ? x : 0, right: open.right ? x : 0 } };
    },
    [narrow, wide, zone, k, sheet, open],
  );
}

/** The model fills the window; everything else floats over it. */
export default function App() {
  const narrow = useNarrow();
  const stage = useStage();
  const [sheet, setSheet] = useState(() => Math.round(window.innerHeight * 0.52));
  const [open, setOpen] = useState({ left: true, right: true });
  const insets = useInsets(narrow, sheet, open, stage);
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
    <div className="app" data-zone={(!narrow && stage.zone) || undefined} style={{ '--k': narrow ? 1 : stage.k } as CSSProperties}>
      {narrow ? <MobileTop /> : <TopBar />}
      {!narrow && (
        <Side side="left" open={open.left} onOpen={(left) => setOpen((o) => ({ ...o, left }))}>
          <Directives />
        </Side>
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
          <Side side="right" open={open.right} onOpen={(right) => setOpen((o) => ({ ...o, right }))}>
            <Metrics />
            <OperationalHistory />
          </Side>
          <AssetDock expanded={expanded} onExpand={onExpand} />
          {stage.zone ? <TimeZone next={!open.left} /> : <Timeline next={!open.left} />}
          <Intro />
          <ViewControls />
        </>
      )}
      <HoverTip narrow={narrow} />
    </div>
  );
}
