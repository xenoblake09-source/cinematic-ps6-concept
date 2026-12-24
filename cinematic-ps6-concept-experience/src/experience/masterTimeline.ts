import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { calm } from "./quality";
import { clock, SCENES, TIMELINE_DURATION, type SceneId } from "./state";

gsap.registerPlugin(ScrollTrigger);

export interface MasterTimeline {
  /** Recalculate scroll positions (call after fonts / images settle). */
  refresh: () => void;
  /** Remove every tween, ScrollTrigger and inline style. */
  destroy: () => void;
}

/**
 * ONE ScrollTrigger drives everything.
 *
 * The timeline scrubs `clock.p` from 0 → 1 over a 100-unit timeline; each scene
 * owns a defined window (see SCENES) with an entrance, a focal hold and an exit.
 * Character-level typography reveals are placed on the same timeline, so
 * scrolling backwards rewinds the film exactly.
 */
export function buildMasterTimeline(root: HTMLElement, scrollEl: HTMLElement): MasterTimeline {
  const S = TIMELINE_DURATION;

  const ctx = gsap.context(() => {
    gsap.set(clock, { p: 0 });

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: scrollEl,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });

    // The 3D film reel.
    tl.to(clock, { p: 1, duration: S, ease: "none" }, 0);

    const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-scene]"));

    for (const block of blocks) {
      const id = block.dataset.scene as SceneId;
      const scene = SCENES.find((s) => s.id === id);
      if (!scene) continue;

      const t0 = scene.start * S;
      const t1 = scene.end * S;
      const span = t1 - t0;
      const isFinal = id === "final";
      const isVoid = id === "void";

      const chars = Array.from(block.querySelectorAll<HTMLElement>(".char"));
      const kicker = block.querySelector<HTMLElement>("[data-kicker]");
      const rule = block.querySelector<HTMLElement>("[data-rule]");
      const subs = Array.from(block.querySelectorAll<HTMLElement>("[data-sub]"));
      const extras = Array.from(block.querySelectorAll<HTMLElement>("[data-extra]"));
      const stage = block.querySelector<HTMLElement>("[data-stage]");

      gsap.set(block, { autoAlpha: 0, y: 0 });

      /* —— entrance —— */
      tl.fromTo(
        block,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: isVoid ? 1.4 : 1.1, ease: "power1.out", immediateRender: false },
        t0 + (isVoid ? 0 : span * 0.015)
      );

      if (chars.length) {
        tl.fromTo(
          chars,
          {
            yPercent: calm ? 35 : 116,
            opacity: 0,
            rotateX: calm ? 0 : -38,
            transformOrigin: "50% 100%",
          },
          {
            yPercent: 0,
            opacity: 1,
            rotateX: 0,
            duration: span * 0.17,
            ease: "power3.out",
            stagger: { amount: span * (calm ? 0.06 : isVoid ? 0.16 : 0.12), from: "start" },
            immediateRender: true,
          },
          t0 + span * (isVoid ? 0.035 : 0.055)
        );
      }

      if (kicker) {
        tl.fromTo(
          kicker,
          { autoAlpha: 0, x: calm ? 0 : -22 },
          { autoAlpha: 1, x: 0, duration: span * 0.15, ease: "power2.out", immediateRender: false },
          t0 + span * 0.03
        );
      }
      if (rule) {
        tl.fromTo(
          rule,
          { scaleX: 0 },
          { scaleX: 1, duration: span * 0.24, ease: "power2.inOut", immediateRender: false },
          t0 + span * 0.1
        );
      }
      if (subs.length) {
        tl.fromTo(
          subs,
          { autoAlpha: 0, y: calm ? 0 : 22 },
          {
            autoAlpha: 1,
            y: 0,
            duration: span * 0.18,
            ease: "power2.out",
            stagger: span * 0.028,
            immediateRender: false,
          },
          t0 + span * 0.28
        );
      }
      if (extras.length) {
        tl.fromTo(
          extras,
          { autoAlpha: 0, clipPath: "inset(0 100% 0 0)" },
          {
            autoAlpha: 1,
            clipPath: "inset(0 0% 0 0)",
            duration: span * 0.2,
            ease: "power2.inOut",
            stagger: span * 0.022,
            immediateRender: false,
          },
          t0 + span * 0.34
        );
      }

      /* —— scene-specific choreography —— */
      if (id === "worlds") {
        // three fictional worlds, each with its own label window
        for (let w = 0; w < 3; w++) {
          const label = block.querySelector<HTMLElement>(`[data-world="${w}"]`);
          if (!label) continue;
          const start = 0.502 + w * 0.066;
          const end = start + 0.056;
          gsap.set(label, { autoAlpha: 0 });
          tl.fromTo(
            label,
            { autoAlpha: 0, x: calm ? 0 : 26 },
            { autoAlpha: 1, x: 0, duration: 1.2, ease: "power2.out", immediateRender: false },
            start * S
          );
          tl.to(label, { autoAlpha: 0, x: calm ? 0 : -18, duration: 0.9, ease: "power1.in" }, end * S - 0.9);
        }
      }
      if (id === "immersion") {
        // rapid visual "chapters" — each label marks a different feeling
        for (let w = 0; w < 4; w++) {
          const label = block.querySelector<HTMLElement>(`[data-cycle="${w}"]`);
          if (!label) continue;
          const start = 0.694 + w * 0.027;
          const end = start + 0.027;
          gsap.set(label, { autoAlpha: 0 });
          tl.fromTo(
            label,
            { autoAlpha: 0, y: calm ? 0 : 14 },
            { autoAlpha: 1, y: 0, duration: 1.0, ease: "power2.out", immediateRender: false },
            start * S
          );
          tl.to(label, { autoAlpha: 0, y: calm ? 0 : -10, duration: 0.8, ease: "power1.in" }, end * S - 0.8);
        }
      }
      if (isFinal) {
        // cinematic pause, then the identity signature emerges as one unit
        if (stage) {
          tl.fromTo(
            stage,
            { autoAlpha: 0, y: calm ? 0 : 30, filter: calm ? "none" : "blur(10px)" },
            { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: span * 0.3, ease: "power2.out", immediateRender: false },
            t0 + span * 0.36
          );
        }
      }

      /* —— exit (everything except the final frame) —— */
      if (!isFinal) {
        tl.to(
          block,
          { autoAlpha: 0, y: calm ? 0 : -34, duration: span * 0.14, ease: "power1.in" },
          t1 - span * 0.16
        );
      }
    }
  }, root);

  return {
    refresh: () => ScrollTrigger.refresh(),
    destroy: () => {
      ctx.revert();
      clock.p = 0;
    },
  };
}
