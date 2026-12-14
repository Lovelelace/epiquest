import type { Surface } from "./simulate";

/**
 * Dice sound effects.
 *
 * The impacts come from a recording of real dice, cut into 12 isolated impacts laid end to end in
 * `public/sons/des-chocs.wav`, one every `SLOT_SECONDS`. Each impact of the simulation plays one of
 * them, chosen by the surface hit, then filtered:
 * - felt: the dullest impacts, muffled (low-pass) as if by velvet;
 * - wood: the medium impacts, as is;
 * - die against die: the brightest, brightened further (high-pass) and pitched a little higher.
 *
 * Until the file is loaded (or if it fails to load), synthesized impacts replace it: filtered
 * noise plus one or two damped tones.
 */

/** Impact speed that gives the maximum volume. */
const LOUD_SPEED = 9;

/** File of recorded impacts. */
export const SAMPLE_URL = "/sons/des-chocs.wav";
/** Slot reserved for each impact in the file. */
export const SLOT_SECONDS = 0.125;
/** File impacts for each surface, from dullest to brightest. */
export const SAMPLE_SLOTS: Record<Surface, number[]> = {
  felt: [3, 6, 9, 11],
  wood: [1, 2, 4, 10],
  dice: [0, 5, 7, 8],
};

export interface SampleVoice {
  slot: number;
  /** Playback rate: above 1, higher and shorter. */
  rate: number;
  gain: number;
  filter: { type: BiquadFilterType; frequency: number } | null;
}

/** Recorded impact to play for a simulation impact. */
export function sampleVoice(surface: Surface, speed: number, random: () => number): SampleVoice {
  const strength = Math.min(1, Math.max(0, speed / LOUD_SPEED));
  const gain = 0.08 + 0.92 * strength ** 1.3;
  const slots = SAMPLE_SLOTS[surface];
  const slot = slots[Math.min(slots.length - 1, Math.floor(random() * slots.length))]!;
  const vary = (value: number, spread: number) => value * (1 + (random() * 2 - 1) * spread);
  switch (surface) {
    case "felt":
      return {
        slot,
        rate: vary(0.9, 0.05),
        gain: gain * 0.7,
        filter: { type: "lowpass", frequency: 1400 },
      };
    case "wood":
      return { slot, rate: vary(1, 0.05), gain: gain * 0.9, filter: null };
    case "dice":
      return {
        slot,
        rate: vary(1.12, 0.06),
        gain: gain * 0.6,
        filter: { type: "highpass", frequency: 1200 },
      };
  }
}

/** Plays a recorded impact at time `time` on `destination`. */
export function scheduleSample(
  context: BaseAudioContext,
  destination: AudioNode,
  sample: AudioBuffer,
  voice: SampleVoice,
  time: number,
): void {
  const source = context.createBufferSource();
  source.buffer = sample;
  source.playbackRate.value = voice.rate;
  const gain = context.createGain();
  gain.gain.value = voice.gain;
  let last: AudioNode = source;
  if (voice.filter) {
    const filter = context.createBiquadFilter();
    filter.type = voice.filter.type;
    filter.frequency.value = voice.filter.frequency;
    source.connect(filter);
    last = filter;
  }
  last.connect(gain);
  gain.connect(destination);
  source.start(time, voice.slot * SLOT_SECONDS, SLOT_SECONDS);
}

/** A damped tone: frequency in Hz, relative volume, decay time in seconds. */
export interface Tone {
  frequency: number;
  gain: number;
  decay: number;
}

export interface Voice {
  /** Peak volume, from 0 to 1. */
  gain: number;
  noise: { type: BiquadFilterType; frequency: number; q: number; decay: number; gain: number };
  tones: Tone[];
}

/**
 * Settings for an impact. `random` (0 to 1) varies the pitch slightly, so that two impacts never
 * sound exactly alike.
 */
