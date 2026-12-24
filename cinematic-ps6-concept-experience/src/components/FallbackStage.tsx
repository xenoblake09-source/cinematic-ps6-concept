import { useEffect, useRef, type CSSProperties } from "react";
import { WORLD_SRC, type WorldKey } from "../experience/assets";
import { clock, range } from "../experience/state";

/**
 * Lightweight 2D storyboard used when WebGL is unavailable or the 3D context
 * fails. The imagined worlds and all typography remain fully scroll-driven.
 */
const SHOTS: Array<{ key: WorldKey; start: number; end: number }> = [
  { key: "fantasy", start: 0.487, end: 0.566 },
  { key: "scifi", start: 0.56, end: 0.632 },
  { key: "apocalypse", start: 0.626, end: 0.69 },
  { key: "immersion", start: 0.682, end: 0.729 },
  { key: "fantasy", start: 0.724, end: 0.757 },
  { key: "scifi", start: 0.752, end: 0.786 },
  { key: "apocalypse", start: 0.78, end: 0.846 },
];

const fade = (p: number, a: number, b: number, f: number) =>
  Math.min(range(p, a, a + f), 1 - range(p, b - f, b));

export function FallbackStage() {
  const layers = useRef<Array<HTMLDivElement | null>>([]);
  const glow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = clock.p;
      for (let i = 0; i < SHOTS.length; i++) {
        const el = layers.current[i];
        if (!el) continue;
        const s = SHOTS[i];
        const o = Math.max(0, fade(p, s.start, s.end, 0.012));
        el.style.opacity = o.toFixed(3);
        const k = range(p, s.start, s.end);
        el.style.transform = `scale(${(1.1 - 0.06 * k).toFixed(4)}) translate3d(${((0.5 - k) * 1.2).toFixed(2)}%, 0, 0)`;
      }
      if (glow.current) {
        const product = 1 - Math.min(range(p, 0.46, 0.5), 1 - range(p, 0.84, 0.9));
        glow.current.style.opacity = (product * 0.85).toFixed(3);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="fallbackStage" aria-hidden="true">
      <div className="fallbackStage__glow" ref={glow} />
      {SHOTS.map((s, i) => (
        <div
          key={`${s.key}-${i}`}
          ref={(el) => {
            layers.current[i] = el;
          }}
          className="fallbackPlate"
          style={{ backgroundImage: `url(${WORLD_SRC[s.key]})` } as CSSProperties}
        />
      ))}
      <p className="fallbackStage__note t-fine">
        3D showcase unavailable on this device — showing the cinematic storyboard instead.
      </p>
    </div>
  );
}
