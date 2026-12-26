// ── Scene root: canvas, camera framing, controls, motion policy ───────────
// Composition rules (Pass 1):
//   • narrow perspective camera (32° FOV) — near-ortho stability, but keeps
//     the depth cue that makes the attached nodes readable;
//   • framing is COMPUTED from the network bounds and the live container
//     aspect, never hardcoded, so 0.93:1 → 1.64:1 all frame safely;
//   • pan disabled (in a ~650px canvas, panning loses the model);
//   • orbit limited, damped, and NEVER auto-rotating.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box3, MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three';
import { SCENE_TOKENS } from '../ui/tokens';
import { Bloom } from './Bloom';
import type { Sides } from './labelLayout';
import { TwinScene } from './TwinScene';
import { BLOCK, FLOOR_Y, STREET_Y } from './network';
import { layers, lift } from './layers';
import { view } from './view';

const FOV = 36;

/** Pixels of the canvas covered by floating panels, per side. */
/** `x` frames the model; `sides` is what the panels cover now, if one of them is put away. */
export interface Insets { x: number; top: number; bottom: number; sides?: Sides; /** A slightly closer, lower framing. */ tight?: boolean; /** Size of the interface: 1, or more on a wall display. */ scale?: number }
const NO_INSETS: Insets = { x: 0, top: 0, bottom: 0 };

/** What must stay in frame, for a given opening of the block. */
function boundsAt(open: number) {
  return new Box3(
    new Vector3(BLOCK.x0, FLOOR_Y, BLOCK.z0),
    new Vector3(BLOCK.x1, STREET_Y + 2.3 + lift('surface', open), BLOCK.z1),
  );
}
/** The eight corners round the centre, used for a TIGHT fit. A bounding-sphere
 *  fit badly over-estimates for geometry this elongated. */
function cornersOf(b: Box3, center: Vector3) {
  return Array.from({ length: 8 }, (_, i) => new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(center));
}

/** From the south-west. Closed, low enough to see the far tunnel under the street, with
 *  the skyline behind; open, higher, so that each plate shows its top. */
const AZIMUTH = -31;
const elevationAt = (open: number) => 8.5 + 14.5 * open;

const _right = new Vector3();
const _up = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

/**
 * Tight fit: project every bounding-box corner onto the camera basis for the
 * given view direction and solve for the distance at which all of them clear
 * both frustum axes. Works identically at 0.93:1 and 1.64:1 — the framing is
 * derived from the geometry and the live aspect, never hardcoded.
 */
function fitDistance(aspect: number, dir: Vector3, corners: Vector3[]) {
  const vFov = MathUtils.degToRad(FOV);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.0001, aspect));
  const tanV = Math.tan(vFov / 2);
  const tanH = Math.tan(hFov / 2);

  _right.crossVectors(WORLD_UP, dir).normalize();
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  _up.crossVectors(dir, _right).normalize();

  let dist = 0;
  for (const c of corners) {
    const x = Math.abs(c.dot(_right));
    const y = Math.abs(c.dot(_up));
    const d = c.dot(dir); // + = toward the camera
    dist = Math.max(dist, x / tanH + d, y / tanV + d);
  }
  return dist * 1.06; // ≈12–16px of visual safe padding
}

/** Room for the layer names on a phone, in px. */
const NAMES_SHIFT = 22;

/** How far the view may tilt, in degrees from straight down. */
const POLAR = [58, 86] as const;

function directionFor(azimuthDeg: number, elevationDeg: number) {
  const az = MathUtils.degToRad(azimuthDeg);
  const el = MathUtils.degToRad(elevationDeg);
  return new Vector3(
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
    Math.cos(el) * Math.cos(az),
  ).normalize();
}

/** Must be rendered AFTER <OrbitControls>: refs attach in tree order, so any
 *  earlier and `controls.current` is still null here on mount, leaving the
 *  orbit target at the origin and the zoom limits unset until a resize. */
