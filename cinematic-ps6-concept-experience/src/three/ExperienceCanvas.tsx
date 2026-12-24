import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createPose, sampleCamera } from "../experience/camera";
import { device } from "../experience/quality";
import { clock } from "../experience/state";
import { ConsoleModel } from "./ConsoleModel";
import { ControllerModel } from "./ControllerModel";
import { DustField, WarpField } from "./Particles";
import { Studio } from "./Studio";
import { VoidLight } from "./VoidLight";
import { WorldPlates } from "./WorldPlates";

/**
 * One persistent scene for the entire film. Scroll scrubs the camera along a
 * spline score; nothing is mounted or destroyed between scenes.
 */
function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const pose = useMemo(createPose, []);

  useFrame((_, delta) => {
    clock.time += Math.min(delta, 0.05);
    sampleCamera(clock.p, pose);
    camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(pose.tgt[0], pose.tgt[1], pose.tgt[2]);
    camera.rotateZ(pose.roll);
    if (Math.abs(camera.fov - pose.fov) > 0.002) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }, -10);

  return null;
}

/** Dynamic resolution: trade pixels for frame rate on demanding GPUs. */
function AdaptiveDpr() {
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);
  const acc = useRef({ t: 0, n: 0 });

  useFrame((_, delta) => {
    if (device.tier !== "high" || device.reducedMotion) return;
    const a = acc.current;
    a.t += delta;
    a.n += 1;
    if (a.t < 2.4) return;
    const fps = a.n / a.t;
    a.t = 0;
    a.n = 0;
    const cur = gl.getPixelRatio();
    const max = Math.min(window.devicePixelRatio || 1, 2);
    if (fps < 40 && cur > 1.05) setDpr(Math.max(1, cur - 0.25));
    else if (fps > 56 && cur < max - 0.05) setDpr(Math.min(max, cur + 0.2));
  });

  return null;
}

export default function ExperienceCanvas() {
  return (
    <div className="stage__canvas" aria-hidden="true">
      <Canvas
        dpr={[1, device.dpr]}
        gl={{
          antialias: device.tier === "high",
          alpha: false,
          stencil: false,
          powerPreference: "high-performance",
        }}
        camera={{ fov: 34, near: 0.1, far: 160, position: [0.3, 0.2, 14.2] }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.95;
          gl.setClearColor("#010207", 1);
        }}
      >
        <CameraRig />
        <AdaptiveDpr />
        <Studio />
        <WorldPlates />
        <DustField />
        <VoidLight />
        <WarpField />
        <ConsoleModel />
        <ControllerModel />
      </Canvas>
    </div>
  );
}
