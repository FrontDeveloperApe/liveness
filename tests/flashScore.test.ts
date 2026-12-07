import { describe, expect, it } from "vitest";
import type { FlashStep } from "../src/core/types.js";
import {
  scoreFlashCorrelation,
  synthesizeResponsiveSamples,
  synthesizeUnresponsiveSamples,
} from "../src/core/flashScore.js";

const flashes: FlashStep[] = [
  { color: "red", durationMs: 250 },
  { color: "green", durationMs: 250 },
  { color: "blue", durationMs: 250 },
  { color: "white", durationMs: 250 },
  { color: "black", durationMs: 250 },
  { color: "red", durationMs: 250 },
];

describe("scoreFlashCorrelation", () => {
  it("scores responsive reflectance high", () => {
    const samples = synthesizeResponsiveSamples(flashes, { mix: 0.4, noise: 4 });
    const { score } = scoreFlashCorrelation(flashes, samples);
    expect(score).toBeGreaterThan(0.45);
  });

  it("scores unresponsive AI/replay video low", () => {
    const samples = synthesizeUnresponsiveSamples(flashes);
    const { score } = scoreFlashCorrelation(flashes, samples);
    expect(score).toBeLessThan(0.25);
  });
});
