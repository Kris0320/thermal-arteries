// ── Scene isolation boundary ──────────────────────────────────────────────
// The 3D twin is the one part of the app that depends on GPU state outside our
// control. Without a boundary, a WebGL failure inside <Canvas> throws during
// commit and React unmounts the WHOLE root — taking all eleven dashboard
// modules with it, so an operator sees a blank page instead of live data.
//
// This boundary scopes that failure to the ScenePlate's canvas row. Panels,
// controls and history stay live and usable.
//
// Note on coverage: error boundaries catch errors thrown during render and in
// lifecycle/effect commits — which is where three.js raises a failed context.
// A context LOST later (a `webglcontextlost` event) is not a thrown error and
// is not covered here; that belongs to the scene workstream.
import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Factual capability probe, used only to word the fallback correctly. */
function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
}

function SceneFallback({ onRetry }: { onRetry: () => void }) {
  const noWebgl = !webglAvailable();
  return (
    <div className="scene-fallback" role="status">
      <p className="scene-fallback__title">The 3D model could not load</p>
      <p className="scene-fallback__reason">
        {noWebgl
          ? 'This browser has 3D graphics (WebGL) turned off or unavailable.'
          : 'Something went wrong while starting it.'}
      </p>
      <p className="scene-fallback__note">The rest of the dashboard still works.</p>
      <button type="button" className="btn" onClick={onRetry}>Try again</button>
    </div>
  );
}

interface SceneBoundaryState {
  error: Error | null;
}

export class SceneBoundary extends Component<{ children: ReactNode }, SceneBoundaryState> {
  state: SceneBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): SceneBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the real cause reachable in the console — visitors only
    // see a plain message.
    console.error('[SceneBoundary] the subsurface twin failed to start:', error, info.componentStack);
  }

  private retry = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return <SceneFallback onRetry={this.retry} />;
    }
    return this.props.children;
  }
}
