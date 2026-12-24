import { FINALE } from "./layout";
import { calm, getPortrait } from "./quality";
import { clamp, range, smoother } from "./state";

/**
 * Cinematic camera score.
 *
 * Each key is a shot at a point in the scroll. Channels are interpolated with
 * a non-uniform Catmull-Rom spline, so the camera moves continuously between
 * scenes (no cuts, no competing tweens). Landscape keys deliberately look
 * left/below the product so it sits in the right half of the frame while the
 * typography occupies the left — portrait re-frames the product above the copy.
 */
export interface CameraKey {
  p: number;
  pos: [number, number, number];
  tgt: [number, number, number];
  fov: number;
  roll: number;
}

export const CAMERA_KEYS: CameraKey[] = [
  // 01 — the void: a slow, distant dolly
  { p: 0.0, pos: [0.3, 0.25, 15.0], tgt: [0.0, 0.1, 0.0], fov: 33, roll: 0 },
  { p: 0.06, pos: [0.12, 0.3, 13.6], tgt: [0.0, 0.1, 0.0], fov: 33, roll: 0 },
  // 02 — the awakening: the silhouette wakes on the right, type sits low-left
  { p: 0.1, pos: [-1.4, 0.55, 13.4], tgt: [-1.7, 0.15, 0.0], fov: 34, roll: 0 },
  { p: 0.132, pos: [-2.2, 0.8, 11.0], tgt: [-1.9, 0.1, 0.0], fov: 35, roll: -0.012 },
  { p: 0.16, pos: [-3.4, 0.55, 9.8], tgt: [-2.2, 0.05, 0.0], fov: 35, roll: -0.022 },
  { p: 0.19, pos: [-3.9, 0.35, 8.8], tgt: [-2.4, 0.0, 0.0], fov: 34, roll: -0.028 },
  { p: 0.22, pos: [-1.8, 0.65, 9.8], tgt: [-1.5, 0.1, 0.0], fov: 35, roll: 0 },
  // 03 — the form: orbit, top view, macro vent, then the exploded layers
  { p: 0.25, pos: [1.8, 0.55, 9.0], tgt: [-1.25, 0.35, 0.0], fov: 36, roll: 0.04 },
  { p: 0.278, pos: [-3.6, 1.35, 8.6], tgt: [-1.05, 0.4, 0.0], fov: 36, roll: -0.05 },
  { p: 0.298, pos: [1.7, -1.05, 6.2], tgt: [-0.8, -0.4, 0.1], fov: 34, roll: 0.03 },
  { p: 0.32, pos: [0.9, 0.45, 6.6], tgt: [-0.95, 0.25, 0.0], fov: 36, roll: 0 },
  { p: 0.345, pos: [1.0, 0.6, 10.0], tgt: [-1.55, 0.05, 0.0], fov: 35, roll: 0 },
  // 04 — the controller: orbit, exploded study, macro, reconstruction
  { p: 0.365, pos: [0.55, 0.5, 6.4], tgt: [-0.8, -0.08, 0.0], fov: 34, roll: 0.02 },
  { p: 0.39, pos: [2.1, 0.5, 5.6], tgt: [-0.85, -0.1, 0.0], fov: 34, roll: 0.04 },
  { p: 0.41, pos: [-1.7, 1.65, 5.6], tgt: [-0.8, 0.15, 0.0], fov: 34, roll: -0.05 },
  { p: 0.438, pos: [0.5, 1.15, 5.7], tgt: [-1.15, -0.28, 0.12], fov: 32, roll: 0.03 },
  { p: 0.452, pos: [0.8, 0.7, 6.2], tgt: [-0.9, 0.0, 0.0], fov: 34, roll: 0 },
  { p: 0.468, pos: [-0.8, 0.45, 6.6], tgt: [-0.95, -0.05, 0.0], fov: 34, roll: 0 },
  // 05 — worlds: the camera pulls back from the gateway and flies through it
  { p: 0.484, pos: [0.0, 0.35, 11.5], tgt: [-0.2, 0.1, -1.0], fov: 40, roll: 0 },
  { p: 0.492, pos: [0.0, 0.3, 12.0], tgt: [0.0, 0.1, -1.0], fov: 41, roll: 0 },
  { p: 0.52, pos: [0.0, 0.2, 16.0], tgt: [0.0, 0.1, -1.0], fov: 42, roll: 0 },
  { p: 0.6, pos: [0.6, 0.5, 17.0], tgt: [0.0, 0.2, -1.0], fov: 42, roll: 0.02 },
  { p: 0.66, pos: [-0.5, 0.2, 16.2], tgt: [0.0, 0.1, -1.0], fov: 42, roll: -0.02 },
  { p: 0.69, pos: [0.2, 0.35, 16.0], tgt: [0.0, 0.1, -1.0], fov: 40, roll: 0 },
  // 06 — immersion: pushing forward through the worlds
  { p: 0.74, pos: [-0.4, 0.7, 15.4], tgt: [0.0, 0.0, -1.0], fov: 40, roll: 0.02 },
  { p: 0.79, pos: [0.4, 0.3, 14.2], tgt: [0.0, 0.0, 0.0], fov: 38, roll: 0 },
  // 07 — the reveal build-up: product centred and lifted, type sits low
  { p: 0.82, pos: [0.0, 0.15, 13.8], tgt: [0.0, 0.1, 0.0], fov: 35, roll: 0 },
  { p: 0.84, pos: [0.4, 0.2, 12.6], tgt: [0.0, 0.0, 0.0], fov: 35, roll: 0.012 },
  { p: 0.87, pos: [-1.2, 0.15, 11.6], tgt: [0.05, -0.05, 0.0], fov: 34, roll: -0.02 },
  { p: 0.9, pos: [-2.0, 0.25, 11.0], tgt: [0.05, 0.05, 0.0], fov: 33, roll: -0.03 },
  // 08 — the final reveal: orbit into the hero composition
  { p: 0.932, pos: [-2.4, 0.35, 11.4], tgt: [0.05, 0.1, 0.0], fov: 33, roll: -0.02 },
  { p: 0.965, pos: [0.2, 0.55, 13.8], tgt: [-1.25, 0.35, 0.0], fov: 32, roll: 0.01 },
  { p: 1.0, pos: [2.2, 0.6, 14.0], tgt: [-1.2, 0.4, 0.0], fov: 31.5, roll: 0.015 },
];

