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
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box3, MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { SCENE_TOKENS } from '../ui/tokens';
import { TwinScene } from './TwinScene';
import { ARTERY_Z, BATTERY_X, ESTATE_X } from './network';

const FOV = 32;


/** Analytic bounds of the network (stable — no traversal, no first-frame pop). */
const BOUNDS = new Box3(
  new Vector3(BATTERY_X - 0.55, -0.05, ARTERY_Z[0] - 0.55),
  new Vector3(ESTATE_X + 0.75, 1.55, ARTERY_Z[2] + 0.55),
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

/** Aspect-aware default orientation: near-square canvases read better from a
 *  higher, more diagonal view; wide/short ones from a lower, flatter one. */
function orientationFor(aspect: number) {
  if (aspect < 1.15) return { azimuth: 45, elevation: 36 };
  if (aspect <= 1.45) return { azimuth: 35, elevation: 28 };
  return { azimuth: 30, elevation: 21 };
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
}: {
  controls: React.MutableRefObject<any>;
  interactive: boolean;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const framed = useRef(false);

  useLayoutEffect(() => {
    const aspect = width / Math.max(1, height);

    // First frame uses the aspect-appropriate orientation; later resizes keep
    // whatever angle the operator has orbited to and only correct distance.
    const dir = framed.current
      ? camera.position.clone().sub(CENTER).normalize()
      : (() => {
          const { azimuth, elevation } = orientationFor(aspect);
          return directionFor(azimuth, elevation);
        })();

    const dist = fitDistance(aspect, dir);
    camera.position.copy(CENTER).addScaledVector(dir, dist);
    framed.current = true;

    camera.fov = FOV;
    camera.near = 0.1;
    camera.far = dist * 6;
    camera.updateProjectionMatrix();
    camera.lookAt(CENTER);

    if (controls.current) {
      controls.current.target.copy(CENTER);
      controls.current.minDistance = dist * 0.55;
      controls.current.maxDistance = dist * 1.8;
      controls.current.update();
    }
    // `interactive` remounts the controls, so they need their target and limits
    // again; it also returns an inert plate to a full, unzoomed framing.
  }, [camera, width, height, controls, interactive]);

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
export function TwinCanvas({ interactive = true }: { interactive?: boolean } = {}) {
  const controls = useRef<any>(null);
  const visible = useDocumentVisible();
  const reducedMotion = usePrefersReducedMotion();

  // Integrated GPUs are the realistic target, and total cost scales with
  // canvasArea × dpr² — so the ceiling DROPS on the widest layouts, where the
  // canvas is largest. Measured on Intel UHD 630 at 2048: DPR 1.75 gave a
  // 3.77Mpx buffer at ~47fps; 1.5 brings that to ~2.8Mpx.
  const dprCap = useMemo(() => {
    if (typeof window === 'undefined') return 1.5;
    const w = window.innerWidth;
    if (w < 700) return 1.25; // small canvas, keep text crisp cheaply
    if (w < 1600) return 1.75;
    return 1.5; // widest layouts: biggest canvas, so cap harder
  }, []);

  const defaultAzimuth = MathUtils.degToRad(45);

  return (
    <Canvas
      camera={{ fov: FOV, position: [7, 5, 8] }}
      dpr={interactive ? [1, dprCap] : 1}
      frameloop={visible ? 'always' : 'never'}
      // `default` (not `high-performance`): on dual-GPU Macs the latter forces
      // the discrete card. This scene is ~40 meshes with no post-processing, so
      // the integrated GPU is ample and stays cooler and cheaper on memory.
      gl={{ antialias: true, powerPreference: 'default' }}
    >
      {/* Must equal tokens.plate, or a seam appears against the header/legend rows. */}
      <color attach="background" args={[SCENE_TOKENS.plate]} />

      {/* Ambient lowered from 0.62 → 0.44 so form reads through shading rather
          than flat fill; key raised, plus a low rim for edge separation. */}
      <ambientLight intensity={0.44} />
      <directionalLight position={[6, 9, 5]} intensity={1.18} />
      <directionalLight position={[-7, 4, -5]} intensity={0.3} />
      <directionalLight position={[-2, 3.5, -8]} intensity={0.22} />

      <TwinScene reducedMotion={reducedMotion} interactive={interactive} />

      {interactive && (
        <>
          <OrbitControls
            ref={controls}
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            autoRotate={false}
            minPolarAngle={MathUtils.degToRad(15)}
            maxPolarAngle={MathUtils.degToRad(68)}
            minAzimuthAngle={defaultAzimuth - MathUtils.degToRad(80)}
            maxAzimuthAngle={defaultAzimuth + MathUtils.degToRad(80)}
          />
          <ControlsTick controls={controls} />
        </>
      )}
      <CameraRig controls={controls} interactive={interactive} />
    </Canvas>
  );
}
