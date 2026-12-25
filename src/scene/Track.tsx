// ── What makes a round tube a railway ─────────────────────────────────────
// Deep tube tunnels are bored round, and the track lies on concrete that fills
// the bottom of the ring. Dimensions in metres, turned into units once.
import { useMemo } from 'react';
import { ExtrudeGeometry, Path, Shape } from 'three';
import { ARTERY_Z, BLOCK, PIPE_R, RAIL_TOP_M, UNIT_M, rowY } from './network';
import { kit } from './kit';

const m = (metres: number) => metres / UNIT_M;
const INNER = PIPE_R * 0.955;
const RAIL_M = 0.14;
/** Top of the concrete, below the tunnel's centre. */
const BED = m(RAIL_TOP_M - RAIL_M);
const LENGTH = BLOCK.x1 - BLOCK.x0;
const NO_GLOW = { noGlow: true };

/** Concrete fill: the part of the circle below the bed, along the whole tunnel. */
function bedGeometry() {
  const a = Math.asin(BED / INNER); // the bed is below the centre, so this is negative
  const s = new Shape();
  s.absarc(0, 0, INNER, a, -Math.PI - a, true);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: LENGTH, bevelEnabled: false, curveSegments: 20 }).rotateY(Math.PI / 2);
}

function trackGeometry() {
  const k = kit(), mid = LENGTH / 2;
  for (let x = 0.4; x < LENGTH * UNIT_M; x += 0.9) k.box('#26323E', [m(x), BED + m(0.03), 0], [m(0.26), m(0.06), m(2.1)]);
  for (const z of [-0.7175, 0.7175]) k.box('#D3DEE8', [mid, BED + m(RAIL_M / 2), z / UNIT_M], [LENGTH, m(RAIL_M), m(0.09)]);
  // The Underground's own sign: a current rail in the middle, another at one side.
  for (const z of [0, 1.06]) k.box('#8294A5', [mid, BED + m(0.09), z / UNIT_M], [LENGTH, m(0.1), m(0.08)]);
  return k.done();
}

/** The lining where the block is cut, thicker than life so that it can be seen. */
function liningGeometry() {
  const s = new Shape(), hole = new Path(), depth = 0.05;
  s.absarc(0, 0, PIPE_R * 1.12, 0, Math.PI * 2, false);
  hole.absarc(0, 0, INNER, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, -depth / 2).rotateY(Math.PI / 2);
}

export function Tracks() {
  const g = useMemo(() => ({ bed: bedGeometry(), track: trackGeometry(), lining: liningGeometry() }), []);
  return (
    <>
      {[0, 2].map((row) => (
        <group key={row} position={[BLOCK.x0, rowY(ARTERY_Z[row]), ARTERY_Z[row]]} userData={NO_GLOW}>
          <mesh geometry={g.bed} raycast={() => null}><meshStandardMaterial color="#6E7F8F" roughness={0.9} /></mesh>
          <mesh geometry={g.track} raycast={() => null}><meshStandardMaterial vertexColors roughness={0.6} metalness={0.1} /></mesh>
          {[0, LENGTH].map((x) => (
            <mesh key={x} geometry={g.lining} position={[x, 0, 0]} raycast={() => null}><meshStandardMaterial color="#C9D8E6" roughness={0.6} /></mesh>
          ))}
        </group>
      ))}
    </>
  );
}
