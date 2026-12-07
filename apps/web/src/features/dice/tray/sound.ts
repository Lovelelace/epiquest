import type { Surface } from "./simulate";

/**
 * Bruitage des dés.
 *
 * Les chocs viennent d'un enregistrement de vrais dés, découpé en 12 chocs isolés et rangés bout à
 * bout dans `public/sons/des-chocs.wav`, un tous les `SLOT_SECONDS`. Chaque choc de la simulation
 * joue l'un d'eux, choisi selon la surface heurtée, puis filtré :
 * - tapis : les chocs les plus sourds, étouffés (passe-bas) comme par le velours ;
 * - bois : les chocs moyens, tels quels ;
 * - dé contre dé : les plus clairs, encore éclaircis (passe-haut) et un peu plus aigus.
 *
 * Tant que le fichier n'est pas chargé (ou s'il ne se charge pas), des chocs synthétisés le
 * remplacent : un bruit filtré plus une ou deux notes amorties.
 */

/** Vitesse de choc qui donne le volume maximal. */
const LOUD_SPEED = 9;

/** Fichier des chocs enregistrés. */
export const SAMPLE_URL = "/sons/des-chocs.wav";
/** Place réservée à chaque choc dans le fichier. */
export const SLOT_SECONDS = 0.125;
/** Chocs du fichier pour chaque surface, du plus sourd au plus clair. */
export const SAMPLE_SLOTS: Record<Surface, number[]> = {
  felt: [3, 6, 9, 11],
  wood: [1, 2, 4, 10],
  dice: [0, 5, 7, 8],
};

export interface SampleVoice {
  slot: number;
  /** Vitesse de lecture : au-dessus de 1, plus aigu et plus court. */
  rate: number;
  gain: number;
  filter: { type: BiquadFilterType; frequency: number } | null;
}

/** Choc enregistré à jouer pour un choc de la simulation. */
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

/** Joue un choc enregistré à l'instant `time` sur `destination`. */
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

/** Une note amortie : fréquence en Hz, volume relatif, durée d'extinction en secondes. */
export interface Tone {
  frequency: number;
  gain: number;
  decay: number;
}

export interface Voice {
  /** Volume de crête, de 0 à 1. */
  gain: number;
  noise: { type: BiquadFilterType; frequency: number; q: number; decay: number; gain: number };
  tones: Tone[];
}

/**
 * Réglages d'un choc. `random` (de 0 à 1) varie un peu la hauteur, pour que deux chocs ne sonnent
 * jamais exactement pareil.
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

/** Une seconde de bruit blanc, réutilisée pour tous les chocs. */
export function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Joue un choc à l'instant `time` (horloge du contexte audio) sur `destination`. */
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
  // Départ au hasard dans le bruit : chaque choc a son propre grain.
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

/** Sortie commune : un compresseur évite la saturation quand plusieurs dés tapent ensemble. */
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

/** Chocs joués au plus dans une même image : au-delà, on n'entend plus la différence. */
const MAX_VOICES_PER_FRAME = 4;

/** Le bruitage du plateau. Muet tant que le navigateur n'a pas autorisé le son (après un clic). */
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
   * Prépare le son. À appeler au moment d'un clic : les navigateurs ne jouent du son qu'après une
   * action de l'utilisateur.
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
   * Charge les chocs enregistrés. Possible avant tout clic : le décodage passe par un contexte
   * hors ligne, et le son décodé sert ensuite à n'importe quel contexte.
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
        // Fichier absent ou illisible : les chocs synthétisés restent.
      }
    })();
    return this.loading;
  }

  /** Joue un choc maintenant. `frame` sert à limiter le nombre de chocs simultanés. */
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
