// ── Area B — the 3D digital twin (react-three-fiber) ──────────────────────
// v1 = PROCEDURAL primitives (no Blender needed): grid floor + artery pipes
// + farm stacks + heat battery. Colour/flow react to TwinState.mode.
// This is a starting skeleton — refine geometry, flow shader, and labels.
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Grid, Html } from '@react-three/drei';
import { useRef } from 'react';
import type { Mesh, MeshStandardMaterial } from 'three';
import { useTwin } from '../state/twinStore';
import { selectHeatFlow, type HeatFlow } from '../state/selectors';

const FLOW_COLOR: Record<HeatFlow, string> = {
  battery: '#3b82f6', // passenger_comfort → heat to battery (cool blue)
  farms: '#22c55e', //   productive_use → heat to farms (grow green)
  paused: '#6b7280', //  ATO off → paused (neutral grey)
};

function Artery({ z, color }: { z: number; color: string }) {
  const mat = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.emissiveIntensity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2 + z));
  });
  return (
    <mesh position={[0, 0.25, z]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.28, 0.28, 6, 24]} />
      <meshStandardMaterial ref={mat} color={color} emissive={color} emissiveIntensity={0.4} roughness={0.4} />
    </mesh>
  );
}

function Farm({ x, tempC, active }: { x: number; tempC: number; active: number }) {
  return (
    <group position={[x, 0, -1.6]}>
      <mesh position={[0, 0.6 + active / 200, 0]}>
        <boxGeometry args={[0.6, 1.2 + active / 100, 0.6]} />
        <meshStandardMaterial color={FLOW_COLOR.farms} emissive={FLOW_COLOR.farms} emissiveIntensity={0.15 + active / 300} roughness={0.5} />
      </mesh>
      <Html position={[0, 1.9, 0]} center distanceFactor={9}>
        <div className="mono" style={{ background: '#111', color: '#fff', padding: '2px 6px', borderRadius: 4, fontSize: 11, whiteSpace: 'nowrap' }}>
          {tempC.toFixed(1)}°C
        </div>
      </Html>
    </group>
  );
}

function HeatBattery({ pct }: { pct: number }) {
  return (
    <group position={[0, 0, 1.8]}>
      <mesh position={[0, 0.7, 0]}>
        <boxGeometry args={[0.7, 1.4, 0.7]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.1 + pct / 200} roughness={0.5} />
      </mesh>
      <Html position={[0, 2, 0]} center distanceFactor={9}>
        <div className="mono" style={{ background: '#7a3d00', color: '#fff', padding: '2px 6px', borderRadius: 4, fontSize: 11, whiteSpace: 'nowrap' }}>
          HEAT BATTERY {pct}%
        </div>
      </Html>
    </group>
  );
}

function Rig() {
  const g = useRef<Mesh>(null);
  // Gentle idle rotation of the whole twin so it feels alive without input.
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.08;
  });
  const flowColor = FLOW_COLOR[useTwin(selectHeatFlow)];
  const farms = useTwin((s) => s.farms);
  const heatBatteryChargePct = useTwin((s) => s.heatBatteryChargePct);
  return (
    <mesh ref={g}>
      <Grid args={[16, 16]} cellColor="#1e2430" sectionColor="#2b3444" infiniteGrid={false} fadeDistance={22} position={[0, 0, 0]} />
      {[-1.4, 0, 1.4].map((z) => (
        <Artery key={z} z={z} color={flowColor} />
      ))}
      {farms.map((f, i) => (
        <Farm key={f.id} x={(i - 1) * 1.6} tempC={f.tempC} active={f.heatSupplyPct} />
      ))}
      <HeatBattery pct={heatBatteryChargePct} />
    </mesh>
  );
}

export function TwinCanvas() {
  return (
    <Canvas camera={{ position: [6, 5, 7], fov: 45 }} dpr={[1, 2]}>
      <color attach="background" args={['#0a0c10']} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} />
      <Rig />
      <OrbitControls enableDamping dampingFactor={0.08} minDistance={4} maxDistance={16} />
    </Canvas>
  );
}
