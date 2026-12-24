# PLAYSTATION 6 — BEYOND THE LIMITS

**An unofficial, fan-made next-generation console concept experience.**

One continuous vertical scroll drives an eight-chapter cinematic product film: a single persistent
WebGL scene, a spline-scored camera, a real-time procedural console and controller, four imagined
worlds, character-level editorial typography and a generative score.

> This is a fictional concept. It is not affiliated with, endorsed by or associated with Sony
> Interactive Entertainment. "PlayStation" is a trademark of its respective owner. No hardware
> specifications, release dates, prices or product features are stated, and the worlds shown are
> fictional visual demonstrations — not game titles.

---

## The film

| # | Chapter | Scroll | What happens |
|---|---------|--------|--------------|
| 01 | The Void | 0–10% | A pin-prick of blue light opens in the dark; "THE FUTURE IS WAITING." |
| 02 | The Awakening | 10–22% | The concept console emerges from black, a light seam sweeping its contours. |
| 03 | The Form | 22–35% | Orbit, macro and explode views: outer shell and obsidian core separate, then reassemble. |
| 04 | The Controller | 35–48% | An original controller concept arrives, separates into 13 choreographed parts, reveals its internals and rebuilds. |
| 05 | Worlds Beyond Imagination | 48–68% | The console becomes a gateway; an iris opens into Fantasy, Sci-Fi and Apocalyptic worlds. |
| 06 | The Power of Immersion | 68–82% | A faster montage through the worlds, synced to four typed "moments". |
| 07 | The Reveal | 82–93% | The last world scatters into data motes; the lights die back; the product reforms. |
| 08 | Play Has No Limits | 93–100% | Full hero reveal: console and controller together, product identity, closing fade. |

## Controls

- **Scroll / trackpad / touch** — scrubs the entire film, both directions.
- **SOUND OFF / ON** (top right) — the score is muted by default and only starts from an explicit click.
- **Chapter rail** (right edge) — jumps between chapters; every control is keyboard reachable.
- Reduced-motion preference is respected (calm camera, no continuous grain/animation, native scrolling).

## Architecture

```
src/
  App.tsx                     loading → curtain → live; the single master timeline mount
  index.css                   design system: typography, scrims, chrome, loader, world labels
  components/
    LoadingScreen.tsx         boot sequence, exits as a lifting curtain
    Chrome.tsx                persistent minimal UI, rAF-driven (no re-renders while scrolling)
    Overlay.tsx               all eight chapters of typography (`.char` spans)
    FallbackStage.tsx         lightweight 2D storyboard when WebGL is unavailable
    CanvasBoundary.tsx        error boundary → graceful fallback
  experience/
    state.ts                  shared mutable clock, scene ranges, easing helpers, audio cue points
    camera.ts                 camera score: non-uniform Catmull-Rom over keyed shots + portrait adapt
    masterTimeline.ts         ONE GSAP ScrollTrigger timeline → clock.p + every text reveal
    scroll.ts                 Lenis wired into the GSAP ticker and ScrollTrigger
    quality.ts                tier detection (GPU / cores / memory / reduced motion / save-data)
    assets.ts                 plate decoding + font readiness
    audio.ts                  generative Web Audio score (drone, pad, sub, air, cues)
    layout.ts, fit.ts         finale layout constants, headline auto-fit
  three/
    ExperienceCanvas.tsx      persistent <Canvas>, camera rig, adaptive DPR
    Studio.tsx                procedural Lightformer IBL, animated rig, bloom + vignette
    ConsoleModel.tsx          procedural concept console (two blades, vent, fins, glow seam)
    ControllerModel.tsx       procedural controller concept, 13 rigged component groups
    WorldPlates.tsx           camera-locked matte plates with grade / iris / dissolve shader
    Particles.tsx             instanced dust field + camera-space warp motes (custom GLSL)
    VoidLight.tsx             the opening light and portal bloom (custom GLSL)
    materials.ts              shared PBR set, bevel extrusion helpers, additive glow shader
  assets/
    worlds/*.jpg              four original AI-generated concept plates
    fonts/*.woff2             Archivo (variable width/weight) + JetBrains Mono (latin subsets)
```

### Why one timeline

`masterTimeline.ts` builds a single scrubbed GSAP timeline. Its first tween writes `clock.p`
(0 → 1) over 100 units; every scene owns a window of that timeline for its entrance, focal hold
and exit. The WebGL objects, camera, lights, particles and audio read `clock.p` in their own frame
loops, so there is exactly one source of truth and scrubbing backwards rewinds the film exactly.
No ScrollTrigger competes with another, and everything is created inside a `gsap.context()` that is
reverted on unmount.

### Camera

`camera.ts` is a shot list. Each key holds position, target, FOV and roll; channels are interpolated
with a non-uniform Catmull-Rom spline so the camera flows between scenes without cuts. Product shots
are composed so the object sits in the right half while type occupies the left. Portrait screens are
re-framed analytically: the product is recentred, pulled back and lifted into the upper half, with
the copy underneath.

### 3D

The console and controller are **real, interactive 3D models generated procedurally at runtime**
(extruded 2D outlines, lathe caps, tori, capsules, boxes) with a shared PBR material set. This
replaces a Blender-authored asset pipeline: it keeps the deliverable a single self-contained HTML
file with nothing large to fetch or decode, while still supporting orbit, camera orbit, close-up
inspection, component separation and reconstruction, and lighting changes through scroll.

The four worlds are original concept paintings (AI-generated for this project), decoded once during
the loader and drawn on camera-locked quads with a custom GLSL pass for grading, portal iris and a
particle dissolve. Only the plates needed for the current shot are visible; no environment is loaded
while it is off-screen.

Post-processing is a single `EffectComposer` with mipmap blur bloom (threshold 0.6) and, on high-tier
GPUs only, a light vignette.

## Quality & performance

`?q=high|balanced|low` overrides detection.

| Tier | Detection | DPR cap | Particles | Post FX | Geometry |
|------|-----------|---------|-----------|---------|----------|
| high | discrete GPU, ≥6 cores | 2.0 | 1500 | bloom + vignette | full segments |
| balanced | integrated GPU / 4–6 cores / mobile with ≥6 cores | 1.5 | 800 | bloom | medium segments |
| low | mobile, save-data, software GL | 1.1 | 380 | none | reduced segments |

- Adaptive resolution on high-tier: samples FPS every 2.4 s and nudges DPR toward 60 fps.
- Particles are two GPU point systems; all drift, orbit and convergence happen in the vertex shader.
- Plates share four textures, decoded before the curtain lifts; the canvas is only created after
  loading to avoid blocking the boot sequence.
- If WebGL is missing or the context throws, the error boundary swaps in a scroll-driven 2D
  storyboard — the film still plays.
- Reduced motion: calm two-composition camera, no grain or looping CSS animation, no bloom, fewer
  particles, Lenis disabled in favour of native scrolling.

## Sound

`audio.ts` synthesises everything (no audio downloads): a beaten D-minor drone, filtered air, a pad
and worlds layer that open through chapters 05–06, a sub-bass final ladder with high shimmer, and
one-shot impacts, whooshes and mechanical ticks fired from scroll cue points — forwards or backwards.
Muted by default; the AudioContext is only built inside the click handler.

## Running

```bash
npm install
npm run dev      # local dev
npm run build    # single-file production build → dist/index.html
npm run preview
```

## Assets & credits

- Type: Archivo and JetBrains Mono (SIL Open Font License), via `@fontsource-variable`.
- Concept plates: generated for this project with an image model; no third-party artwork.
- Everything else — models, shaders, lighting, sound, timeline — is original code in this repository.
