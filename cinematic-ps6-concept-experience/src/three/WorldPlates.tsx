import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD_KEYS, WORLD_SRC, getWorldImage, type WorldKey } from "../experience/assets";
import { device } from "../experience/quality";
import { clock, range, smoother, window01 } from "../experience/state";

/**
 * Fictional demonstration worlds. Each shot is a camera-locked matte painting
 * (original, AI-generated concept art) with its own grade, ken-burns drift and
 * atlas-style fades. The first shot opens through a procedural portal iris.
 */
interface Shot {
  key: WorldKey;
  start: number;
  end: number;
  zoom: [number, number];
  pan: [[number, number], [number, number]];
  fade: number;
  tint: [number, number, number];
  iris?: boolean;
}

const SHOTS: Shot[] = [
  { key: "fantasy", start: 0.487, end: 0.566, zoom: [1.3, 1.06], pan: [[0.05, -0.06], [-0.03, 0.02]], fade: 0.016, tint: [0.9, 0.97, 1.12], iris: true },
  { key: "scifi", start: 0.56, end: 0.632, zoom: [1.2, 1.03], pan: [[-0.06, -0.05], [0.04, 0.0]], fade: 0.012, tint: [0.88, 0.96, 1.14] },
  { key: "apocalypse", start: 0.626, end: 0.69, zoom: [1.26, 1.05], pan: [[0.0, -0.06], [-0.04, 0.03]], fade: 0.012, tint: [0.92, 1.0, 1.12] },
  { key: "immersion", start: 0.682, end: 0.729, zoom: [1.46, 1.12], pan: [[0.05, -0.05], [-0.04, 0.02]], fade: 0.01, tint: [0.86, 0.95, 1.16] },
  { key: "fantasy", start: 0.724, end: 0.757, zoom: [1.95, 1.52], pan: [[-0.18, 0.12], [0.1, 0.02]], fade: 0.008, tint: [0.84, 0.93, 1.16] },
  { key: "scifi", start: 0.752, end: 0.786, zoom: [1.75, 1.32], pan: [[0.16, -0.1], [-0.12, 0.06]], fade: 0.008, tint: [0.88, 0.96, 1.12] },
  { key: "apocalypse", start: 0.78, end: 0.846, zoom: [1.42, 1.02], pan: [[0.0, 0.07], [0.0, 0.0]], fade: 0.012, tint: [0.94, 1.0, 1.1] },
];

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uZoom;
  uniform float uIris;
  uniform float uCollapse;
  uniform float uAspect;
  uniform vec2 uPan;
  uniform vec3 uTint;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 uv = vUv;
    vec2 c = uv - 0.5;
    c /= uZoom;
    float q = uAspect / 1.7778;
    if (q > 1.0) c.y /= q; else c.x *= q;
    c += uPan;
    uv = c + 0.5;
    vec3 col = texture2D(uMap, clamp(uv, 0.002, 0.998)).rgb;

    // cinematic grade: cool shadows, controlled contrast
    col *= uTint;
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += vec3(0.008, 0.022, 0.075) * (0.35 + (1.0 - l) * 0.9);
    col = mix(vec3(l), col, 1.12);

    // volumetric veil so typography stays readable
    float lower = smoothstep(0.5, 0.0, vUv.y);
    col *= mix(1.0, 0.58, lower);
    col += vec3(0.015, 0.04, 0.11) * lower * 0.7;

    // vignette
    vec2 vc = vUv - 0.5;
    col *= 1.0 - 0.62 * dot(vc, vc) * 2.4;

    // fine animated grain
    col += (hash(vUv * 900.0 + fract(uTime) * 47.0) - 0.5) * 0.016;

    // portal iris
    vec2 ic = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r = length(ic) / length(vec2(0.5 * uAspect, 0.5));
    float edge = max(uIris, 0.0001);
    float mask = 1.0 - smoothstep(edge - 0.16, edge, r);
    float open = clamp(1.0 - uIris, 0.0, 1.0);
    float ring = (1.0 - smoothstep(0.0, 0.13, abs(r - uIris))) + 0.35 * (1.0 - smoothstep(0.0, 0.26, abs(r - uIris)));
    col += vec3(0.2, 0.4, 1.0) * ring * open * 1.5;

    float alpha = uOpacity * mask;
    if (uCollapse > 0.001) {
      // the world scatters into round motes of blue light
      vec2 guv = vUv * vec2(300.0, 168.0);
      vec2 id = floor(guv);
      vec2 f = fract(guv) - 0.5;
      float n = hash(id);
      float th = n * 0.78 + 0.22 * sin(vUv.y * 30.0 + uTime * 1.5 + n * 6.2831);
      float live = smoothstep(th, th + 0.1, uCollapse * 1.08);
      float rad = 0.06 + 0.36 * (1.0 - live) * (0.35 + 0.65 * n);
      float mote = smoothstep(rad, rad * 0.25, length(f));
      vec3 spark = vec3(0.2, 0.44, 1.0) * (0.7 + 1.5 * n);
      col = mix(col, spark, live * (0.25 + 0.75 * mote) * 0.96);
      col += spark * mote * live * 1.3;
      alpha = uOpacity * mask * mix(1.0, mote, live) * (1.0 - 0.15 * live);
    }
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const PLATE_DIST = 30;

