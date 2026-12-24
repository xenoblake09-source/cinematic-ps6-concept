import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FINALE } from "../experience/layout";
import { device, getPortrait } from "../experience/quality";
import { clock, pulse, range, smoother, smoothstep } from "../experience/state";
import { createMats, disposeGlow, disposeMats, extrudeShape, glowMat } from "./materials";

const SEG = device.tier === "low" ? 11 : 20;

/** The concept console: two sculpted blades folded around a lit core. */
export function ConsoleModel() {
  const mats = useMemo(() => createMats(device.tier), []);
  const root = useRef<THREE.Group>(null);
  const gWhite = useRef<THREE.Group>(null);
  const gBlack = useRef<THREE.Group>(null);
  const gCore = useRef<THREE.Group>(null);
  const gSpine = useRef<THREE.Group>(null);
  const gGlow = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);

  const seamMat = useMemo(() => glowMat("#3d78ff", 2.0, 0), []);
  const haloMat = useMemo(() => glowMat("#2456e0", 0.3, 1), []);
  const coreMat = useMemo(() => glowMat("#7fb0ff", 1.6, 1), []);
  const floorMat = useMemo(() => glowMat("#1b47c8", 0.16, 1), []);
  const glows = useMemo(() => [seamMat, haloMat, coreMat, floorMat], [seamMat, haloMat, coreMat, floorMat]);

  const geo = useMemo(() => {
    /* — outer white blade: asymmetric diagonal ridge, concave waist — */
    const whiteShape = new THREE.Shape();
    whiteShape.moveTo(-1.06, -1.6);
    whiteShape.quadraticCurveTo(-1.12, -0.55, -1.0, 0.42);
    whiteShape.quadraticCurveTo(-0.92, 1.16, -0.46, 1.46);
    whiteShape.lineTo(0.2, 1.64);
    whiteShape.quadraticCurveTo(0.58, 1.72, 0.56, 1.3);
    whiteShape.lineTo(0.32, 0.26);
    whiteShape.quadraticCurveTo(0.24, -0.22, 0.52, -0.56);
    whiteShape.lineTo(0.9, -1.06);
    whiteShape.quadraticCurveTo(1.08, -1.34, 0.94, -1.56);
    whiteShape.quadraticCurveTo(0.86, -1.66, 0.7, -1.64);
    whiteShape.closePath();

    /* — inner black blade with a machined vent aperture — */
    const blackShape = new THREE.Shape();
    blackShape.moveTo(-0.62, -1.74);
    blackShape.quadraticCurveTo(-0.68, -0.42, -0.46, 0.04);
    blackShape.quadraticCurveTo(-0.36, 0.34, 0.06, 0.5);
    blackShape.lineTo(0.86, 0.8);
    blackShape.quadraticCurveTo(1.16, 0.92, 1.24, 0.56);
    blackShape.lineTo(1.34, -0.96);
    blackShape.quadraticCurveTo(1.32, -1.36, 1.02, -1.52);
    blackShape.lineTo(0.2, -1.8);
    blackShape.quadraticCurveTo(-0.28, -1.94, -0.62, -1.74);
    const vent = new THREE.Path();
    vent.absarc(0.64, -0.95, 0.43, 0, Math.PI * 2, true);
    blackShape.holes.push(vent);

    const unit = new THREE.BoxGeometry(1, 1, 1);
    const disc = new THREE.CircleGeometry(0.52, SEG * 2);
    const coreDisc = new THREE.CircleGeometry(0.14, SEG * 2);
    const plane = new THREE.PlaneGeometry(1, 1);

    return {
      white: extrudeShape(whiteShape, 0.42, 0.055, SEG),
      black: extrudeShape(blackShape, 0.38, 0.05, SEG),
      unit,
      disc,
      coreDisc,
      plane,
      fin: new THREE.BoxGeometry(0.5, 0.028, 0.34),
      bezel: new THREE.TorusGeometry(0.455, 0.028, 10, SEG * 2),
      ringA: new THREE.TorusGeometry(0.155, 0.011, 8, SEG * 2),
      ringB: new THREE.TorusGeometry(0.265, 0.011, 8, SEG * 2),
      ringC: new THREE.TorusGeometry(0.365, 0.011, 8, SEG * 2),
      finCount: device.tier === "low" ? 14 : 22,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geo).forEach((g) => {
        if (g instanceof THREE.BufferGeometry) g.dispose();
      });
      disposeMats(mats);
      disposeGlow(glows);
    };
  }, [geo, mats, glows]);

  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const p = clock.p;
    const t = clock.time;
    const first = p > 0.085 && p < 0.384;
    const finale = p > 0.806;
    g.visible = first || finale;
    if (!g.visible) return;

    const portrait = getPortrait();
    const layout = portrait ? FINALE.portrait : FINALE.landscape;

    /* —— overall transform —— */
    const grow = smoothstep(range(p, 0.088, 0.134));
    const collapse = 1 - smoother(range(p, 0.362, 0.384));
    const gather = smoother(range(p, 0.806, 0.9));
    const fin = smoother(range(p, 0.925, 0.975));

    let scale = 1;
    let posX = 0;
    let posY = Math.sin(t * 0.55) * 0.018;
    let posZ = 0;

    if (first) {
      scale = (0.87 + 0.13 * grow) * (collapse * 0.999 + 0.001);
      posY += (1 - grow) * -0.5 - (1 - collapse) * 0.5;
      posZ -= (1 - collapse) * 0.8;
    } else {
      scale = (0.9 + 0.1 * gather) * (1 + (layout.consoleScale - 1) * fin);
      posX += layout.consolePos[0] * fin;
      posY += layout.consolePos[1] * fin + (1 - gather) * -0.2;
      posZ += layout.consolePos[2] * fin;
    }
    g.position.set(posX, posY, posZ);
    g.scale.setScalar(scale);

    let rotY: number;
    if (first) {
      rotY = -0.66 + 0.62 * smoothstep(range(p, 0.1, 0.22)) + 1.02 * smoother(range(p, 0.22, 0.35));
    } else {
      rotY = -0.56 + 0.74 * fin + 0.05 * Math.sin(t * 0.22);
    }
    g.rotation.set(0.02 * Math.sin(t * 0.31), rotY, 0.018 * Math.sin(t * 0.24));

    /* —— layer separation (scene 03) —— */
    const ex = pulse(p, 0.24, 0.29, 0.338);
    const bob = (k: number) => Math.sin(t * 0.85 + k * 1.7) * 0.032 * ex;

    if (gWhite.current) {
      gWhite.current.position.set(0.34 * ex, 0.05 * ex + bob(0), 0.3 + 0.62 * ex);
      gWhite.current.rotation.set(-0.02, -0.22 + 0.2 * ex, 0.015);
    }
    if (gBlack.current) {
      gBlack.current.position.set(-0.32 * ex, -0.03 * ex + bob(1), -0.4 - 0.5 * ex);
      gBlack.current.rotation.set(0.015, 0.16 - 0.17 * ex, -0.01);
    }
    if (gCore.current) {
      gCore.current.position.set(0.64 + 0.22 * ex, -0.95 - 0.08 * ex + bob(2), -0.22 - 0.96 * ex);
      gCore.current.rotation.set(0, 0.2 * ex, 0.22 * ex + t * 0.1);
    }
    if (gSpine.current) {
      gSpine.current.position.set(-0.12 * ex, -0.06 * ex + bob(3), -0.58 - 1.26 * ex);
      gSpine.current.rotation.set(0, 0.12 * ex, 0);
    }
    if (gGlow.current) {
      gGlow.current.position.set(0.02 * ex, 0.04 * ex, -0.36 * ex);
    }
    if (halo.current) {
      const s = 3.0 + 0.4 * Math.sin(t * 0.4) + ex * 0.7;
      halo.current.scale.set(s, 4.5 + ex * 0.5, 1);
    }

    /* —— light levels: contour sweep → full glow → finale ignition —— */
    let lit: number;
    let sweep: number;
    if (p < 0.39) {
      const wake = smoother(range(p, 0.108, 0.2));
      lit = 0.3 + 1.75 * wake + 0.5 * smoother(range(p, 0.215, 0.25));
      lit *= 1 - 0.75 * smoother(range(p, 0.366, 0.384));
      sweep = -0.2 + 1.55 * wake;
      if (p > 0.2) sweep = 1.24 + 0.16 * Math.sin(t * 0.7);
    } else {
      const ignite = smoother(range(p, 0.845, 0.93));
      const full = smoother(range(p, 0.922, 0.972));
      lit = 0.16 + 0.95 * ignite + 2.0 * full;
      sweep = 0.25 + 1.0 * ignite;
    }

    seamMat.uniforms.uIntensity.value = lit * 2.0;
    seamMat.uniforms.uSweep.value = sweep;
    seamMat.uniforms.uTime.value = t;
    haloMat.uniforms.uIntensity.value = lit * (0.042 + 0.02 * ex);
    haloMat.uniforms.uTime.value = t;
    coreMat.uniforms.uIntensity.value = lit * 0.95;
    coreMat.uniforms.uCore.value = 1.9 + 0.3 * Math.sin(t * 1.6);
    floorMat.uniforms.uIntensity.value = lit * 0.055;
  });

  const seam = (scale: [number, number, number], pos: [number, number, number], rz = 0) => (
    <mesh geometry={geo.unit} material={seamMat} position={pos} rotation={[0, 0, rz]} scale={scale} />
  );

  return (
    <group ref={root} visible={false}>
      {/* light pool under the monolith */}
      <mesh
        geometry={geo.plane}
        material={floorMat}
        position={[0.15, -2.08, 0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[8, 8, 1]}
      />

      <group ref={gSpine}>
        <mesh geometry={geo.unit} material={mats.darkMetal} position={[0.12, -0.05, -0.05]} scale={[0.3, 2.75, 0.2]} />
        {Array.from({ length: geo.finCount }).map((_, i) => {
          const y = -1.35 + i * (2.7 / (geo.finCount - 1));
          return <mesh key={i} geometry={geo.fin} material={i % 2 === 0 ? mats.darkMetal : mats.metal} position={[0.12, y, 0]} />;
        })}
        {seam([0.34, 0.03, 0.03], [0.12, -1.47, 0.14])}
      </group>

      <group ref={gBlack}>
        <mesh geometry={geo.black} material={mats.black} />
        <mesh geometry={geo.bezel} material={mats.metal} position={[0.64, -0.95, 0.215]} />
        {/* gasket between the blades */}
        <mesh geometry={geo.unit} material={mats.rubber} position={[0.05, 0.05, 0.24]} scale={[2.06, 3.3, 0.02]} visible={false} />
      </group>

      <group ref={gCore}>
        <mesh geometry={geo.disc} material={mats.glass} position={[0, 0, 0.02]} />
        <mesh geometry={geo.ringA} material={mats.metal} position={[0, 0, 0.07]} />
        <mesh geometry={geo.ringB} material={mats.metal} position={[0, 0, 0.06]} />
        <mesh geometry={geo.ringC} material={mats.metal} position={[0, 0, 0.05]} />
        <mesh geometry={geo.coreDisc} material={coreMat} position={[0, 0, 0.09]} />
        <mesh geometry={geo.plane} material={coreMat} position={[0, 0, 0.1]} scale={[0.9, 0.9, 1]} />
      </group>

      <group ref={gGlow}>
        <mesh ref={halo} geometry={geo.plane} material={haloMat} position={[0.18, 0, 0.02]} />
        {seam([0.03, 1.72, 0.04], [0.64, -0.22, 0.05])}
        {seam([0.68, 0.028, 0.04], [-0.13, 1.575, 0.16], 0.266)}
        {seam([0.9, 0.028, 0.04], [0.62, -1.7, 0.02])}
      </group>

      <group ref={gWhite}>
        <mesh geometry={geo.white} material={mats.white} />
        {/* metallic detailing machined into the outer shell */}
        <mesh geometry={geo.unit} material={mats.metal} position={[-0.985, -0.28, 0.02]} scale={[0.03, 2.1, 0.06]} rotation={[0, 0, 0.03]} />
        <mesh geometry={geo.unit} material={mats.chrome} position={[0.2, 1.6, 0.16]} scale={[0.52, 0.035, 0.05]} rotation={[0, 0, 0.266]} />
        <mesh geometry={geo.unit} material={mats.metal} position={[0.86, -1.28, 0.02]} scale={[0.03, 0.62, 0.06]} rotation={[0, 0, -0.62]} />
        {/* subtle blue status glyph on the outer shell */}
        <mesh geometry={geo.unit} material={seamMat} position={[-0.52, 0.9, 0.225]} scale={[0.46, 0.024, 0.02]} />
        <mesh geometry={geo.unit} material={seamMat} position={[-0.55, 0.81, 0.225]} scale={[0.28, 0.024, 0.02]} />
      </group>
    </group>
  );
}
