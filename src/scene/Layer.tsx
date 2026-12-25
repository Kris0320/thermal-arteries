import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Mesh, type Group } from 'three';
import { lift, type LayerName } from './layers';

/** Everything that rises with one layer when the block opens. */
export function Layer({ name, children }: { name: LayerName; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => { ref.current!.position.y = lift(name); });
  return <group ref={ref}>{children}</group>;
}

/** An upright that joins two layers and stretches as they part. Child: material. */
export function Stretch({ x, z, y0, from, y1, to, radius, open = false, renderOrder, hit, children }: {
  x: number; z: number; y0: number; from: LayerName; y1: number; to: LayerName;
  radius: number; open?: boolean; renderOrder?: number; children: ReactNode;
  /** Makes it a shape that answers the pointer instead of one that is drawn. */
  hit?: { part: string; layer: number; outline?: number };
}) {
  const ref = useRef<Mesh>(null);
  const layer = hit?.layer, outline = hit?.outline;
  useLayoutEffect(() => {
    if (layer === undefined) return;
    ref.current!.layers.set(layer);
    if (outline !== undefined) ref.current!.layers.enable(outline);
  }, [layer, outline]);
  useFrame(() => {
    const a = y0 + lift(from), b = y1 + lift(to);
    ref.current!.position.y = (a + b) / 2;
    ref.current!.scale.y = Math.max(0.001, b - a);
  });
  return (
    <mesh ref={ref} position={[x, 0, z]} renderOrder={renderOrder} userData={hit ? { part: hit.part } : undefined} raycast={hit ? Mesh.prototype.raycast : () => null}>
      <cylinderGeometry args={[radius, radius, 1, 20, 1, open]} />
      {children}
    </mesh>
  );
}