/** Non-uniform Catmull-Rom on a scalar channel of the camera keys. */
function channel(get: (k: CameraKey) => number, p: number): number {
  const keys = CAMERA_KEYS;
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && p > keys[i + 1].p) i++;
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const k0 = keys[Math.max(0, i - 1)];
  const k3 = keys[Math.min(n - 1, i + 2)];
  const h = k2.p - k1.p || 1e-5;
  const s = clamp((p - k1.p) / h, 0, 1);
  const v0 = get(k0);
  const v1 = get(k1);
  const v2 = get(k2);
  const v3 = get(k3);
  const m1 = ((v2 - v0) / Math.max(1e-5, k2.p - k0.p)) * h;
  const m2 = ((v3 - v1) / Math.max(1e-5, k3.p - k1.p)) * h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * v1 + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * v2 + (s3 - s2) * m2;
}

export interface CameraPose {
  pos: [number, number, number];
  tgt: [number, number, number];
  fov: number;
  roll: number;
}

/** Sample the camera score, adapting framing for portrait screens. */
export function sampleCamera(p: number, out: CameraPose): CameraPose {
  let pos: [number, number, number] = [
    channel((k) => k.pos[0], p),
    channel((k) => k.pos[1], p),
    channel((k) => k.pos[2], p),
  ];
  let tgt: [number, number, number] = [
    channel((k) => k.tgt[0], p),
    channel((k) => k.tgt[1], p),
    channel((k) => k.tgt[2], p),
  ];
  let fov = channel((k) => k.fov, p);
  const roll = channel((k) => k.roll, p);

  const portrait = getPortrait();
  if (portrait) {
    // Product chapters: recentre laterally, pull back, and lift the product
    // into the upper half of the frame so the copy below stays readable.
    const product = Math.min(range(p, 0.095, 0.115), 1 - range(p, 0.46, 0.486));
    const reveal = Math.min(range(p, 0.805, 0.84), 1 - range(p, 0.925, 0.945));
    const finale = smoother(range(p, 0.94, 0.99));
    const weight = Math.max(product, reveal, finale);

    const tx = tgt[0] * (1 - 0.68 * weight);
    pos[0] = pos[0] * (1 - 0.42 * weight) + tx * 0.3 * weight;
    tgt[0] = tx;

    const pull = 1 + 0.22 * product + 0.16 * reveal + 0.34 * finale;
    const dx = pos[0] - tgt[0];
    const dy = pos[1] - tgt[1];
    const dz = pos[2] - tgt[2];
    pos = [tgt[0] + dx * pull, tgt[1] + dy * pull, tgt[2] + dz * pull];
    fov += 2.5 * product + 2 * reveal + 3 * finale;

    if (weight > 0.001) {
      const dist = Math.hypot(pos[0] - tgt[0], pos[1] - tgt[1], pos[2] - tgt[2]);
      const hh = dist * Math.tan((fov * Math.PI) / 360);
      // where the product would sit without correction
      const base = 0.5 + (tgt[1] / (2 * hh));
      const productY = p > 0.86 ? 0.3 : product > 0.5 ? 0.34 : 0.36;
      const want = base * (1 - weight) + productY * weight;
      const shift = (base - want) * 2 * hh;
      tgt[1] -= shift;
      pos[1] -= shift;
    }
  }

  if (calm) {
    // Reduced motion: two calm, static compositions (chapter set / closing
    // hero shot). The plates and typography still cross-fade with scroll.
    const inWorlds = range(p, 0.47, 0.5) * (1 - range(p, 0.83, 0.86));
    const hero = smoother(range(p, 0.86, 0.95));
    const chapterPos: [number, number, number] = [0, 0.35, 14.5 - 1.5 * (1 - inWorlds)];
    const chapterTgt: [number, number, number] = [0, -0.42 * (1 - inWorlds), 0];
    const heroPos: [number, number, number] = [0.4, 0.45, 14.4];
    const heroTgt: [number, number, number] = [-1.2, 0.22, 0];
    pos = [
      chapterPos[0] + (heroPos[0] - chapterPos[0]) * hero,
      chapterPos[1] + (heroPos[1] - chapterPos[1]) * hero,
      chapterPos[2] + (heroPos[2] - chapterPos[2]) * hero,
    ];
    tgt = [
      chapterTgt[0] + (heroTgt[0] - chapterTgt[0]) * hero,
      chapterTgt[1] + (heroTgt[1] - chapterTgt[1]) * hero,
      chapterTgt[2] + (heroTgt[2] - chapterTgt[2]) * hero,
    ];
    out.pos = pos;
    out.tgt = tgt;
    out.fov = 34 - hero;
    out.roll = 0;
    return out;
  }

  out.pos = pos;
  out.tgt = tgt;
  out.fov = fov;
  out.roll = roll;
  return out;
}

export const createPose = (): CameraPose => ({ pos: [0, 0, 12], tgt: [0, 0, 0], fov: 34, roll: 0 });

/** Where the two products live in the closing shot. */
export const finaleFor = (portrait: boolean) => (portrait ? FINALE.portrait : FINALE.landscape);
