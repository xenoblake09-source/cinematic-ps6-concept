import { AUDIO_CUES, range, smoother, window01 } from "./state";

/**
 * Generative cinematic soundscape.
 *
 * Everything is synthesised in the browser with the Web Audio API, so there are
 * no large audio downloads and nothing can start before an explicit click.
 * Layers: a deep D-minor drone, breathing filtered air, a pad that opens in the
 * world chapters, sub-bass swells for the final reveal, plus one-shot impacts,
 * portal whooshes and controller-reconstruction ticks fired from scroll cues.
 */
type Cue = keyof typeof AUDIO_CUES;

const CUES: Cue[] = Object.keys(AUDIO_CUES) as Cue[];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private droneGain!: GainNode;
  private droneFilter!: BiquadFilterNode;
  private padGain!: GainNode;
  private padFilter!: BiquadFilterNode;
  private airGain!: GainNode;
  private airFilter!: BiquadFilterNode;
  private worldGain!: GainNode;
  private finalGain!: GainNode;
  private finalFilter!: BiquadFilterNode;
  private shimmerGain!: GainNode;
  private noiseBuffer!: AudioBuffer;
  private nodes: AudioScheduledSourceNode[] = [];
  private timer = 0;
  private prevP = 0;
  private listeners = new Set<(on: boolean) => void>();
  enabled = false;

  subscribe(fn: (on: boolean) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((l) => l(this.enabled));
  }

  /** Must be called from a user gesture. */
  async enable() {
    try {
      if (!this.ctx) this.build();
      const ctx = this.ctx!;
      if (ctx.state !== "running") await ctx.resume();
      const now = ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(1, now + 1.6);
      this.enabled = true;
      this.emit();
    } catch {
      this.enabled = false;
      this.emit();
    }
  }

  disable() {
    if (!this.ctx) {
      this.enabled = false;
      this.emit();
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0.0001, now + 0.6);
    this.enabled = false;
    this.emit();
    window.setTimeout(() => {
      if (!this.enabled && this.ctx && this.ctx.state === "running") void this.ctx.suspend();
    }, 750);
  }

  toggle() {
    if (this.enabled) this.disable();
    else void this.enable();
  }

  /** Soft confirmation tick when the visitor enables sound. */
  ping() {
    if (!this.ctx || !this.enabled) return;
    this.tone(587.33, 0.14, 1.6, 0.06);
    this.tone(880, 0.08, 1.2, 0.03);
  }

  private build() {
    const Ctor: typeof AudioContext =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor({ latencyHint: "playback" });
    this.ctx = ctx;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 22;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.3;
    limiter.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(limiter);

    // noise buffer (4s, looped) — used for air, whooshes, impacts, ticks
    const len = Math.floor(ctx.sampleRate * 4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = white * 0.6 + last * 2.4;
    }
    this.noiseBuffer = buf;

    /* — deep drone: D1, D2, A2 — */
    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = "lowpass";
    this.droneFilter.frequency.value = 220;
    this.droneFilter.Q.value = 0.9;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.13;
    this.droneFilter.connect(this.droneGain).connect(this.master);

    const droneSpecs: Array<[number, OscillatorType, number]> = [
      [36.71, "sine", 0.55],
      [73.42, "triangle", 0.22],
      [73.42, "sine", 0.3],
      [110.0, "sawtooth", 0.05],
      [146.83, "sine", 0.06],
    ];
    droneSpecs.forEach(([freq, type, gain], i) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = i === 2 ? 7 : i === 3 ? -9 : 0;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(this.droneFilter);
      osc.start();
      this.nodes.push(osc);
      // slow beating
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.035 + i * 0.017;
      const lg = ctx.createGain();
      lg.gain.value = 0.16 * gain;
      lfo.connect(lg).connect(g.gain);
      lfo.start();
      this.nodes.push(lfo);
    });

    /* — pad: Dm add9, opens in the world chapters — */
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = "lowpass";
    this.padFilter.frequency.value = 420;
    this.padFilter.Q.value = 0.6;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.0001;
    this.padFilter.connect(this.padGain).connect(this.master);
    ([146.83, 220.0, 261.63, 349.23, 440.0] as const).forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sawtooth" : "triangle";
      osc.frequency.value = freq;
      osc.detune.value = (i - 2) * 5;
      const g = ctx.createGain();
      g.gain.value = 0.11 / (1 + i * 0.5);
      osc.connect(g).connect(this.padFilter);
      osc.start();
      this.nodes.push(osc);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.023;
      const lg = ctx.createGain();
      lg.gain.value = 0.05;
      lfo.connect(lg).connect(g.gain);
      lfo.start();
      this.nodes.push(lfo);
    });

    /* — air: slow filtered noise — */
    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = "bandpass";
    this.airFilter.frequency.value = 760;
    this.airFilter.Q.value = 0.55;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.018;
    this.airFilter.connect(this.airGain).connect(this.master);
    const air = ctx.createBufferSource();
    air.buffer = buf;
    air.loop = true;
    air.connect(this.airFilter);
    air.start();
    this.nodes.push(air);
    const airLfo = ctx.createOscillator();
    airLfo.frequency.value = 0.06;
    const airLg = ctx.createGain();
    airLg.gain.value = 260;
    airLfo.connect(airLg).connect(this.airFilter.frequency);
    airLfo.start();
    this.nodes.push(airLfo);

    /* — worlds layer: brighter open fifth, wide stereo-ish detune — */
    const worldFilter = ctx.createBiquadFilter();
    worldFilter.type = "lowpass";
    worldFilter.frequency.value = 1600;
    this.worldGain = ctx.createGain();
    this.worldGain.gain.value = 0.0001;
    worldFilter.connect(this.worldGain).connect(this.master);
    ([293.66, 440.0, 587.33, 880.0] as const).forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = freq;
      osc.detune.value = i * 4 - 6;
      const g = ctx.createGain();
      g.gain.value = 0.05 / (1 + i * 0.8);
      osc.connect(g).connect(worldFilter);
      osc.start();
      this.nodes.push(osc);
    });

    /* — final reveal: sub-bass ladder + high shimmer — */
    this.finalFilter = ctx.createBiquadFilter();
    this.finalFilter.type = "lowpass";
    this.finalFilter.frequency.value = 180;
    this.finalFilter.Q.value = 0.8;
    this.finalGain = ctx.createGain();
    this.finalGain.gain.value = 0.0001;
    this.finalFilter.connect(this.finalGain).connect(this.master);
    ([30.87, 46.25, 61.74, 92.5] as const).forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? "sine" : "triangle";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.7 : i === 1 ? 0.3 : 0.14;
      osc.connect(g).connect(this.finalFilter);
      osc.start();
      this.nodes.push(osc);
    });
    this.shimmerGain = ctx.createGain();
    this.shimmerGain.gain.value = 0.0001;
    this.shimmerGain.connect(this.master);
    ([1174.66, 1760.0, 2349.32] as const).forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.035 / (1 + i * 1.2);
      const trem = ctx.createOscillator();
      trem.frequency.value = 0.11 + i * 0.07;
      const tg = ctx.createGain();
      tg.gain.value = 0.02;
      trem.connect(tg).connect(g.gain);
      osc.connect(g).connect(this.shimmerGain);
      osc.start();
      trem.start();
      this.nodes.push(osc, trem);
    });
  }

  private setParam(node: AudioParam, value: number, time = 0.35) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    node.setTargetAtTime(value, now, time);
  }

  /** Called every frame from the experience loop. */
  update(p: number, dt: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    // fire one-shot cues when scroll crosses them
    for (const cue of CUES) {
      const t = AUDIO_CUES[cue];
      const forward = this.prevP < t && p >= t;
      const backward = this.prevP > t && p <= t;
      if (forward) this.fire(cue, 1);
      else if (backward) this.fire(cue, -1);
    }
    this.prevP = p;
    if (!this.enabled || ctx.state !== "running") return;

    const worlds = window01(p, 0.47, 0.835, 0.03);
    const finale = smoother(range(p, 0.86, 0.945)) * (1 - 0.55 * range(p, 0.995, 1));
    const awakening = window01(p, 0.09, 0.235, 0.02);
    const controller = window01(p, 0.34, 0.495, 0.02);
    const shrink = 1 - 0.65 * range(p, 0.985, 1);

    this.setParam(this.droneGain.gain, (0.13 + 0.05 * worlds + 0.03 * finale) * shrink);
    this.setParam(this.droneFilter.frequency, 190 + 170 * worlds + 260 * finale + 90 * awakening + 60 * controller);
    this.setParam(this.padGain.gain, (0.0001 + 0.075 * worlds + 0.05 * controller + 0.085 * finale) * shrink);
    this.setParam(this.padFilter.frequency, 380 + 700 * worlds + 900 * finale + 150 * controller);
    this.setParam(this.airGain.gain, (0.016 + 0.03 * worlds + 0.012 * awakening) * shrink);
    this.setParam(this.airFilter.frequency, 700 + 900 * worlds);
    this.setParam(this.worldGain.gain, (0.0001 + 0.05 * worlds) * shrink);
    this.setParam(this.finalGain.gain, (0.0001 + 0.105 * smoother(range(p, 0.9, 0.95))) * shrink, 0.5);
    this.setParam(this.finalFilter.frequency, 150 + 320 * range(p, 0.9, 0.97));
    this.setParam(this.shimmerGain.gain, (0.0001 + 0.05 * smoother(range(p, 0.925, 0.985))) * shrink);

    // low-frequency motion trails for controller separation / reconstruction
    if (p > 0.385 && p < 0.445) {
      this.timer += dt;
      // steady mechanical cadence while the controller layers are separated
      if (this.timer > 0.2) {
        this.timer = 0;
        this.tick(0.4 + 0.4 * Math.random());
      }
    } else {
      this.timer = 0;
    }
  }

  private fire(cue: Cue, dir: number) {
    switch (cue) {
      case "awakening":
        this.impact(0.5 * dir, 0.075);
        this.tone(146.83, 0.2, 0.08, 4.5);
        break;
      case "formReveal":
        this.impact(0.72 * dir, 0.07);
        this.whoosh(0.42 * dir, 0.7);
        break;
      case "controller":
        this.impact(0.6 * dir, 0.08);
        this.tone(293.66, 0.16, 0.1, 3.2);
        break;
      case "portal":
        this.whoosh(0.95 * dir, 1.0);
        this.impact(0.8 * dir, 0.1);
        break;
      case "immersion":
        this.impact(0.55 * dir, 0.06);
        this.tone(440, 0.14, 0.07, 2.8);
        break;
      case "collapse":
        this.whoosh(0.8 * dir, 1.1);
        this.impact(0.65 * dir, 0.085);
        break;
      case "final":
        this.impact(1.0 * dir, 0.12);
        this.tone(1174.66, 0.12, 0.09, 4.5);
        this.tone(587.33, 0.18, 0.09, 5);
        break;
    }
  }

  /** Sub-bass impact with a filtered air burst. */
  private impact(strength: number, airAmount: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const s = Math.max(0.05, Math.abs(strength));
    const dur = 2.4;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + dur * 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.55 * s, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.05);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    n.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(1400, now);
    f.frequency.exponentialRampToValueAtTime(180, now + 1.4);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(airAmount * s, now + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    n.connect(f).connect(ng).connect(this.master);
    n.start(now);
    n.stop(now + 1.7);
  }

  private tone(freq: number, gain: number, decay = 1.4, length = 3) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + decay * length);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + decay * length + 0.05);
  }

  /** Band-swept noise for portal / collapse transitions. */
  private whoosh(strength: number, length: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 2.2 * length;
    const s = Math.max(0.08, Math.abs(strength));
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.5;
    f.frequency.setValueAtTime(160, now);
    f.frequency.exponentialRampToValueAtTime(3200, now + dur * 0.55);
    f.frequency.exponentialRampToValueAtTime(240, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.17 * s, now + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  /** Mechanical-feeling click for the controller's component choreography. */
  private tick(strength = 0.6) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1500 + Math.random() * 2600;
    f.Q.value = 7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.055 * strength, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    src.connect(f).connect(g).connect(this.master);
    src.start(now, Math.random() * 3);
    src.stop(now + 0.14);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.08);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.03 * strength, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(og).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  dispose() {
    try {
      this.nodes.forEach((n) => n.stop());
      this.nodes = [];
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.enabled = false;
  }
}

export const sound = new SoundEngine();
