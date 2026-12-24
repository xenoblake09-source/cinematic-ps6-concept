import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { calm, device } from "../experience/quality";
import { clock, range, smoother, window01 } from "../experience/state";

const DUST_VERT = /* glsl */ `
  attribute vec3 aBase;
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uSize;
  uniform float uDpr;
  uniform float uSpread;
  uniform float uConverge;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec3 p = aBase;
    // slow ambient drift
    p += vec3(
      sin(uTime * 0.21 + aSeed.x * 22.0),
      cos(uTime * 0.17 + aSeed.y * 18.0),
      sin(uTime * 0.13 + aSeed.z * 15.0)
    ) * (0.22 + aSeed.x * 0.55);
    // the whole field turns slowly as the console wakes
    float ang = uTime * 0.035 + uSpread * 0.85;
    float c = cos(ang);
    float s = sin(ang);
    p.xz = mat2(c, -s, s, c) * p.xz;
    // converge into a swirling shell around the console
    vec3 shell = normalize(aBase + vec3(0.0001)) * (1.15 + aSeed.y * 2.5);
    shell.y *= 1.12;
    float a2 = uTime * (0.22 + aSeed.z * 0.42) + aSeed.x * 6.2831;
    shell.xz = mat2(cos(a2), -sin(a2), sin(a2), cos(a2)) * shell.xz;
    p = mix(p, shell + p * 0.07, uConverge);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.05, -mv.z);
    gl_PointSize = clamp(uSize * uDpr * (0.3 + aSeed.y * 0.95) * (9.0 / dist), 1.0, 46.0);
    float nearFade = smoothstep(0.9, 3.2, dist);
    float farFade = 1.0 - smoothstep(24.0, 36.0, dist);
    vAlpha = uOpacity * (0.25 + 0.75 * aSeed.z) * nearFade * farFade;
    vSeed = aSeed.x;
  }
`;

const DUST_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uBright;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = pow(max(0.0, 1.0 - d * 2.0), 2.1);
    vec3 col = mix(uColorA, uColorB, vSeed);
    gl_FragColor = vec4(col * (0.55 + 1.5 * core) * uBright, core * vAlpha);
  }
`;

const WARP_VERT = /* glsl */ `
  attribute vec3 aBase;
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uSize;
  uniform float uDpr;
  uniform float uOpacity;
  uniform float uFlow;
  uniform float uSpeed;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    vec3 p = aBase;
    // stream toward the camera along view space Z
    float z = mod(p.z + uTime * (1.0 + aSeed.x * 2.4) * uSpeed + uFlow * 30.0, 27.0) - 21.0;
    p.z = z;
    p.xy *= 1.0 + 0.1 * sin(uTime * 0.3 + aSeed.z * 6.2831) + uFlow * 0.16;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.4, -mv.z);
    gl_PointSize = clamp(uSize * uDpr * (0.45 + aSeed.y) * (5.0 / dist), 1.0, 60.0);
    float nearFade = smoothstep(0.5, 3.2, dist);
    float farFade = 1.0 - smoothstep(15.0, 23.0, dist);
    float axis = smoothstep(0.35, 2.6, length(p.xy));
    vAlpha = uOpacity * (0.3 + 0.7 * aSeed.z) * nearFade * farFade * axis;
    vSeed = aSeed.x;
  }
`;

function makeMaterial(variant: "dust" | "warp") {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: variant === "dust" ? 3.3 : 2.3 },
      uDpr: { value: 1 },
      uSpread: { value: 0 },
      uConverge: { value: 0 },
      uOpacity: { value: 1 },
      uBright: { value: variant === "dust" ? 1.3 : 1.55 },
      uFlow: { value: 0 },
      uSpeed: { value: 0.7 },
      uColorA: { value: new THREE.Color(variant === "dust" ? "#b9d5ff" : "#8fb8ff") },
      uColorB: { value: new THREE.Color(variant === "dust" ? "#3f78ff" : "#2f5cff") },
    },
    vertexShader: variant === "dust" ? DUST_VERT : WARP_VERT,
    fragmentShader: DUST_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

/** Ambient dust around the product that gathers into a shell for the finale. */
export function DustField() {
  const count = Math.max(120, Math.round(device.particles * (calm ? 0.4 : 0.62)));
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const base = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // sample a ring-ish volume so the centre stays clear for the product
      const a = Math.random() * Math.PI * 2;
      const r = 2.2 + Math.pow(Math.random(), 0.7) * 8.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.62 + (Math.random() - 0.5) * 2.4;
      const z = -7 + Math.random() * 16;
      base.set([x, y, z], i * 3);
      pos.set([x, y, z], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aBase", new THREE.BufferAttribute(base, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80);
    return g;
  }, [count]);

  const material = useMemo(() => makeMaterial("dust"), []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    const p = clock.p;
    const u = material.uniforms;
    u.uTime.value = clock.time;
    u.uDpr.value = state.gl.getPixelRatio();
    u.uSpread.value = smoother(range(p, 0.08, 0.26));
    u.uConverge.value = smoother(range(p, 0.795, 0.92)) * (1 - 0.25 * range(p, 0.99, 1));
    u.uOpacity.value = (1 - 0.72 * window01(p, 0.465, 0.85, 0.035)) * (1 - 0.35 * smoother(range(p, 0.985, 1)));
    u.uBright.value = (0.78 + 0.5 * range(p, 0.04, 0.2)) * (1 - 0.25 * window01(p, 0.47, 0.84, 0.03));
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}

/** Camera-space warp motes: the sensation of flying through the portal. */
export function WarpField() {
  const count = Math.max(80, Math.round(device.particles * (calm ? 0.25 : 0.38)));
  const group = useRef<THREE.Group>(null);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const base = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.4 + Math.pow(Math.random(), 0.6) * 7.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.74;
      const z = Math.random() * 27;
      base.set([x, y, z], i * 3);
      pos.set([x, y, z], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aBase", new THREE.BufferAttribute(base, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80);
    return g;
  }, [count]);

  const material = useMemo(() => makeMaterial("warp"), []);
  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    const p = clock.p;
    const g = group.current;
    if (!g) return;
    const opening = window01(p, 0.458, 0.85, 0.035);
    g.visible = opening > 0.002;
    // lock the field to the camera so motes stream through view space
    g.position.copy(state.camera.position);
    g.quaternion.copy(state.camera.quaternion);
    const u = material.uniforms;
    u.uTime.value = clock.time;
    u.uDpr.value = state.gl.getPixelRatio();
    u.uOpacity.value = opening;
    u.uFlow.value = smoother(range(p, 0.462, 0.5)) + 0.7 * smoother(range(p, 0.815, 0.85));
    u.uSpeed.value = 0.55 + 1.3 * smoother(range(p, 0.465, 0.52)) * (1 - 0.6 * range(p, 0.6, 0.82));
  });

  return (
    <group ref={group} visible={false}>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />
    </group>
  );
}
