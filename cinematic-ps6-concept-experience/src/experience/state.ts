/**
 * Shared experience state.
 * A single mutable clock is driven by one GSAP ScrollTrigger timeline and read
 * by both the WebGL scene (per frame) and the DOM chrome. No React re-renders
 * happen while scrolling.
 */
export const clock = {
  /** Normalised scroll progress 0 → 1, scrubbed by GSAP. */
  p: 0,
  /** Seconds since the experience started (for ambient motion). */
  time: 0,
};

export type SceneId =
  | "void"
  | "awakening"
  | "form"
  | "controller"
  | "worlds"
  | "immersion"
  | "reveal"
  | "final";

export interface Scene {
  id: SceneId;
  chapter: string;
  label: string;
  start: number;
  end: number;
  /** Typography alignment class. */
  pos: string;
}

export const SCENES: Scene[] = [
  { id: "void", chapter: "01", label: "The Void", start: 0.0, end: 0.1, pos: "pos-c" },
  { id: "awakening", chapter: "02", label: "Awakening", start: 0.1, end: 0.22, pos: "pos-bl" },
  { id: "form", chapter: "03", label: "The Form", start: 0.22, end: 0.35, pos: "pos-tl" },
  { id: "controller", chapter: "04", label: "The Controller", start: 0.35, end: 0.48, pos: "pos-bl" },
  { id: "worlds", chapter: "05", label: "Worlds", start: 0.48, end: 0.68, pos: "pos-bl" },
  { id: "immersion", chapter: "06", label: "Immersion", start: 0.68, end: 0.82, pos: "pos-bl" },
  { id: "reveal", chapter: "07", label: "The Reveal", start: 0.82, end: 0.93, pos: "pos-c" },
  { id: "final", chapter: "08", label: "Beyond", start: 0.93, end: 1.0001, pos: "pos-final" },
];

/** Master timeline length in arbitrary GSAP time units (== progress × 100). */
export const TIMELINE_DURATION = 100;

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Normalised 0 → 1 position of p between a and b. */
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

export const smoothstep = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
/** Smooth 0 → 1 → 0 window inside [a, b]. */
export const window01 = (p: number, a: number, b: number, fade = 0.012) =>
  Math.min(range(p, a, a + fade), 1 - range(p, b - fade, b));

/** Smootherstep (quintic) for camera easing. */
export const smoother = (t: number) => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** Eased 0→1→0 pulse: 0 at a, 1 at peak, 0 at b. */
export const pulse = (p: number, a: number, peak: number, b: number) => {
  if (p <= a || p >= b) return 0;
  return p < peak ? smoother(range(p, a, peak)) : smoother(1 - range(p, peak, b));
};

export const sceneAt = (p: number): Scene => {
  for (let i = SCENES.length - 1; i >= 0; i--) {
    if (p >= SCENES[i].start) return SCENES[i];
  }
  return SCENES[0];
};

/** Discrete trigger points for the sound design (progress values). */
export const AUDIO_CUES = {
  awakening: 0.104,
  formReveal: 0.222,
  controller: 0.352,
  portal: 0.48,
  immersion: 0.682,
  collapse: 0.82,
  final: 0.932,
} as const;