export function WorldPlates() {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const aspect = size.width / Math.max(1, size.height);

  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const map: Partial<Record<WorldKey, THREE.Texture>> = {};
    for (const key of WORLD_KEYS) {
      const img = getWorldImage(key);
      let tex: THREE.Texture;
      if (img) {
        tex = new THREE.Texture(img);
        tex.needsUpdate = true;
      } else {
        tex = loader.load(WORLD_SRC[key]);
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = Math.min(device.tier === "high" ? 8 : 2, maxAniso);
      map[key] = tex;
    }
    return map;
  }, [gl]);

  const materials = useMemo(
    () =>
      SHOTS.map(
        (s) =>
          new THREE.ShaderMaterial({
            uniforms: {
              uMap: { value: textures[s.key]! },
              uOpacity: { value: 0 },
              uTime: { value: 0 },
              uZoom: { value: s.zoom[0] },
              uIris: { value: s.iris ? 0 : 1.25 },
              uCollapse: { value: 0 },
              uAspect: { value: aspect },
              uPan: { value: new THREE.Vector2(s.pan[0][0], s.pan[0][1]) },
              uTint: { value: new THREE.Vector3(...s.tint) },
            },
            vertexShader: VERT,
            fragmentShader: FRAG,
            transparent: true,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
          })
      ),
    // textures/aspect are stable here; aspect is refreshed per frame below
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [textures]
  );

  const plane = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const meshes = useRef<Array<THREE.Mesh | null>>([]);

  useEffect(() => {
    return () => {
      plane.dispose();
      materials.forEach((m) => m.dispose());
      Object.values(textures).forEach((t) => t?.dispose());
    };
  }, [plane, materials, textures]);

  useFrame((state) => {
    const p = clock.p;
    const t = clock.time;
    const cam = state.camera;
    const fov = (cam as THREE.PerspectiveCamera).fov;
    const h = 2 * PLATE_DIST * Math.tan(THREE.MathUtils.degToRad(fov * 0.5)) * 1.05;
    const w = h * aspect;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);

    for (let i = 0; i < SHOTS.length; i++) {
      const shot = SHOTS[i];
      const mesh = meshes.current[i];
      if (!mesh) continue;
      const u = materials[i].uniforms;

      // shot opacity
      let opacity = window01(p, shot.start, shot.end, shot.fade);
      if (shot.iris) {
        // the portal opens from a pin-point; fully open before the first cut
        const open = smoother(range(p, 0.484, 0.523));
        u.uIris.value = Math.max(0.0, open * 1.28);
        opacity *= 1 - smoother(range(p, 0.552, 0.566));
      }

      mesh.visible = opacity > 0.002;
      u.uOpacity.value = opacity * (device.reducedMotion ? 0.94 : 1);
      u.uTime.value = t;
      u.uAspect.value = aspect;

      const k = range(p, shot.start, shot.end);
      u.uZoom.value = shot.zoom[0] + (shot.zoom[1] - shot.zoom[0]) * k;
      u.uPan.value.set(
        shot.pan[0][0] + (shot.pan[1][0] - shot.pan[0][0]) * k,
        shot.pan[0][1] + (shot.pan[1][1] - shot.pan[0][1]) * k
      );

      // the last world dissolves into blue particles as the reveal begins
      u.uCollapse.value = i === SHOTS.length - 1 ? smoother(range(p, 0.8, 0.835)) : 0;
      if (i === SHOTS.length - 1) opacity = Math.max(opacity, window01(p, shot.start, 0.84, 0.02) * 0.9);

      if (!mesh.visible) continue;
      // camera-locked backdrop: always fills the frustum
      mesh.quaternion.copy(cam.quaternion);
      mesh.position.copy(cam.position).addScaledVector(dir, PLATE_DIST);
      mesh.scale.set(w, h, 1);
    }
  });

  return (
    <>
      {SHOTS.map((s, i) => (
        <mesh
          key={`${s.key}-${i}`}
          ref={(m) => {
            meshes.current[i] = m;
          }}
          geometry={plane}
          material={materials[i]}
          frustumCulled={false}
          renderOrder={-10 + i}
          visible={false}
        />
      ))}
    </>
  );
}
