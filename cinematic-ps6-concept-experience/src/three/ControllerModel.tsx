import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FINALE } from "../experience/layout";
import { device, getPortrait } from "../experience/quality";
import { clock, pulse, range, smoother } from "../experience/state";
import { createMats, disposeGlow, disposeMats, extrudeShape, glowMat, roundedRectShape } from "./materials";

const SEG = device.tier === "low" ? 10 : 18;

/** Original next-generation controller concept, built from exploded parts. */
export function ControllerModel() {
  const mats = useMemo(() => createMats(device.tier), []);

  const root = useRef<THREE.Group>(null);
  const gShell = useRef<THREE.Group>(null);
  const gCore = useRef<THREE.Group>(null);
  const gSeam = useRef<THREE.Group>(null);
  const gBoard = useRef<THREE.Group>(null);
  const gTouch = useRef<THREE.Group>(null);
  const gStickL = useRef<THREE.Group>(null);
  const gStickR = useRef<THREE.Group>(null);
  const gDpad = useRef<THREE.Group>(null);
  const gButtons = useRef<THREE.Group>(null);
  const gCenter = useRef<THREE.Group>(null);
  const gShoulders = useRef<THREE.Group>(null);
  const gTriggers = useRef<THREE.Group>(null);
  const gGrips = useRef<THREE.Group>(null);

  const bandMat = useMemo(() => glowMat("#3d78ff", 1.7, 2), []);
  const haloMat = useMemo(() => glowMat("#2456e0", 0.34, 1), []);
  const glows = useMemo(() => [bandMat, haloMat], [bandMat, haloMat]);
  const chipMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#82b4ff").multiplyScalar(2.6),
        toneMapped: false,
      }),
    []
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#5f92ff").multiplyScalar(2.0),
        toneMapped: false,
      }),
    []
  );

  const geo = useMemo(() => {
    /* — ergonomic wing-shaped body outline — */
    const body = new THREE.Shape();
    body.moveTo(-0.72, 0.36);
    body.quadraticCurveTo(-0.9, 0.52, -0.62, 0.56);
    body.lineTo(0.62, 0.56);
    body.quadraticCurveTo(0.9, 0.52, 0.72, 0.36);
    body.quadraticCurveTo(0.98, 0.06, 0.86, -0.36);
    body.lineTo(0.6, -0.58);
    body.quadraticCurveTo(0.4, -0.68, 0.34, -0.44);
    body.lineTo(-0.34, -0.44);
    body.quadraticCurveTo(-0.4, -0.68, -0.6, -0.58);
    body.lineTo(-0.86, -0.36);
    body.quadraticCurveTo(-0.98, 0.06, -0.72, 0.36);
    body.closePath();

    /* — concave thumbstick cap profile — */
    const capPts = [
      new THREE.Vector2(0.001, -0.02),
      new THREE.Vector2(0.11, -0.02),
      new THREE.Vector2(0.15, 0.005),
      new THREE.Vector2(0.156, 0.054),
      new THREE.Vector2(0.128, 0.062),
      new THREE.Vector2(0.07, 0.042),
      new THREE.Vector2(0.022, 0.034),
      new THREE.Vector2(0.001, 0.032),
    ];

    return {
      body: extrudeShape(body, 0.11, 0.05, SEG),
      core: extrudeShape(body, 0.13, 0.04, SEG),
      seam: extrudeShape(body, 0.024, 0.008, SEG),
      unit: new THREE.BoxGeometry(1, 1, 1),
      plane: new THREE.PlaneGeometry(1, 1),
      grip: new THREE.CapsuleGeometry(0.24, 0.5, 6, SEG),
      gripPlate: new THREE.CapsuleGeometry(0.16, 0.34, 4, SEG),
      touch: extrudeShape(roundedRectShape(0.66, 0.3, 0.09), 0.022, 0.014, 10),
      pill: extrudeShape(roundedRectShape(0.14, 0.05, 0.02), 0.022, 0.008, 8),
      bar: extrudeShape(roundedRectShape(0.17, 0.055, 0.02), 0.03, 0.012, 8),
      shoulder: extrudeShape(roundedRectShape(0.34, 0.22, 0.07), 0.1, 0.035, 10),
      trigger: extrudeShape(roundedRectShape(0.26, 0.3, 0.1), 0.1, 0.035, 10),
      cap: new THREE.LatheGeometry(capPts, SEG * 2),
      shaft: new THREE.CylinderGeometry(0.048, 0.062, 0.11, 16),
      well: new THREE.TorusGeometry(0.158, 0.022, 8, SEG * 2),
      ring: new THREE.TorusGeometry(0.198, 0.0085, 6, SEG * 2),
      button: new THREE.CylinderGeometry(0.055, 0.05, 0.036, 20),
      chip: new THREE.BoxGeometry(0.09, 0.055, 0.018),
      trace: new THREE.BoxGeometry(0.22, 0.008, 0.006),
      n: device.tier === "low" ? 3 : 5,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geo).forEach((g) => {
        if (g instanceof THREE.BufferGeometry) g.dispose();
      });
      disposeMats(mats);
      disposeGlow(glows);
      chipMat.dispose();
      ringMat.dispose();
    };
  }, [geo, mats, glows, chipMat, ringMat]);

  useFrame(() => {
    const r = root.current;
    if (!r) return;
    const p = clock.p;
    const t = clock.time;
    const chapter = p > 0.347 && p < 0.494;
    const finale = p > 0.897;
    r.visible = chapter || finale;
    if (!r.visible) return;

    /* —— body transform —— */
    if (chapter) {
      const enter = smoother(range(p, 0.348, 0.381));
      const exit = 1 - smoother(range(p, 0.47, 0.493));
      const s = (0.6 + 0.4 * enter) * (0.001 + 0.999 * exit);
      r.scale.setScalar(s);
      r.position.set(0, -0.6 * (1 - enter) - 0.45 * (1 - exit) + Math.sin(t * 0.6) * 0.02, 0);
      r.rotation.set(
        0.3 - 0.12 * smoother(range(p, 0.36, 0.47)),
        -0.5 + 0.5 * smoother(range(p, 0.35, 0.48)),
        0.035 * Math.sin(t * 0.4)
      );
    } else {
      const cf = smoother(range(p, 0.912, 0.968));
      const layout = getPortrait() ? FINALE.portrait : FINALE.landscape;
      const s = (0.8 + 0.2 * cf) * (1 + (layout.controllerScale - 1) * cf);
      r.scale.setScalar(s);
      r.position.set(
        layout.controllerPos[0] * cf + (1 - cf) * 0.4,
        layout.controllerPos[1] * cf - (1 - cf) * 1.35 + Math.sin(t * 0.62 + 1) * 0.028 * cf,
        layout.controllerPos[2] * cf
      );
      r.rotation.set(0.16, layout.controllerRotY - (1 - cf) * 0.7 + 0.03 * Math.sin(t * 0.3), 0.02);
    }

    /* —— component choreography (scene 04) —— */
    const ex = (i: number) => pulse(p, 0.386 + 0.002 * i, 0.4175, 0.442 + 0.002 * i);
    const bob = (i: number) => Math.sin(t * 0.9 + i * 1.3) * 0.028 * ex(i);

    const place = (
      ref: React.RefObject<THREE.Group | null>,
      i: number,
      base: [number, number, number],
      off: [number, number, number],
      tilt?: [number, number, number]
    ) => {
      const g = ref.current;
      if (!g) return;
      const e = ex(i);
      g.position.set(base[0] + off[0] * e, base[1] + off[1] * e + bob(i), base[2] + off[2] * e);
      g.rotation.set(tilt ? tilt[0] * e : 0, tilt ? tilt[1] * e : 0, tilt ? tilt[2] * e : 0);
    };

    place(gShell, 0, [0, 0, 0.14], [0, 0.06, 0.52], [0.16, 0, 0]);
    place(gCore, 1, [0, 0, -0.1], [0, -0.03, -0.44], [-0.1, 0, 0]);
    place(gSeam, 2, [0, 0, -0.035], [-0.02, 0.02, 0.22]);
    place(gBoard, 3, [0, 0, -0.16], [0, -0.04, -0.76], [0, 0.1, 0]);
    place(gTouch, 4, [0, 0.3, 0.27], [0, 0.34, 0.52], [0.22, 0, 0]);
    place(gStickL, 5, [-0.37, -0.12, 0.29], [-0.24, 0.3, 0.56], [0.1, 0.2, 0.3]);
    place(gStickR, 6, [0.37, -0.12, 0.29], [0.24, 0.3, 0.56], [0.1, -0.2, -0.3]);
    place(gDpad, 7, [-0.66, 0.2, 0.28], [-0.36, 0.28, 0.4], [0.15, 0.2, 0.4]);
    place(gButtons, 8, [0.66, 0.2, 0.28], [0.36, 0.28, 0.4], [0.15, -0.2, -0.4]);
    place(gCenter, 9, [0, 0.02, 0.28], [0, -0.34, 0.5], [-0.25, 0, 0]);
    place(gShoulders, 10, [0, 0, 0], [0, 0.3, -0.1], [-0.3, 0, 0]);
    place(gTriggers, 11, [0, 0, 0], [0, 0.12, -0.5], [-0.4, 0, 0]);
    place(gGrips, 12, [0, 0, 0], [0, -0.34, -0.16], [0.1, 0, 0.5]);

    if (gBoard.current) gBoard.current.visible = ex(3) > 0.012;

    /* —— glow levels —— */
    const glow = chapter
      ? 0.55 + 0.45 * smoother(range(p, 0.35, 0.4)) + 0.5 * ex(2)
      : 0.35 + 0.65 * smoother(range(p, 0.915, 0.965));
    bandMat.uniforms.uIntensity.value = glow * 1.3;
    bandMat.uniforms.uTime.value = t;
    haloMat.uniforms.uIntensity.value = glow * 0.06;
    chipMat.color.setRGB(0.26, 0.42, 0.85).multiplyScalar(1.4 + glow * 1.5);
    ringMat.color.setRGB(0.22, 0.36, 0.8).multiplyScalar(1.2 + glow * 1.2);
  });

  const stick = (side: -1 | 1, ref: React.RefObject<THREE.Group | null>) => (
    <group ref={ref}>
      <mesh geometry={geo.well} material={mats.darkMetal} />
      <mesh geometry={geo.ring} material={ringMat} position={[0, 0, 0.012]} />
      <mesh geometry={geo.shaft} material={mats.darkMetal} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.06]} />
      <group rotation={[-Math.PI / 2 + 0.24, 0, 0]} position={[0, 0, 0.12]}>
        <mesh geometry={geo.cap} material={mats.rubber} />
        <mesh geometry={geo.cap} material={mats.button} position={[0, 0.004, 0]} scale={[0.96, 0.9, 0.96]} />
      </group>
      <mesh geometry={geo.unit} material={chipMat} position={[0.12 * side, -0.2, 0.01]} scale={[0.06, 0.012, 0.012]} />
    </group>
  );

  return (
    <group ref={root} visible={false}>
      <mesh geometry={geo.plane} material={haloMat} position={[0, 0, -1.1]} scale={[3.5, 2.7, 1]} />

      {/* triggers and shoulders */}
      <group ref={gTriggers}>
        {([-1, 1] as const).map((s) => (
          <mesh key={s} geometry={geo.trigger} material={mats.darkMetal} position={[0.57 * s, 0.36, -0.22]} rotation={[-1.0, 0, 0.05 * s]} />
        ))}
      </group>
      <group ref={gShoulders}>
        {([-1, 1] as const).map((s) => (
          <mesh key={s} geometry={geo.shoulder} material={mats.pearl} position={[0.56 * s, 0.53, -0.04]} rotation={[-0.42, 0, 0.02 * s]} />
        ))}
      </group>

      {/* grips */}
      <group ref={gGrips}>
        {([-1, 1] as const).map((s) => (
          <mesh key={s} geometry={geo.grip} material={mats.rubber} position={[0.6 * s, -0.5, -0.1]} rotation={[-0.52, 0, 0.34 * s]} />
        ))}
        {([-1, 1] as const).map((s) => (
          <mesh key={`p${s}`} geometry={geo.gripPlate} material={mats.darkMetal} position={[0.655 * s, -0.47, 0.0]} rotation={[-0.52, 0, 0.34 * s]} />
        ))}
      </group>

      {/* obsidian inner core */}
      <group ref={gCore}>
        <mesh geometry={geo.core} material={mats.black} scale={[1.045, 1.045, 1]} />
        {([-1, 1] as const).map((s) => (
          <mesh key={s} geometry={geo.unit} material={mats.darkMetal} position={[0.34 * s, 0.05, 0.075]} scale={[0.16, 0.62, 0.03]} />
        ))}
      </group>

      {/* glowing seam band between the two shells */}
      <group ref={gSeam}>
        <mesh geometry={geo.seam} material={bandMat} scale={[1.075, 1.075, 1]} />
      </group>

      {/* internal concept board (revealed during separation) */}
      <group ref={gBoard} visible={false}>
        <mesh geometry={geo.plane} material={mats.darkMetal} scale={[1.24, 0.56, 1]} />
        {Array.from({ length: geo.n }).map((_, i) => (
          <mesh
            key={i}
            geometry={geo.chip}
            material={chipMat}
            position={[-0.42 + i * 0.21, i % 2 === 0 ? 0.09 : -0.1, 0.03]}
            scale={[1, i % 2 === 0 ? 1 : 0.7, 1]}
          />
        ))}
        {Array.from({ length: 4 }).map((_, i) => (
          <mesh key={`t${i}`} geometry={geo.trace} material={chipMat} position={[-0.3 + i * 0.2, 0.0, 0.022]} scale={[1, 1, 0.5]} />
        ))}
      </group>

      {/* white sculpted top shell */}
      <group ref={gShell}>
        <mesh geometry={geo.body} material={mats.white} />
        <mesh geometry={geo.unit} material={mats.metal} position={[-0.83, -0.1, 0.05]} scale={[0.025, 0.5, 0.09]} rotation={[0, 0, 0.42]} />
        <mesh geometry={geo.unit} material={mats.metal} position={[0.83, -0.1, 0.05]} scale={[0.025, 0.5, 0.09]} rotation={[0, 0, -0.42]} />
        <mesh geometry={geo.unit} material={chipMat} position={[0, -0.4, 0.105]} scale={[0.62, 0.014, 0.014]} />
      </group>

      {/* touchpad */}
      <group ref={gTouch}>
        <mesh geometry={geo.touch} material={mats.glass} />
        <mesh geometry={geo.unit} material={chipMat} position={[0, -0.125, 0.022]} scale={[0.4, 0.01, 0.01]} />
      </group>

      {/* analog sticks */}
      {stick(-1, gStickL)}
      {stick(1, gStickR)}

      {/* d-pad */}
      <group ref={gDpad}>
        <mesh geometry={geo.bar} material={mats.button} rotation={[0, 0, Math.PI / 2]} />
        <mesh geometry={geo.bar} material={mats.button} position={[-0.06, 0, 0.004]} />
        <mesh geometry={geo.bar} material={mats.button} position={[0.06, 0, 0.004]} />
        <mesh geometry={geo.bar} material={mats.button} position={[0, 0.06, 0.004]} rotation={[0, 0, Math.PI / 2]} />
        <mesh geometry={geo.bar} material={mats.button} position={[0, -0.06, 0.004]} rotation={[0, 0, Math.PI / 2]} />
      </group>

      {/* face buttons */}
      <group ref={gButtons}>
        {[
          [0, 0.09],
          [0.09, 0],
          [0, -0.09],
          [-0.09, 0],
        ].map(([x, y], i) => (
          <group key={i} position={[x, y, 0]}>
            <mesh geometry={geo.button} material={mats.button} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={geo.ring} material={ringMat} scale={[0.34, 0.34, 0.34]} position={[0, 0, 0.019]} />
          </group>
        ))}
      </group>

      {/* centre buttons */}
      <group ref={gCenter}>
        <mesh geometry={geo.pill} material={mats.button} position={[-0.1, 0, 0]} />
        <mesh geometry={geo.pill} material={mats.button} position={[0.1, 0, 0]} />
      </group>
    </group>
  );
}
