// ── Scene root: canvas, camera framing, controls, motion policy ───────────
// Composition rules (Pass 1):
//   • narrow perspective camera (32° FOV) — near-ortho stability, but keeps
//     the depth cue that makes the attached nodes readable;
//   • framing is COMPUTED from the network bounds and the live container
//     aspect, never hardcoded, so 0.93:1 → 1.64:1 all frame safely;
//   • pan disabled (in a ~650px canvas, panning loses the model);
//   • orbit limited, damped, and NEVER auto-rotating.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box3, Fog, MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { SCENE_TOKENS } from '../ui/tokens';
import { TwinScene } from './TwinScene';
import { ARTERY_Z, BATTERY_X, ESTATE_X } from './network';

const FOV = 26;

/** Pixels of the canvas covered by floating panels, per side. */
export interface Insets { x: number; top: number; bottom: number }
const NO_INSETS: Insets = { x: 0, top: 0, bottom: 0 };

/** Analytic bounds of the network (stable — no traversal, no first-frame pop). */
const BOUNDS = new Box3(
  new Vector3(BATTERY_X - 0.6, 0, ARTERY_Z[0] - 0.8),
  new Vector3(ESTATE_X + 0.7, 1.9, ARTERY_Z[2] + 0.4),
);
const CENTER = BOUNDS.getCenter(new Vector3());
/** The eight corners, used for a TIGHT fit. A bounding-sphere fit badly
 *  over-estimates for geometry this elongated and leaves the twin small. */
const CORNERS: Vector3[] = (() => {
  const min = BOUNDS.min;
  const max = BOUNDS.max;
  const pts: Vector3[] = [];
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y])
      for (const z of [min.z, max.z]) pts.push(new Vector3(x, y, z).sub(CENTER));
  return pts;
})();

/** Seen from the south-west: both cut faces of the ground are then behind the
 *  network, and the spur visibly runs into the street the estate stands on. */
function orientationFor(_aspect: number) {
  return { azimuth: -33, elevation: 29 };
}

const _right = new Vector3();
const _up = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

/**
 * Tight fit: project every bounding-box corner onto the camera basis for the
 * given view direction and solve for the distance at which all of them clear
 * both frustum axes. Works identically at 0.93:1 and 1.64:1 — the framing is
 * derived from the geometry and the live aspect, never hardcoded.
 */
function fitDistance(aspect: number, dir: Vector3) {
  const vFov = MathUtils.degToRad(FOV);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.0001, aspect));
  const tanV = Math.tan(vFov / 2);
  const tanH = Math.tan(hFov / 2);

  _right.crossVectors(WORLD_UP, dir).normalize();
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  _up.crossVectors(dir, _right).normalize();

  let dist = 0;
  for (const c of CORNERS) {
    const x = Math.abs(c.dot(_right));
    const y = Math.abs(c.dot(_up));
    const d = c.dot(dir); // + = toward the camera
    dist = Math.max(dist, x / tanH + d, y / tanV + d);
  }
  return dist * 1.06; // ≈12–16px of visual safe padding
}

function directionFor(azimuthDeg: number, elevationDeg: number) {
  const az = MathUtils.degToRad(azimuthDeg);
  const el = MathUtils.degToRad(elevationDeg);
  return new Vector3(
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
    Math.cos(el) * Math.cos(az),
  ).normalize();
}

/** Pure framing surface, exported so the fit can be verified directly against
 *  the shipped implementation (no duplicated maths in tests). */
export const __framing = { FOV, BOUNDS, CENTER, CORNERS, fitDistance, orientationFor, directionFor };

/** Must be rendered AFTER <OrbitControls>: refs attach in tree order, so any
 *  earlier and `controls.current` is still null here on mount, leaving the
 *  orbit target at the origin and the zoom limits unset until a resize. */
