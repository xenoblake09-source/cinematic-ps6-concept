import gsap from "gsap";
import { useEffect, useRef, type CSSProperties } from "react";

/** Cinematic boot sequence. Exits upward like a lifting curtain. */
export function LoadingScreen({ progress, leaving }: { progress: number; leaving: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const pct = Math.round(progress * 100);

  useEffect(() => {
    const el = ref.current;
    if (!leaving || !el) return;
    gsap.set(el, { clipPath: "inset(0% 0% 0% 0%)" });
    const tl = gsap.timeline();
    tl.to(el.querySelectorAll(".loader__top, .loader__meta, .loader__center"), {
      autoAlpha: 0,
      y: -16,
      duration: 0.55,
      ease: "power2.inOut",
      stagger: 0.05,
    }).to(el, { clipPath: "inset(0% 0% 100% 0%)", duration: 1.05, ease: "power4.inOut" }, 0.42);
    return () => {
      tl.kill();
    };
  }, [leaving]);

  return (
    <div
      className="loader"
      ref={ref}
      role="status"
      aria-live="polite"
      aria-label={`Loading the experience, ${pct} percent`}
    >
      <div className="loader__aura" aria-hidden="true" />

      <div className="loader__top">
        <span className="t-micro">An unofficial next-generation concept</span>
        <span className="t-micro">Boot sequence</span>
      </div>

      <div className="loader__center">
        <svg className="loader__mark" viewBox="0 0 64 40" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="lg" x1="0" y1="0" x2="64" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ffffff" />
              <stop offset="0.55" stopColor="#9cc4ff" />
              <stop offset="1" stopColor="#2f6bff" />
            </linearGradient>
          </defs>
          <path d="M14 4 L32 4 L22 36 L4 36 Z" fill="url(#lg)" />
          <path d="M40 4 L58 4 L48 36 L30 36 Z" fill="url(#lg)" opacity="0.42" />
          <circle cx="61" cy="9" r="2.4" fill="#cfe2ff" />
        </svg>
        <h2 className="loader__title">
          Beyond
          <br />
          the Limits
        </h2>
        <p className="t-micro" style={{ letterSpacing: "0.4em" }}>
          PlayStation 6 — Concept experience
        </p>
        <div className="loader__bar" aria-hidden="true">
          <i style={{ "--lp": progress } as CSSProperties} />
        </div>
        <p className="t-fine">Sound is off by default. Enable it anytime from the top right.</p>
      </div>

      <div className="loader__meta">
        <span className="t-micro">Preparing light, form &amp; worlds</span>
        <span className="loader__num">
          {String(pct).padStart(2, "0")}
          <sup>%</sup>
        </span>
      </div>
    </div>
  );
}
