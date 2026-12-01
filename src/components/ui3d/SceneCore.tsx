"use client";

import { useMemo, useRef, type ComponentRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Sparkles } from "@react-three/drei";
import * as THREE from "three";

export type SceneMode = "idle" | "scanning" | "report";

interface Props {
  mode: SceneMode;
  accent: string;
}

const tmpColor = new THREE.Color();

/** Núcleo "scanner": orbe distorcido + casca wireframe + anéis + partículas. */
export function SceneCore({ mode, accent }: Props) {
  const group = useRef<THREE.Group>(null);
  const placed = useRef(false);
  const core = useRef<THREE.Mesh>(null);
  const shell = useRef<THREE.Mesh>(null);
  const rings = useRef<THREE.Group>(null);
  const scanRing = useRef<THREE.Mesh>(null);
  const points = useRef<THREE.Points>(null);
  const matRef = useRef<ComponentRef<typeof MeshDistortMaterial>>(null);

  const particles = useMemo(() => {
    const count = 1400;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.6 + Math.random() * 2.4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.55;
      pos[i * 3 + 2] = r * Math.cos(phi);
    }
    return pos;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const speed = mode === "scanning" ? 3.2 : 1;
    const { x, y } = state.pointer;

    if (group.current) {
      // Parallax suave com o mouse
      group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, x * 0.35, 0.04);
      group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, -y * 0.2, 0.04);
      // Layout: no desktop o orbe fica à direita do texto; no mobile fica acima,
      // menor. No relatório ele recua para o canto superior direito.
      const wide = state.viewport.width > 7;
      let tx = 0, ty = 0, targetScale = 1;
      if (mode === "report") {
        tx = state.viewport.width * 0.5; ty = state.viewport.height * 0.46; targetScale = 0.75;
      } else if (wide) {
        tx = state.viewport.width * 0.26; ty = 0; targetScale = mode === "scanning" ? 0.95 : 0.88;
      } else {
        tx = 0; ty = state.viewport.height * 0.27; targetScale = Math.min(0.6, state.viewport.width / 6.5);
      }
      // Primeiro frame: posiciona direto. Depois: amortecimento independente de FPS.
      const k = placed.current ? Math.min(1, delta * 2.2) : 1;
      placed.current = true;
      group.current.position.x += (tx - group.current.position.x) * k;
      group.current.position.y += (ty - group.current.position.y) * k;
      group.current.scale.setScalar(group.current.scale.x + (targetScale - group.current.scale.x) * k);
    }
    if (core.current) core.current.rotation.y += delta * 0.25 * speed;
    if (shell.current) {
      shell.current.rotation.y -= delta * 0.12 * speed;
      shell.current.rotation.z += delta * 0.05 * speed;
    }
    if (rings.current) {
      rings.current.children.forEach((ring, i) => {
        ring.rotation.z += delta * (0.15 + i * 0.08) * speed * (i % 2 ? -1 : 1);
      });
    }
    if (scanRing.current) {
      const visible = mode === "scanning";
      const m = scanRing.current.material as THREE.MeshBasicMaterial;
      m.opacity = THREE.MathUtils.lerp(m.opacity, visible ? 0.9 : 0, 0.08);
      scanRing.current.position.y = Math.sin(t * 2.2) * 1.25;
      const r = Math.sqrt(Math.max(0.05, 1.6 * 1.6 - scanRing.current.position.y ** 2));
      scanRing.current.scale.setScalar(r / 1.6);
    }
    if (points.current) points.current.rotation.y += delta * 0.03 * speed;
    if (matRef.current) {
      matRef.current.distort = THREE.MathUtils.lerp(matRef.current.distort, mode === "scanning" ? 0.5 : 0.32, 0.05);
      tmpColor.set(accent);
      matRef.current.emissive.lerp(tmpColor, 0.04);
    }
  });

  return (
    <group ref={group}>
      <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
        <mesh ref={core}>
          <icosahedronGeometry args={[1.1, 32]} />
          <MeshDistortMaterial
            ref={matRef}
            color="#1a1538"
            emissive={accent}
            emissiveIntensity={0.18}
            roughness={0.08}
            metalness={1}
            envMapIntensity={1.4}
            distort={0.32}
            speed={mode === "scanning" ? 4 : 1.6}
          />
        </mesh>

        <mesh ref={shell}>
          <icosahedronGeometry args={[1.6, 2]} />
          <meshBasicMaterial color="#8b7bff" wireframe transparent opacity={0.16} />
        </mesh>

        <mesh ref={scanRing} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.6, 0.012, 16, 128]} />
          <meshBasicMaterial color="#7df9ff" transparent opacity={0} toneMapped={false} />
        </mesh>

        <group ref={rings}>
          {[2.1, 2.45, 2.85].map((r, i) => (
            <mesh key={r} rotation={[Math.PI / 2 + (i - 1) * 0.45, i * 0.6, 0]}>
              <torusGeometry args={[r, 0.006 + i * 0.002, 16, 200]} />
              <meshBasicMaterial
                color={i === 1 ? "#5cc8ff" : "#a78bfa"}
                transparent
                opacity={0.55 - i * 0.12}
                toneMapped={false}
              />
            </mesh>
          ))}
          {/* "satélites" nos anéis */}
          {[0, 1, 2].map((i) => (
            <mesh key={`sat-${i}`} position={[Math.cos(i * 2.1) * (2.1 + i * 0.37), 0, Math.sin(i * 2.1) * (2.1 + i * 0.37)]}>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshBasicMaterial color="#e0f7ff" toneMapped={false} />
            </mesh>
          ))}
        </group>
      </Float>

      <points ref={points}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.018} color="#b9b4ff" transparent opacity={0.7} sizeAttenuation depthWrite={false} />
      </points>

      <Sparkles count={60} scale={7} size={2.2} speed={0.35} color="#9fe8ff" opacity={0.6} />
    </group>
  );
}