export function impactVoice(surface: Surface, speed: number, random: () => number): Voice {
  const strength = Math.min(1, Math.max(0, speed / LOUD_SPEED));
  const gain = 0.08 + 0.92 * strength ** 1.3;
  const vary = (value: number, spread: number) => value * (1 + (random() * 2 - 1) * spread);
  switch (surface) {
    case "felt":
      return {
        gain: gain * 0.55,
        noise: { type: "lowpass", frequency: vary(520, 0.15), q: 0.7, decay: 0.07, gain: 1 },
        tones: [{ frequency: vary(120, 0.12), gain: 0.6, decay: 0.08 }],
      };
    case "wood":
      return {
        gain: gain * 0.8,
        noise: { type: "bandpass", frequency: vary(1500, 0.2), q: 1.4, decay: 0.04, gain: 0.9 },
        tones: [
          { frequency: vary(430, 0.08), gain: 0.7, decay: 0.11 },
          { frequency: vary(1180, 0.08), gain: 0.35, decay: 0.05 },
        ],
      };
    case "dice":
      return {
        gain: gain * 0.6,
        noise: { type: "bandpass", frequency: vary(4200, 0.2), q: 2.5, decay: 0.02, gain: 0.8 },
        tones: [{ frequency: vary(3300, 0.15), gain: 0.4, decay: 0.035 }],
      };
  }
}

/** One second of white noise, reused for every impact. */
export function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Plays an impact at time `time` (audio context clock) on `destination`. */
export function scheduleVoice(
  context: BaseAudioContext,
  destination: AudioNode,
  noise: AudioBuffer,
  voice: Voice,
  time: number,
): void {
  const envelope = (peak: number, decay: number) => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    gain.connect(destination);
    return gain;
  };

  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = voice.noise.type;
  filter.frequency.value = voice.noise.frequency;
  filter.Q.value = voice.noise.q;
  source.connect(filter);
  filter.connect(envelope(voice.gain * voice.noise.gain, voice.noise.decay));
  // Random start point in the noise: each impact has its own texture.
  source.start(time, Math.random() * 0.8, voice.noise.decay + 0.02);

  for (const tone of voice.tones) {
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = tone.frequency;
    oscillator.connect(envelope(voice.gain * tone.gain, tone.decay));
    oscillator.start(time);
    oscillator.stop(time + tone.decay + 0.02);
  }
}

/** Shared output: a compressor prevents clipping when several dice hit at once. */
export function createOutput(context: BaseAudioContext): AudioNode {
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.ratio.value = 6;
  const master = context.createGain();
  master.gain.value = 0.8;
  compressor.connect(master);
  master.connect(context.destination);
  return compressor;
}

/** Maximum impacts played in a single frame: beyond that, the difference is inaudible. */
const MAX_VOICES_PER_FRAME = 4;

/** The dice tray's sound effects. Silent until the browser allows sound (after a click). */
export class DiceSounds {
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private sample: AudioBuffer | null = null;
  private loading: Promise<void> | null = null;
  private playedThisFrame = 0;
  private lastFrame = -1;

  constructor(
    public enabled: boolean,
    private readonly sampleUrl: string = SAMPLE_URL,
  ) {}

  /**
   * Prepares the sound. Call it on a click: browsers only play sound after a user action.
   */
  unlock(): void {
    if (!this.enabled || typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      this.output = createOutput(this.context);
      this.noise = createNoise(this.context);
      void this.preload();
    }
    if (this.context.state === "suspended") void this.context.resume();
  }

  /**
   * Loads the recorded impacts. Possible before any click: decoding goes through an offline
   * context, and the decoded sound then works with any context.
   */
  preload(): Promise<void> {
    this.loading ??= (async () => {
      if (typeof OfflineAudioContext === "undefined") return;
      try {
        const response = await fetch(this.sampleUrl);
        if (!response.ok) return;
        const decoder = new OfflineAudioContext(1, 1, 44_100);
        this.sample = await decoder.decodeAudioData(await response.arrayBuffer());
      } catch {
        // Missing or unreadable file: the synthesized impacts stay.
      }
    })();
    return this.loading;
  }

  /** Plays an impact now. `frame` is used to cap the number of simultaneous impacts. */
  impact(surface: Surface, speed: number, frame: number): void {
    if (!this.enabled) return;
    if (!this.context) this.unlock();
    const { context, output, noise } = this;
    if (!context || !output || !noise || context.state !== "running") return;
    if (frame !== this.lastFrame) {
      this.lastFrame = frame;
      this.playedThisFrame = 0;
    }
    if (this.playedThisFrame >= MAX_VOICES_PER_FRAME) return;
    this.playedThisFrame += 1;
    const time = context.currentTime;
    if (this.sample) {
      scheduleSample(context, output, this.sample, sampleVoice(surface, speed, Math.random), time);
    } else {
      scheduleVoice(context, output, noise, impactVoice(surface, speed, Math.random), time);
    }
  }

  dispose(): void {
    void this.context?.close();
    this.context = null;
  }
}
