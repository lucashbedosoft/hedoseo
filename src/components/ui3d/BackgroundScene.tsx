"use client";

import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Suspense } from "react";
import { SceneCore, type SceneMode } from "./SceneCore";

interface Props {
  mode: SceneMode;
  accent?: string;
}

/** Canvas 3D fixo atrás da interface. Fica montado entre landing e dashboard. */
export default function BackgroundScene({ mode, accent = "#7c5cff" }: Props) {
  return (
    <div
      className={`pointer-events-none fixed inset-0 z-0 transition-opacity duration-1000 ${mode === "report" ? "opacity-35" : "opacity-100"}`}
      aria-hidden
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 7], fov: 42 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        <color attach="background" args={["#05040d"]} />
        <fog attach="fog" args={["#05040d", 7, 14]} />
        <ambientLight intensity={0.25} />
        <pointLight position={[4, 3, 4]} intensity={40} color="#7c5cff" />
        <pointLight position={[-4, -2, 3]} intensity={30} color="#22d3ee" />
        <pointLight position={[0, 4, -4]} intensity={20} color="#f472b6" />
        {/* Ambiente gerado localmente (sem baixar HDR) para reflexos metálicos */}
        <Environment resolution={256} frames={1}>
          <Lightformer form="ring" intensity={4} color="#7c5cff" position={[0, 3, -6]} scale={6} />
          <Lightformer form="rect" intensity={3} color="#22d3ee" position={[-6, 0, 2]} scale={[4, 10, 1]} rotation-y={Math.PI / 2} />
          <Lightformer form="rect" intensity={2.5} color="#f472b6" position={[6, -1, 2]} scale={[4, 8, 1]} rotation-y={-Math.PI / 2} />
          <Lightformer form="circle" intensity={1.5} color="#ffffff" position={[0, 6, 2]} scale={3} />
        </Environment>
        <Suspense fallback={null}>
          <SceneCore mode={mode} accent={accent} />
        </Suspense>
        <EffectComposer>
          <Bloom intensity={0.9} luminanceThreshold={0.25} luminanceSmoothing={0.6} mipmapBlur />
          <Vignette eskil={false} offset={0.2} darkness={0.85} />
        </EffectComposer>
      </Canvas>
      {/* Sombra lateral para o texto da landing ficar legível sobre a cena */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${mode === "report" ? "opacity-0" : "opacity-100"} bg-[linear-gradient(to_top,rgba(5,4,13,0.9)_0%,rgba(5,4,13,0.55)_45%,transparent_70%)] lg:bg-[linear-gradient(to_right,rgba(5,4,13,0.85)_0%,rgba(5,4,13,0.5)_40%,transparent_65%)]`}
      />
    </div>
  );
}
