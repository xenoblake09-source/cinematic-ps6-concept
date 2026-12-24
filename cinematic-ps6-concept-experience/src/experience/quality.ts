/**
 * Device / quality detection. Computed once, synchronously, before the canvas
 * is created so the renderer can be configured correctly from the first frame.
 */
export type Tier = "high" | "balanced" | "low";

export interface DeviceProfile {
  tier: Tier;
  portrait: boolean;
  isTouch: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
  saveData: boolean;
  dpr: number;
  particles: number;
  shadows: boolean;
  postFx: boolean;
  band: number;
  gpu: string;
  cores: number;
}

const GPU_TIERS: Array<[RegExp, number]> = [
  [/rtx\s?(20|30|40|50)|radeon\s?rx\s?(6|7|9)|apple\s?m[1-9]|arc\s?a/, 3],
  [/gtx\s?(16|10)|radeon\s?rx\s?(5|5000|6000)|iris\s?xe|uhd\s?7/, 2],
  [/intel|hd\s?graphics|mali|adreno|swiftshader|llvmpipe|software/, 1],
];

function gpuTier(): { score: number; name: string } {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return { score: 0, name: "none" };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    let score = 2;
    for (const [re, s] of GPU_TIERS) {
      if (re.test(name.toLowerCase())) {
        score = s;
        break;
      }
    }
    if (maxTex < 4096) score = Math.min(score, 1);
    const lose = gl.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    return { score, name };
  } catch {
    return { score: 1, name: "" };
  }
}

export function detectDevice(): DeviceProfile {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isTouch = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  const isMobile = /android|iphone|ipad|ipod|mobile|silk|kindle|opera mini/i.test(ua) || (isTouch && Math.min(screen.width, screen.height) < 820);
  const portrait = typeof window !== "undefined" ? window.innerHeight > window.innerWidth * 1.05 : false;
  const reducedMotion =
    typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const saveData = !!nav.connection?.saveData;
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  const gpu = gpuTier();

  let tier: Tier = "high";
  if (isMobile) tier = gpu.score >= 2 && cores >= 6 ? "balanced" : "low";
  else if (gpu.score <= 1 || cores <= 4 || mem <= 4) tier = "balanced";
  if (gpu.score === 0) tier = "low";

  // Manual override for testing / slow connections: ?q=low|balanced|high
  try {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q === "low" || q === "balanced" || q === "high") tier = q;
  } catch {
    /* ignore */
  }
  if (saveData) tier = "low";

  const dprCap = tier === "high" ? 2 : tier === "balanced" ? 1.5 : 1.1;
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, dprCap) : 1;

  return {
    tier,
    portrait,
    isTouch,
    isMobile,
    reducedMotion,
    saveData,
    dpr,
    particles: tier === "high" ? 1500 : tier === "balanced" ? 800 : 380,
    shadows: tier === "high",
    postFx: tier !== "low" && !reducedMotion,
    band: tier === "high" ? 34 : 40,
    gpu: gpu.name,
    cores,
  };
}

export const device: DeviceProfile = detectDevice();

export const isHigh = device.tier === "high";
export const isLow = device.tier === "low";
/** True when the visitor asked for less motion. */
export const calm = device.reducedMotion;

/** External store for portrait-orientation changes (used for camera framing). */
type Listener = (portrait: boolean) => void;
const portraitListeners = new Set<Listener>();
let portraitState = device.portrait;

export const setPortrait = (v: boolean) => {
  if (v === portraitState) return;
  portraitState = v;
  portraitListeners.forEach((l) => l(v));
};
export const getPortrait = () => portraitState;
export const subscribePortrait = (l: Listener) => {
  portraitListeners.add(l);
  return () => portraitListeners.delete(l);
};

if (typeof window !== "undefined") {
  window.addEventListener(
    "resize",
    () => setPortrait(window.innerHeight > window.innerWidth * 1.05),
    { passive: true }
  );
}
