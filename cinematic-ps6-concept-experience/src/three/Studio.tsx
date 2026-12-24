import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { device } from "../experience/quality";
import { clock, range, smoother, window01 } from "../experience/state";

/**
 * "Studio" lighting: a procedural IBL built from Lightformers (no HDRI
 * downloads), an animated three-point rig, and restrained bloom. Light levels
 * are keyed to the scroll so the console can wake from black and ignite again
 * for the finale.
 */
export function Studio() {
  const scene = useThree((s) => s.scene);
  const key = useRef<THREE.DirectionalLight>(null);
  const rimR = useRef<THREE.PointLight>(null);
  const rimL = useRef<THREE.PointLight>(null);
  const top = useRef<THREE.SpotLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);

  useFrame((state) => {
    const p = clock.p;
    const inWorlds = window01(p, 0.466, 0.852, 0.035);
    let lvl = 1 - inWorlds;

    // awakening: lights fade up from darkness
    lvl *= 0.2 + 0.8 * smoother(range(p, 0.088, 0.2));
    // collapse → reveal: lights die down, then ignite for the final reveal
    if (p > 0.79) lvl *= 0.16 + 0.84 * smoother(range(p, 0.852, 0.955));

    // reduced motion keeps the product readable at all times
    if (device.reducedMotion) lvl = Math.max(lvl, 0.62 * (1 - inWorlds));

    if (key.current) key.current.intensity = 1.35 * lvl;
    if (rimR.current) rimR.current.intensity = 8 * lvl;
    if (rimL.current) rimL.current.intensity = 3.6 * lvl;
    if (top.current) top.current.intensity = 15 * lvl;
    if (amb.current) amb.current.intensity = 0.05 + 0.055 * lvl;
    scene.environmentIntensity = 0.08 + 0.56 * lvl;

    // gentle orbit of the rim lights for living reflections
    const t = clock.time;
    if (rimR.current) rimR.current.position.set(Math.sin(t * 0.22) * 3.4 + 1.2, 1.5 + Math.sin(t * 0.3) * 0.5, -3.2);
    if (rimL.current) rimL.current.position.set(-3.6 + Math.cos(t * 0.18) * 0.8, -1.2 + Math.sin(t * 0.24) * 0.5, 3.0);
    void state;
  });

  return (
    <>
      <color attach="background" args={["#010207"]} />
      <fogExp2 attach="fog" args={["#01030a", 0.02]} />

      <ambientLight ref={amb} intensity={0.09} color="#8fb0ff" />
      <directionalLight ref={key} position={[-4.5, 5.5, 6.5]} intensity={1.35} color="#eef4ff" />
      <pointLight ref={rimR} position={[3.2, 1.5, -3.2]} intensity={8} distance={20} decay={2} color="#2f6bff" />
      <pointLight ref={rimL} position={[-3.6, -1.2, 3.0]} intensity={3.6} distance={18} decay={2} color="#9cc4ff" />
      <spotLight
        ref={top}
        position={[0.5, 7.0, 3.0]}
        angle={0.6}
        penumbra={1}
        intensity={15}
        distance={22}
        decay={2}
        color="#dbe8ff"
      />

      <Environment
        resolution={device.tier === "high" ? 256 : device.tier === "balanced" ? 128 : 64}
        frames={1}
        near={0.1}
        far={120}
        background={false}
      >
        <Lightformer form="rect" intensity={1.6} color="#e6f0ff" position={[0, 6, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 7, 1]} />
        <Lightformer form="rect" intensity={4.2} color="#9cc4ff" position={[-8, 1.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[3.5, 12, 1]} />
        <Lightformer form="rect" intensity={5.5} color="#3f74ff" position={[8, 0.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[2.4, 13, 1]} />
        <Lightformer form="circle" intensity={2.6} color="#ffffff" position={[0.5, 1.5, 9]} scale={4} />
        <Lightformer form="ring" intensity={3} color="#5b8cff" position={[-3, 3.5, 7]} rotation={[0.4, -0.4, 0]} scale={3.2} />
        <Lightformer form="rect" intensity={0.5} color="#0a1226" position={[0, -7, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[22, 22, 1]} />
      </Environment>

      {device.postFx && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.6}
            luminanceSmoothing={0.26}
            intensity={device.tier === "high" ? 0.5 : 0.36}
            radius={0.66}
          />
          {device.tier === "high" && <Vignette darkness={0.5} offset={0.3} />}
        </EffectComposer>
      )}
    </>
  );
}
