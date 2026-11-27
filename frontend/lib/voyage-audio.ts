/**
 * Sound for the voyage screen, synthesized with the Web Audio API (no audio files):
 *
 * - the ocean ambience: looping noise shaped into swells. "sailing" is the open sea
 *   under way (bigger, faster swells and hull wash); "harbor" is calm water lapping
 *   at the pier, used while boarding and after docking.
 * - the arrival "ting": a small bell when the arrival caption pops up.
 *
 * Browsers only start audio after the person has interacted with the page; the
 * context is resumed on the next pointer/key press if it starts suspended.
 */

export type OceanMode = "sailing" | "harbor";

const SOUND_PREF_KEY = "overseas.voyageSound";

const CHIME_VOLUME = 0.22;
const AMBIENCE_VOLUME = 0.5;
const MODE_RAMP_SECONDS = 2.5;

// Bell-like partials: [frequency ratio, relative gain, decay seconds]
const BELL_PARTIALS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 1.4],
  [2.76, 0.42, 0.7],
  [5.4, 0.16, 0.35],
];
const BELL_BASE_HZ = 1318.5; // E6

type OceanParams = {
  rumbleGain: number;
  surfGain: number;
  surfCutoffHz: number;
  swellHz: number;
  swellDepth: number;
  washGain: number;
};

const OCEAN_PARAMS: Record<OceanMode, OceanParams> = {
  sailing: {
    rumbleGain: 0.55,
    surfGain: 0.32,
    surfCutoffHz: 1100,
    swellHz: 0.19,
    swellDepth: 0.26,
    washGain: 0.16,
  },
  harbor: {
    rumbleGain: 0.28,
    surfGain: 0.2,
    surfCutoffHz: 650,
    swellHz: 0.11,
    swellDepth: 0.17,
    washGain: 0,
  },
};

let sharedContext: AudioContext | null = null;

const getAudioContext = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  sharedContext ??= new Ctor();
  return sharedContext;
};

/** Resume a suspended context now if allowed, otherwise on the next interaction. */
const ensureRunning = (ctx: AudioContext) => {
  if (ctx.state !== "suspended") return;
  void ctx.resume().catch(() => undefined);
  const resumeOnGesture = () => {
    void ctx.resume().catch(() => undefined);
    window.removeEventListener("pointerdown", resumeOnGesture);
    window.removeEventListener("keydown", resumeOnGesture);
  };
  window.addEventListener("pointerdown", resumeOnGesture);
  window.addEventListener("keydown", resumeOnGesture);
};

export const loadSoundEnabled = (): boolean => {
  try {
    return window.localStorage.getItem(SOUND_PREF_KEY) !== "off";
  } catch {
    return true;
  }
};

export const saveSoundEnabled = (enabled: boolean) => {
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? "on" : "off");
  } catch {
    // Private mode: the choice just isn't remembered.
  }
};

/** Plays the arrival "ting". Never throws: a blocked sound is silently skipped. */
export const playArrivalChime = () => {
  const ctx = getAudioContext();
  if (!ctx) return;
  ensureRunning(ctx);

  const start = ctx.currentTime + 0.01;
  const master = ctx.createGain();
  master.gain.value = CHIME_VOLUME;
  master.connect(ctx.destination);

  for (const [ratio, gain, decay] of BELL_PARTIALS) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = BELL_BASE_HZ * ratio;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    osc.connect(env).connect(master);
    osc.start(start);
    osc.stop(start + decay + 0.05);
  }
};

/** Brown-ish noise (integrated white noise): deep, soft, like distant water. */
const createNoiseBuffer = (ctx: AudioContext, seconds: number, brown: boolean) => {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white * 0.5;
    }
  }
  return buffer;
};

const createLoopingSource = (ctx: AudioContext, buffer: AudioBuffer) => {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  return src;
};

export type OceanAmbience = {
  setMode: (mode: OceanMode) => void;
  setEnabled: (enabled: boolean) => void;
  /** Fades out and releases every node. */
  stop: (fadeSeconds?: number) => void;
};