function CameraRig({
  controls,
  interactive,
  insets,
}: {
  insets: Insets;
  controls: React.MutableRefObject<any>;
  interactive: boolean;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const framed = useRef(false);

  useLayoutEffect(() => {
    // Fit to the part of the canvas the panels leave free, then widen the
    // view so that part lands in the middle and the ground runs under them.
    const freeW = Math.max(200, width - insets.x * 2);
    const freeH = Math.max(200, height - insets.top - insets.bottom);
    const aspect = freeW / freeH;

    // First frame uses the aspect-appropriate orientation; later resizes keep
    // whatever angle the operator has orbited to and only correct distance.
    const dir = framed.current
      ? camera.position.clone().sub(CENTER).normalize()
      : (() => {
          const { azimuth, elevation } = orientationFor(aspect);
          return directionFor(azimuth, elevation);
        })();

    const dist = fitDistance(aspect, dir) * (height / freeH) * 0.86;
    camera.position.copy(CENTER).addScaledVector(dir, dist);
    framed.current = true;
    // Haze scales with the framing, so small windows are not washed out.
    if (scene.fog instanceof Fog) {
      scene.fog.near = dist * 1.05;
      scene.fog.far = dist * 2.3;
    }

    camera.fov = FOV;
    camera.near = 0.1;
    camera.far = dist * 6;
    camera.setViewOffset(width, height, 0, (insets.bottom - insets.top) / 2 - freeH * 0.045, width, height);
    camera.lookAt(CENTER);

    if (controls.current) {
      controls.current.target.copy(CENTER);
      controls.current.minDistance = dist * 0.5;
      controls.current.maxDistance = dist * 1.35;
      controls.current.update();
    }
    // `interactive` remounts the controls, so they need their target and limits
    // again; it also returns an inert plate to a full, unzoomed framing.
  }, [camera, width, height, controls, interactive, insets, scene]);

  return null;
}

/** Pauses rendering when the tab is hidden — an idle twin should cost nothing. */
function useDocumentVisible() {
  const [visible, setVisible] = useState(
    typeof document === 'undefined' ? true : !document.hidden,
  );
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  return reduced;
}

/** Reports the first drawn frame, and freezes the shadow map after a few. */
function FirstFrame({ onReady }: { onReady?: () => void }) {
  const gl = useThree((s) => s.gl);
  const n = useRef(0);
  useFrame(() => {
    n.current += 1;
    if (n.current === 2) onReady?.();
    if (n.current === 10) gl.shadowMap.autoUpdate = false;
  });
  return null;
}

/** Keeps damped orbit responsive without a permanent render loop cost. */
function ControlsTick({ controls }: { controls: React.MutableRefObject<any> }) {
  // Priority −1: settle the camera before LabelLayer projects from it.
  useFrame(() => controls.current?.update(), -1);
  return null;
}

/**
 * `interactive={false}` makes the plate an inert exhibit: no orbit controls (so
 * a touch drag scrolls the page), no raycasting or picking, still route collars
 * instead of travelling bands, and DPR 1. Selection made elsewhere still shows.
 */
const PIXEL_BUDGET = 2_300_000;
function dprForWindow() {
  const { innerWidth: w, innerHeight: h } = window;
  if (w < 1024) return 1.25;
  return Math.max(1, Math.min(1.75, Math.sqrt(PIXEL_BUDGET / (w * h))));
}

export function TwinCanvas({
  interactive = true,
  insets = NO_INSETS,
  onReady,
}: { interactive?: boolean; insets?: Insets; onReady?: () => void } = {}) {
  const controls = useRef<any>(null);
  const visible = useDocumentVisible();
  const reducedMotion = usePrefersReducedMotion();

  // Integrated GPUs are the realistic target and cost scales with pixels drawn.
  // On desktop the canvas is the whole window, so cap the buffer itself.
  const [dprCap, setDprCap] = useState(dprForWindow);
  useEffect(() => {
    const on = () => setDprCap(dprForWindow());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const defaultAzimuth = MathUtils.degToRad(orientationFor(1).azimuth);

  return (
    <Canvas
      shadows="percentage"
      flat
      camera={{ fov: FOV, position: [-8, 8, 12] }}
      dpr={interactive ? [1, dprCap] : 1}
      frameloop={visible ? 'always' : 'never'}
      // `default` (not `high-performance`): on dual-GPU Macs the latter forces
      // the discrete card. With no post-processing
      // the integrated GPU copes, and stays cooler and cheaper on memory.
      gl={{ antialias: true, powerPreference: 'default' }}
    >
      {/* Must equal tokens.plate, or a seam appears against the header/legend rows. */}
      <color attach="background" args={[SCENE_TOKENS.plate]} />

      <fog attach="fog" args={[SCENE_TOKENS.plate, 24, 50]} />

      {/* Daylight: soft sky plus one sun. The sun's shadow is rendered once and
          kept, because nothing that casts one ever moves. */}
      <hemisphereLight args={['#FFFFFF', '#CFC8BC', 2.0]} />
      <directionalLight
        position={[-7, 12, 6]}
        intensity={1.9}
        color="#FFF6E8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={11}
        shadow-camera-bottom={-9}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={5}
      />

      <TwinScene reducedMotion={reducedMotion} interactive={interactive} insetX={insets.x} />

      {interactive && (
        <>
          <OrbitControls
            ref={controls}
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            autoRotate={false}
            minPolarAngle={MathUtils.degToRad(30)}
            maxPolarAngle={MathUtils.degToRad(72)}
            minAzimuthAngle={defaultAzimuth - MathUtils.degToRad(42)}
            maxAzimuthAngle={defaultAzimuth + MathUtils.degToRad(42)}
          />
          <ControlsTick controls={controls} />
        </>
      )}
      <CameraRig controls={controls} interactive={interactive} insets={insets} />
      <FirstFrame onReady={onReady} />
    </Canvas>
  );
}
