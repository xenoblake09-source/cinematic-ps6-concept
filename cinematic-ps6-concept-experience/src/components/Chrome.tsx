import { useEffect, useRef, useState } from "react";
import { sound } from "../experience/audio";
import { scrollToProgress } from "../experience/scroll";
import { SCENES, clock, range, sceneAt, smoother } from "../experience/state";

const MARK = (
  <svg width="22" height="14" viewBox="0 0 64 40" fill="none" aria-hidden="true">
    <path d="M14 4 L32 4 L22 36 L4 36 Z" fill="currentColor" opacity="0.92" />
    <path d="M40 4 L58 4 L48 36 L30 36 Z" fill="currentColor" opacity="0.38" />
    <circle cx="61" cy="9" r="2.4" fill="currentColor" />
  </svg>
);

/**
 * Persistent minimal UI: identity, sound control, a vertical chapter rail,
 * sequence progress, a scroll cue and the closing fade. Updated from a single
 * rAF loop writing straight to the DOM — no re-renders while scrolling.
 */
export function Chrome() {
  const [on, setOn] = useState(sound.enabled);
  const [active, setActive] = useState("void");
  const pctRef = useRef<HTMLSpanElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const lastScene = useRef("void");

  useEffect(() => {
    const unsubscribe = sound.subscribe(setOn);
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = clock.p;
      if (pctRef.current) pctRef.current.textContent = String(Math.min(100, Math.round(p * 100))).padStart(2, "0");
      if (cueRef.current) cueRef.current.style.opacity = String(1 - smoother(range(p, 0.002, 0.022)));
      if (fadeRef.current) fadeRef.current.style.opacity = String(0.34 * smoother(range(p, 0.99, 1)));
      const s = sceneAt(p);
      if (s.id !== lastScene.current) {
        lastScene.current = s.id;
        setActive(s.id);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleSound = async () => {
    if (sound.enabled) {
      sound.disable();
      return;
    }
    await sound.enable();
    sound.ping();
  };

  return (
    <div className="chrome">
      <div className="chrome__fade" ref={fadeRef} aria-hidden="true" />

      <div className="chrome__brand">
        {MARK}
        <span>
          Beyond the Limits
          <small>PlayStation 6 · Unofficial Concept</small>
        </span>
      </div>

      <button
        type="button"
        className="chrome__sound"
        data-on={on}
        onClick={() => void toggleSound()}
        aria-pressed={on}
        aria-label={on ? "Mute cinematic sound" : "Enable cinematic sound"}
      >
        <span className="eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        {on ? "Sound on" : "Sound off"}
      </button>

      <nav className="chrome__rail" aria-label="Chapters">
        {SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            data-active={active === s.id}
            onClick={() => scrollToProgress(s.start + (s.end - s.start) * 0.62)}
            aria-label={`Chapter ${s.chapter}: ${s.label}`}
          >
            <span>{s.label}</span>
            <i aria-hidden="true" />
          </button>
        ))}
      </nav>

      <div className="chrome__pct" aria-hidden="true">
        <em>Sequence</em>
        <b>
          <span ref={pctRef}>00</span>%
        </b>
      </div>

      <div className="chrome__cue" ref={cueRef} aria-hidden="true">
        <span>Scroll to begin</span>
        <i />
      </div>

      <p className="chrome__legal">
        Unofficial fan-made concept. Not affiliated with Sony Interactive Entertainment. All designs and worlds are
        fictional.
      </p>
    </div>
  );
}
