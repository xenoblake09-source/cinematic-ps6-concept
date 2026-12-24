import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect } from "react";
import { calm } from "./quality";

gsap.registerPlugin(ScrollTrigger);

/** Imperative scroll controller, used by the chapter rail. */
export const scrollCtl: { lenis: Lenis | null } = { lenis: null };

export const scrollToProgress = (p: number, immediate = false) => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const y = Math.max(0, Math.min(max, p * max));
  if (scrollCtl.lenis) {
    scrollCtl.lenis.scrollTo(y, { duration: immediate ? 0 : 2.1, force: true, lock: true });
  } else {
    window.scrollTo({ top: y, behavior: calm || immediate ? "auto" : "smooth" });
  }
};

/**
 * Lenis smooth scrolling wired into GSAP's ticker and ScrollTrigger.
 * Native scrolling is kept for reduced-motion visitors.
 */
export function useSmoothScroll(active: boolean) {
  useEffect(() => {
    if (!active || calm) return;
    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.5,
      smoothWheel: true,
      syncTouch: false,
      gestureOrientation: "vertical",
      autoRaf: false,
    });
    scrollCtl.lenis = lenis;
    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      lenis.off("scroll", onScroll);
      gsap.ticker.remove(raf);
      lenis.destroy();
      if (scrollCtl.lenis === lenis) scrollCtl.lenis = null;
    };
  }, [active]);
}
