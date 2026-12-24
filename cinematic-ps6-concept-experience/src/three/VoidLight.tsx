import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clock, range, smoother, window01 } from "../experience/state";
import { glowMat } from "./materials";

/**
 * Scene 01 — a tiny blue light in the distance that slowly opens, then hands
 * over to the console. It also provides a soft portal bloom as the worlds open.
 */
export function VoidLight() {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);

  const mats = useMemo(() => [glowMat("#2f6bff", 0.9, 1), glowMat("#cfe2ff", 1.2, 1)], []);
  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  useEffect(() => {
    return () => {
      plane.dispose();
      mats.forEach((m) => m.dispose());
    };
  }, [plane, mats]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const p = clock.p;
    const t = clock.time;

    // Scene 01 presence: from a pin-prick to an expanding bloom.
    const inVoid = 1 - smoother(range(p, 0.094, 0.122));
    const portal = window01(p, 0.455, 0.53, 0.03);
    const visible = inVoid > 0.002 || portal > 0.002;
    g.visible = visible;
    if (!visible) return;

    // camera-locked, far down the view axis
    g.position.copy(state.camera.position);
    g.quaternion.copy(state.camera.quaternion);

    const open = smoother(range(p, 0.004, 0.09));
    const breath = 1 + 0.05 * Math.sin(t * 0.9);
    const distance = inVoid > portal ? -26 : -18;
    g.position.addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(state.camera.quaternion), distance * -1);

    const haloScale = (0.5 + 17 * open + portal * 7.5) * breath;
    if (halo.current) {
      halo.current.scale.set(haloScale, haloScale, 1);
      halo.current.position.z = 0;
    }
    if (core.current) {
      core.current.scale.setScalar(0.28 + 2.6 * open + portal * 5);
    }

    mats[0].uniforms.uIntensity.value = ((0.25 + 1.1 * open) * inVoid * (1 - 0.8 * smoother(range(p, 0.105, 0.14))) + portal * 0.34) * 0.9;
    mats[0].uniforms.uCore.value = 2.1;
    mats[0].uniforms.uTime.value = t;
    mats[1].uniforms.uIntensity.value = (0.25 + 2.4 * open) * (1 - 0.85 * smoother(range(p, 0.06, 0.115))) + portal * 0.22;
    mats[1].uniforms.uCore.value = 1.5;
  });

  return (
    <group ref={group} visible={false}>
      <mesh ref={halo} geometry={plane} material={mats[0]} renderOrder={2} />
      <mesh ref={core} geometry={plane} material={mats[1]} renderOrder={3} />
    </group>
  );
}
