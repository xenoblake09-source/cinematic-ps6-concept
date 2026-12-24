import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CanvasBoundary } from "./components/CanvasBoundary";
import { Chrome } from "./components/Chrome";
import { FallbackStage } from "./components/FallbackStage";
import { LoadingScreen } from "./components/LoadingScreen";
import { Overlay } from "./components/Overlay";
import { preloadWorlds } from "./experience/assets";
import { fitHeadlines } from "./experience/fit";
import { sound } from "./experience/audio";
import { buildMasterTimeline } from "./experience/masterTimeline";
import { device } from "./experience/quality";
import { useSmoothScroll } from "./experience/scroll";
import { clock } from "./experience/state";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const ExperienceCanvas = lazy(() => import("./three/ExperienceCanvas"));

type Phase = "loading" | "revealing" | "live";

export default function App() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [canvasOk, setCanvasOk] = useState(device.gpu !== "none");
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /* ——— 1. decode the plates + fonts, keep the boot sequence on screen briefly ——— */
  useEffect(() => {
    let alive = true;
    const started = performance.now();
    const run = async () => {
      await preloadWorlds((v) => {
        if (alive) setProgress(v);
      });
      const hold = Math.max(0, 2000 - (performance.now() - started));
      await new Promise((r) => setTimeout(r, hold));
      if (alive) setPhase("revealing");
    };
    void run();
    return () => {
      alive = false;
    };
  }, []);

  /* ——— 2. lock native scrolling until the film is ready ——— */
  useEffect(() => {
    document.documentElement.style.overflow = phase === "live" ? "" : "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [phase]);

  /* ——— 3. while the curtain lifts, warm up the WebGL scene ——— */
  useEffect(() => {
    if (phase !== "revealing") return;
    const id = window.setTimeout(() => setPhase("live"), 1550);
    return () => window.clearTimeout(id);
  }, [phase]);

  /* ——— 4. Lenis smooth scrolling (native for reduced motion) ——— */
  useSmoothScroll(phase === "live");

  /* ——— 5. the single master timeline: 3D clock + all typography ——— */
  useEffect(() => {
    if (phase !== "live") return;
    const root = rootRef.current;
    const scrollEl = scrollRef.current;
    if (!root || !scrollEl) return;

    try {
      history.scrollRestoration = "manual";
    } catch {
      /* ignore */
    }

    // Begin a breath into the film so the opening headline is already emerging
    // as the curtain lifts. Everything still rewinds to zero when scrolling up.
    const max = scrollEl.offsetHeight - window.innerHeight;
    window.scrollTo(0, Math.round(Math.max(0, max) * 0.013));

    const master = buildMasterTimeline(root, scrollEl);
    const raf = requestAnimationFrame(() => master.refresh());
    const onLoad = () => master.refresh();
    window.addEventListener("load", onLoad);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", onLoad);
      master.destroy();
    };
  }, [phase, canvasOk]);

  /* ——— 5b. lock the editorial line breaks: shrink, never wrap ——— */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fit = () => fitHeadlines(root);
    fit();
    const t = window.setTimeout(fit, 300);
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onResize);
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    fonts?.ready?.then(fit).catch(() => undefined);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, [phase]);

  /* ——— 6. the generative score follows the scroll ——— */
  useEffect(() => {
    const tick = (_t: number, deltaMs: number) => {
      sound.update(clock.p, Math.min((deltaMs || 16) / 1000, 0.05));
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  const stage = (
    <div
      ref={rootRef}
      className="stage"
      role="region"
      aria-label="Beyond the Limits — an unofficial PlayStation 6 concept experience"
    >
      {canvasOk ? (
        <CanvasBoundary fallback={<FallbackStage />} onError={() => setCanvasOk(false)}>
          <Suspense fallback={null}>{phase !== "loading" && <ExperienceCanvas />}</Suspense>
        </CanvasBoundary>
      ) : (
        <FallbackStage />
      )}
      <div className="stage__scrim" aria-hidden="true" />
      <div className="stage__grain" aria-hidden="true" />
      <div className="stage__text">
        <Overlay />
      </div>
    </div>
  );

  return (
    <>
      {stage}
      <Chrome />
      {phase !== "live" && <LoadingScreen progress={progress} leaving={phase !== "loading"} />}
      <div ref={scrollRef} className="scrollSpace" aria-hidden="true" />
    </>
  );
}