function CameraRig({
  controls,
  interactive,
  insets,
  instant,
}: {
  instant: boolean;
  insets: Insets;
  controls: React.MutableRefObject<any>;
  interactive: boolean;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  const framed = useRef(false);
  const seen = useRef(0);

  // The phone's sheet moves; `bottom` follows it, so the model glides clear of it.
  const bottom = useRef(insets.bottom);

  // Fit to the part of the canvas the panels leave free, then widen the view so
  // that part lands in the middle and the ground runs under the panels.
  const freeW = Math.max(200, width - insets.x * 2);
  const fit = (open: number, dir: Vector3) => {
    const freeH = Math.max(200, height - insets.top - bottom.current);
    const b = boundsAt(open);
    const center = b.getCenter(new Vector3());
    return { center, dist: fitDistance(freeW / freeH, dir, cornersOf(b, center)) * (height / freeH) * (insets.tight ? 0.94 : 0.98) * (1 + (freeW < 640 ? 0.28 : 0.1) * open) }; // room for the layer names
  };
  const limits = (dist: number) => {
    if (!controls.current) return;
    controls.current.minDistance = dist * 0.45;
    controls.current.maxDistance = dist * 1.2;
  };

  // On a phone the opened block moves right: the layer names stand on its left.
  const shift = () => camera.setViewOffset(width, height, freeW < 640 ? -NAMES_SHIFT * layers.open : 0, (bottom.current - insets.top) / 2 - (insets.tight ? 5 * (insets.scale ?? 1) : 0), width, height);
  useLayoutEffect(() => {
    bottom.current = insets.bottom;
    // First frame uses the default angle; later resizes keep whatever angle the
    // operator has orbited to and only correct distance.
    const { center } = fit(layers.open, directionFor(AZIMUTH, elevationAt(layers.open)));
    const dir = framed.current ? camera.position.clone().sub(center).normalize() : directionFor(AZIMUTH, elevationAt(layers.open));
    const { dist } = fit(layers.open, dir);
    camera.position.copy(center).addScaledVector(dir, dist);
    framed.current = true;
    seen.current = layers.open;
    camera.fov = FOV;
    camera.near = 1;
    camera.far = 900;
    shift();
    camera.lookAt(center);
    controls.current?.target.copy(center);
    limits(dist);
    controls.current?.update();
    // `interactive` remounts the controls, so they need their target and limits
    // again; it also returns an inert plate to a full, unzoomed framing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, width, height, controls, interactive, insets.x, insets.top, insets.tight]);

  // The sheet went up or down: same angle and zoom, in the new free space.
  useFrame((_, dt) => {
    if (bottom.current === insets.bottom) return;
    const target: Vector3 | undefined = controls.current?.target;
    if (!target) return;
    const off = camera.position.clone().sub(target), dir = off.clone().normalize();
    const before = fit(layers.open, dir).dist, left = insets.bottom - bottom.current;
    bottom.current = instant || Math.abs(left) < 1 ? insets.bottom : bottom.current + left * (1 - Math.exp(-Math.min(dt, 0.05) * 11));
    const { dist } = fit(layers.open, dir);
    limits(dist);
    camera.position.copy(target).addScaledVector(off, dist / before);
    shift();
  }, -2);

  // While the block opens, move by the difference between two framings, so the
  // operator's own angle and zoom are carried along.
  useFrame(() => {
    if (seen.current === layers.open) return;
    const target: Vector3 = controls.current?.target ?? fit(seen.current, camera.position).center;
    const off = new Spherical().setFromVector3(camera.position.clone().sub(target));
    const at = (open: number) => fit(open, directionFor(AZIMUTH, elevationAt(open)));
    const a = at(seen.current), b = at(layers.open);
    limits(b.dist);
    off.radius *= b.dist / a.dist;
    off.phi -= MathUtils.degToRad(elevationAt(layers.open) - elevationAt(seen.current));
    off.phi = MathUtils.clamp(off.phi, MathUtils.degToRad(POLAR[0]), MathUtils.degToRad(POLAR[1]));
    target.add(b.center).sub(a.center);
    camera.position.setFromSpherical(off).add(target);
    shift();
    camera.lookAt(target);
    seen.current = layers.open;
  }, -2);

  // Zoom and reset buttons: glide to the asked view, unless the hand takes over.
  const move = useRef<{ t: number; from: Spherical; to: Spherical; a: Vector3; b: Vector3 } | null>(null);
  useEffect(() => {
    const c = controls.current;
    const stop = () => { move.current = null; };
    c?.addEventListener('start', stop);
    return () => c?.removeEventListener('start', stop);
  }, [controls, interactive]);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || layers.open !== layers.target) return; // the opening moves the camera itself
    if (view.command) {
      const from = new Spherical().setFromVector3(camera.position.clone().sub(c.target));
      const to = from.clone(), b = c.target.clone();
      if (view.command === 'home') {
        const dir = directionFor(AZIMUTH, elevationAt(layers.open)), f = fit(layers.open, dir);
        to.setFromVector3(dir.multiplyScalar(f.dist));
        b.copy(f.center);
      } else {
        const goal = move.current?.to.radius ?? from.radius; // presses add up
        to.radius = MathUtils.clamp(goal * (view.command === 'in' ? 0.78 : 1 / 0.78), c.minDistance, c.maxDistance);
      }
      move.current = { t: 0, from, to, a: c.target.clone(), b };
      view.command = null;
    }
    const m = move.current;
    if (!m) return;
    m.t = instant ? 1 : Math.min(1, m.t + Math.min(dt, 0.05) / 0.45);
    const e = 1 - Math.pow(1 - m.t, 3);
    const at = new Spherical(MathUtils.lerp(m.from.radius, m.to.radius, e), MathUtils.lerp(m.from.phi, m.to.phi, e), MathUtils.lerp(m.from.theta, m.to.theta, e));
    c.target.lerpVectors(m.a, m.b, e);
    camera.position.setFromSpherical(at).add(c.target);
    camera.lookAt(c.target);
    if (m.t === 1) move.current = null;
  }, -2);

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

/** Reports the first drawn frame. */
function FirstFrame({ onReady }: { onReady?: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    n.current += 1;
    if (n.current === 2) onReady?.();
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
  return Math.max(1, Math.min(w < 1024 ? 2 : 1.75, Math.sqrt(PIXEL_BUDGET / (w * h))));
}

export function TwinCanvas({
  interactive = true,
  insets = NO_INSETS,
  onReady,
  expanded = false,
}: { expanded?: boolean; interactive?: boolean; insets?: Insets; onReady?: () => void } = {}) {
  const controls = useRef<any>(null);
  const visible = useDocumentVisible();
  const reducedMotion = usePrefersReducedMotion();

  // Integrated GPUs are the realistic target and cost scales with pixels drawn.
  // On desktop the canvas is the whole window, so cap the buffer itself.
  const [bloom] = useState(() => window.innerWidth >= 1024);
  const [dprCap, setDprCap] = useState(dprForWindow);
  // Busy or slower machine: trade resolution for smoothness. One way only: every
  // change rebuilds the buffers, and going back and forth is itself a stutter.
  // Watched once loading has settled, which would otherwise count as slow.
  const [quality, setQuality] = useState(1);
  useEffect(() => {
    const on = () => setDprCap(dprForWindow());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 4000);
    return () => clearTimeout(t);
  }, []);

  const { x, sides = { left: x, right: x }, scale = 1, tight = false } = insets;
  const defaultAzimuth = MathUtils.degToRad(AZIMUTH);

  return (
    <Canvas
      flat
      camera={{ fov: FOV, position: [-8, 8, 12] }}
      dpr={interactive ? [1, 1 + (dprCap - 1) * quality] : 1}
      frameloop={visible ? 'always' : 'never'}
      // `default` (not `high-performance`): on dual-GPU Macs the latter forces
      // the discrete card. With no post-processing
      // the integrated GPU copes, and stays cooler and cheaper on memory.
      onCreated={({ gl }) => { gl.localClippingEnabled = true; }}
      gl={{ antialias: true, powerPreference: 'default' }}
    >
      {/* Must equal tokens.plate, or a seam appears against the header/legend rows. */}
      <color attach="background" args={[SCENE_TOKENS.plate]} />

      {/* Only the node models take light; city, pit and pipes are self-lit. */}
      <hemisphereLight args={['#BFD9F2', '#0A1420', 1.1]} />
      <directionalLight position={[-6, 9, 7]} intensity={1.5} color="#DCEBFA" />

      <TwinScene reducedMotion={reducedMotion} interactive={interactive} sides={sides} scale={scale} zone={tight} expanded={expanded} />

      {interactive && (
        <>
          <OrbitControls
            ref={controls}
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            autoRotate={false}
            minPolarAngle={MathUtils.degToRad(POLAR[0])}
            maxPolarAngle={MathUtils.degToRad(POLAR[1])}
            minAzimuthAngle={defaultAzimuth - MathUtils.degToRad(28)}
            maxAzimuthAngle={defaultAzimuth + MathUtils.degToRad(28)}
          />
          <ControlsTick controls={controls} />
        </>
      )}
      <CameraRig instant={reducedMotion} controls={controls} interactive={interactive} insets={insets} />
      {interactive && settled && (
        <PerformanceMonitor
          bounds={() => [34, 1000]}
          onDecline={() => setQuality((q) => Math.max(0, q - 0.34))}
        />
      )}
      <Bloom glow={bloom} />
      <FirstFrame onReady={onReady} />
    </Canvas>
  );
}
