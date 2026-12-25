// ── The ground: a cutaway of London, street above, clay below ─────────────
// Context only. It is never interactive and carries no data: the massing is
// generic, not a real district, and the strata are indicative.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import { CUT_X, CUT_Z, ESTATE_X, STREET_Y } from './network';

const EAST = 13;
const WEST = -7.5;
const NORTH = -12;
const SOUTH = 3.1;

/** Top-down: paving, made ground, gravel, London Clay. */
const STRATA = [
  { h: 0.07, color: '#C3C9CB' },
  { h: 0.26, color: '#BFA98C' },
  { h: 0.24, color: '#D6C4A1' },
  { h: 0.68, color: '#A99A8C' },
];

function Block({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) {
  let top = STREET_Y;
  return (
    <>
      {STRATA.map((s) => {
        const y = top - s.h / 2;
        top -= s.h;
        return (
          <mesh key={s.color} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} receiveShadow castShadow>
            <boxGeometry args={[x1 - x0, s.h, z1 - z0]} />
            <meshLambertMaterial color={s.color} />
          </mesh>
        );
      })}
    </>
  );
}

/** Stable pseudo-random, so the skyline never changes between visits. */
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface Mass { x: number; z: number; w: number; d: number; h: number; tone: number }

function buildCity(): { blocks: Mass[]; trees: [number, number, number][] } {
  const blocks: Mass[] = [];
  const trees: [number, number, number][] = [];
  const PITCH = 1.2;
  for (let i = 0; WEST + 0.75 + i * PITCH < EAST; i++) {
    for (let j = 0; SOUTH - 0.7 - j * PITCH > NORTH; j++) {
      const x = WEST + 0.75 + i * PITCH;
      const z = SOUTH - 0.7 - j * PITCH;
      const onNorth = z < CUT_Z - 0.55;
      const onEast = x > CUT_X + 0.5;
      if (!onNorth && !onEast) continue;
      if (Math.abs(z) < 1.35 && x < ESTATE_X + 1.25) continue; // the estate's own plot
      const r = hash(i, j);
      if (r < 0.1) {
        for (let k = 0; k < 4; k++) trees.push([x + hash(k, i) * 0.7 - 0.35, z + hash(j, k) * 0.7 - 0.35, 0.1 + r]);
        continue;
      }
      const far = Math.min(1, Math.max(0, (CUT_Z - z) / 7));
      // Terraces near the cutting, taller towards the back; each cell is split
      // into two or three buildings so it reads as streets, not a bar chart.
      const n = r > 0.55 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const h = 0.22 + hash(i + k * 7, j) * (0.3 + far * 0.95) + (hash(j, i + k) > 0.94 ? 0.7 * far : 0);
        const w = 0.82 / n;
        blocks.push({ x: x - 0.41 + w * (k + 0.5), z, w: w - 0.03, d: 0.62 + hash(k, j) * 0.2, h, tone: hash(j + k, i) });
      }
    }
  }
  return { blocks, trees };
}

export function Ground() {
  const { blocks, trees } = useMemo(buildCity, []);
  const city = useRef<InstancedMesh>(null);
  const wood = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const o = new Object3D();
    const c = new Color();
    blocks.forEach((b, i) => {
      o.position.set(b.x, STREET_Y + b.h / 2, b.z);
      o.scale.set(b.w, b.h, b.d);
      o.updateMatrix();
      city.current!.setMatrixAt(i, o.matrix);
      city.current!.setColorAt(i, c.set('#F6F4F0').lerp(new Color('#DDD8D0'), b.tone));
    });
    city.current!.instanceMatrix.needsUpdate = true;
    city.current!.instanceColor!.needsUpdate = true;
    city.current!.computeBoundingSphere();
    trees.forEach(([x, z, s], i) => {
      o.position.set(x, STREET_Y + s * 0.9, z);
      o.scale.setScalar(s);
      o.updateMatrix();
      wood.current!.setMatrixAt(i, o.matrix);
    });
    wood.current!.instanceMatrix.needsUpdate = true;
    wood.current!.computeBoundingSphere();
  }, [blocks, trees]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshLambertMaterial color="#CFCDC6" />
      </mesh>
      <Block x0={WEST} x1={EAST} z0={NORTH} z1={CUT_Z} />
      <Block x0={CUT_X} x1={EAST} z0={CUT_Z} z1={SOUTH} />
      <instancedMesh ref={city} args={[undefined, undefined, blocks.length]} castShadow receiveShadow>
        <boxGeometry />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={wood} args={[undefined, undefined, trees.length]} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial color="#A8B49C" />
      </instancedMesh>
    </group>
  );
}
