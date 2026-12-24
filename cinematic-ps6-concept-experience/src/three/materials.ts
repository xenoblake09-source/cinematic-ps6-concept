import * as THREE from "three";
import type { Tier } from "../experience/quality";

/**
 * Shared PBR material library + small procedural-geometry and GLSL helpers.
 * Everything here is original and built at runtime — no external models,
 * textures or HDRI files are fetched.
 */
export interface Mats {
  white: THREE.MeshPhysicalMaterial;
  pearl: THREE.MeshPhysicalMaterial;
  black: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  metal: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  button: THREE.MeshPhysicalMaterial;
}

export const LIGHT_BLUE = "#2f6bff";
export const ICE_BLUE = "#9cc4ff";

export function createMats(tier: Tier): Mats {
  const high = tier === "high";
  const env = high ? 1.15 : 0.9;

  const white = new THREE.MeshPhysicalMaterial({
    color: "#eef1f7",
    roughness: 0.2,
    metalness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.07,
    envMapIntensity: env,
    sheen: 0.5,
    sheenColor: new THREE.Color("#b9d2ff"),
    sheenRoughness: 0.4,
  });

  const pearl = new THREE.MeshPhysicalMaterial({
    color: "#dfe6f2",
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: env * 0.9,
  });

  const black = new THREE.MeshPhysicalMaterial({
    color: "#07090e",
    roughness: 0.3,
    metalness: 0.82,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    envMapIntensity: env * 1.15,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: "#04060b",
    roughness: 0.06,
    metalness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: env * 1.4,
  });

  const metal = new THREE.MeshStandardMaterial({
    color: "#9aa6b8",
    metalness: 1,
    roughness: 0.26,
    envMapIntensity: env * 1.25,
  });

  const darkMetal = new THREE.MeshStandardMaterial({
    color: "#2b3342",
    metalness: 1,
    roughness: 0.42,
    envMapIntensity: env,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: "#cfd8e6",
    metalness: 1,
    roughness: 0.12,
    envMapIntensity: env * 1.5,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: "#0a0c12",
    roughness: 0.86,
    metalness: 0.12,
    envMapIntensity: 0.45,
  });

  const button = new THREE.MeshPhysicalMaterial({
    color: "#0b0e14",
    roughness: 0.14,
    metalness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: env * 1.2,
  });

  return { white, pearl, black, glass, metal, darkMetal, chrome, rubber, button };
}

export function disposeMats(m: Mats) {
  Object.values(m).forEach((mat) => (mat as THREE.Material).dispose());
}

/** Beveled extrusion of a 2D outline, centred on Z. */
export function extrudeShape(shape: THREE.Shape, depth: number, bevel = 0.05, curveSegments = 18): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    curveSegments,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Rounded rectangle outline centred on the origin. */
export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

/**
 * Custom additive GLSL glow used for light seams, cores and halos.
 * mode 0: a bar of light with a travelling sweep (the console "wakes up")
 * mode 1: soft radial halo
 * mode 2: segmented energy stripes
 */
export function glowMat(color: string, intensity: number, mode = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uSweep: { value: 1.2 },
      uTime: { value: 0 },
      uMode: { value: mode },
      uCore: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uSweep;
      uniform float uTime;
      uniform float uMode;
      uniform float uCore;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float glow = 1.0;
        if (uMode < 0.5) {
          float d = abs(vUv.y - uSweep);
          float sweep = smoothstep(0.32, 0.0, d);
          float base = 0.12 + 0.16 * smoothstep(0.0, 1.0, uSweep);
          glow = base + sweep * 1.85;
        } else if (uMode < 1.5) {
          float r = length(c) * 2.0;
          glow = pow(max(0.0, 1.0 - r), uCore);
        } else {
          float band = abs(fract(vUv.y * 14.0 - uTime * 0.05) - 0.5) * 2.0;
          glow = 0.34 + 0.42 * smoothstep(0.5, 0.95, band);
          glow *= 1.0 - smoothstep(0.35, 0.5, abs(c.x));
        }
        gl_FragColor = vec4(uColor * glow * uIntensity, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}

export function disposeGlow(mats: THREE.ShaderMaterial[]) {
  mats.forEach((m) => m.dispose());
}