/**
 * Starts the looping ocean bed. Returns null where Web Audio is unavailable.
 * Layers: a low rumble, a surf band whose volume rises and falls with the swell,
 * and (sailing only) a brighter hull wash on a faster, offset swell.
 */
export const startOceanAmbience = (
  initialMode: OceanMode,
  initiallyEnabled: boolean,
): OceanAmbience | null => {
  const ctx = getAudioContext();
  if (!ctx) return null;
  ensureRunning(ctx);

  const now = ctx.currentTime;
  const p = OCEAN_PARAMS[initialMode];

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(initiallyEnabled ? AMBIENCE_VOLUME : 0, now + 2);
  master.connect(ctx.destination);

  const brown = createNoiseBuffer(ctx, 6, true);
  const white = createNoiseBuffer(ctx, 5, false);

  // Low rumble
  const rumbleSrc = createLoopingSource(ctx, brown);
  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.value = 380;
  const rumbleGain = ctx.createGain();
  rumbleGain.gain.value = p.rumbleGain;
  rumbleSrc.connect(rumbleFilter).connect(rumbleGain).connect(master);

  // Surf with swell
  const surfSrc = createLoopingSource(ctx, white);
  const surfFilter = ctx.createBiquadFilter();
  surfFilter.type = "lowpass";
  surfFilter.frequency.value = p.surfCutoffHz;
  surfFilter.Q.value = 0.6;
  const surfGain = ctx.createGain();
  surfGain.gain.value = p.surfGain;
  const swell = ctx.createOscillator();
  swell.frequency.value = p.swellHz;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = p.swellDepth;
  swell.connect(swellDepth).connect(surfGain.gain);
  surfSrc.connect(surfFilter).connect(surfGain).connect(master);

  // Hull wash (sailing)
  const washSrc = createLoopingSource(ctx, white);
  const washFilter = ctx.createBiquadFilter();
  washFilter.type = "bandpass";
  washFilter.frequency.value = 1800;
  washFilter.Q.value = 0.8;
  const washGain = ctx.createGain();
  washGain.gain.value = p.washGain;
  const washSwell = ctx.createOscillator();
  washSwell.frequency.value = p.swellHz * 1.7;
  const washDepth = ctx.createGain();
  washDepth.gain.value = p.washGain * 0.8;
  washSwell.connect(washDepth).connect(washGain.gain);
  washSrc.connect(washFilter).connect(washGain).connect(master);

  const sources = [rumbleSrc, surfSrc, washSrc, swell, washSwell];
  for (const s of sources) s.start(now);

  let stopped = false;

  return {
    setMode(mode) {
      if (stopped) return;
      const q = OCEAN_PARAMS[mode];
      const t = ctx.currentTime;
      const k = MODE_RAMP_SECONDS / 3;
      rumbleGain.gain.setTargetAtTime(q.rumbleGain, t, k);
      surfGain.gain.setTargetAtTime(q.surfGain, t, k);
      surfFilter.frequency.setTargetAtTime(q.surfCutoffHz, t, k);
      swell.frequency.setTargetAtTime(q.swellHz, t, k);
      swellDepth.gain.setTargetAtTime(q.swellDepth, t, k);
      washGain.gain.setTargetAtTime(q.washGain, t, k);
      washDepth.gain.setTargetAtTime(q.washGain * 0.8, t, k);
      washSwell.frequency.setTargetAtTime(q.swellHz * 1.7, t, k);
    },
    setEnabled(enabled) {
      if (stopped) return;
      if (enabled) ensureRunning(ctx);
      master.gain.setTargetAtTime(enabled ? AMBIENCE_VOLUME : 0, ctx.currentTime, 0.25);
    },
    stop(fadeSeconds = 0.8) {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + fadeSeconds);
      for (const s of sources) s.stop(t + fadeSeconds + 0.05);
      window.setTimeout(() => master.disconnect(), (fadeSeconds + 0.2) * 1000);
    },
  };
};
