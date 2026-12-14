// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DiceSounds, SAMPLE_SLOTS, impactVoice, sampleVoice } from "./sound";

const middle = () => 0.5;

describe("impactVoice", () => {
  it("hits harder when the impact is faster, without exceeding 1", () => {
    const soft = impactVoice("wood", 1, middle).gain;
    const hard = impactVoice("wood", 8, middle).gain;
    expect(hard).toBeGreaterThan(soft);
    expect(impactVoice("wood", 100, middle).gain).toBeLessThanOrEqual(1);
    expect(impactVoice("wood", 100, middle).gain).toBe(impactVoice("wood", 9, middle).gain);
  });

  it("sounds low on the felt, brighter on the wood, high between two dice", () => {
    const pitch = (surface: "felt" | "wood" | "dice") =>
      impactVoice(surface, 5, middle).tones[0]!.frequency;
    expect(pitch("felt")).toBeLessThan(pitch("wood"));
    expect(pitch("wood")).toBeLessThan(pitch("dice"));
    expect(impactVoice("felt", 5, middle).noise.type).toBe("lowpass");
  });

  it("muffles the felt: it sounds quieter than the wood for the same impact", () => {
    expect(impactVoice("felt", 5, middle).gain).toBeLessThan(impactVoice("wood", 5, middle).gain);
  });

  it("varies the pitch slightly from one impact to the next", () => {
    const low = impactVoice("wood", 5, () => 0).tones[0]!.frequency;
    const high = impactVoice("wood", 5, () => 1).tones[0]!.frequency;
    expect(low).toBeLessThan(high);
    expect(high / low).toBeLessThan(1.2);
  });
});

describe("sampleVoice", () => {
  it("picks a recorded impact specific to each surface", () => {
    const all = Object.values(SAMPLE_SLOTS).flat();
    expect(new Set(all).size).toBe(12);
    for (const surface of ["felt", "wood", "dice"] as const) {
      for (const r of [0, 0.3, 0.6, 0.99]) {
        expect(SAMPLE_SLOTS[surface]).toContain(sampleVoice(surface, 5, () => r).slot);
      }
    }
  });

  it("muffles the felt and brightens impacts between dice", () => {
    expect(sampleVoice("felt", 5, middle).filter?.type).toBe("lowpass");
    expect(sampleVoice("wood", 5, middle).filter).toBeNull();
    expect(sampleVoice("dice", 5, middle).filter?.type).toBe("highpass");
    expect(sampleVoice("dice", 5, middle).rate).toBeGreaterThan(
      sampleVoice("felt", 5, middle).rate,
    );
  });

  it("plays a faster impact louder", () => {
    expect(sampleVoice("wood", 8, middle).gain).toBeGreaterThan(
      sampleVoice("wood", 1, middle).gain,
    );
    expect(sampleVoice("wood", 50, middle).gain).toBeLessThanOrEqual(1);
  });
});

describe("DiceSounds", () => {
  it("stays silent without Web Audio, without error", () => {
    const sounds = new DiceSounds(true);
    expect(() => {
      sounds.unlock();
      sounds.impact("felt", 5, 1);
      sounds.dispose();
    }).not.toThrow();
  });
});
