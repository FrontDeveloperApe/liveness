import { scoreDeviceTrust } from "./deviceRisk.js";
import { scoreFlashCorrelation } from "./flashScore.js";
import type {
  FactorScore,
  LivenessChallenge,
  LivenessEvidence,
  RiskDecision,
  VerifyOptions,
  VerifyResult,
} from "./types.js";

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function decide(
  trust: number,
  passThreshold: number,
  reviewThreshold: number,
): RiskDecision {
  if (trust >= passThreshold) return "pass";
  if (trust >= reviewThreshold) return "review";
  return "reject";
}

/**
 * Combine optical challenge, device heuristics, timing, and optional deepfake score.
 */
export async function computeRisk(
  challenge: LivenessChallenge,
  evidence: LivenessEvidence,
  options: VerifyOptions = {},
): Promise<VerifyResult> {
  const passThreshold = options.passThreshold ?? 0.72;
  const reviewThreshold = options.reviewThreshold ?? 0.45;
  const reasons: string[] = [];
  const factors: FactorScore[] = [];

  const flash = scoreFlashCorrelation(challenge.flashes, evidence.samples);
  factors.push({
    name: "flash_correlation",
    score: flash.score,
    weight: 0.5,
    detail: flash.detail,
  });
  if (flash.score < 0.25) reasons.push("flash_correlation_too_low");

  const device = scoreDeviceTrust(evidence.device);
  factors.push({
    name: "device_trust",
    score: device.score,
    weight: 0.25,
    detail: device.detail,
  });
  if (device.score < 0.2) reasons.push("virtual_or_injected_camera");

  // Duration should roughly cover flash timeline (±40%).
  const expectedMs = challenge.flashes.reduce((s, f) => s + f.durationMs, 0);
  const actualMs = Math.max(1, evidence.endedAt - evidence.startedAt);
  const ratio = actualMs / expectedMs;
  const timingScore = clamp01(1 - Math.abs(ratio - 1) / 0.6);
  factors.push({
    name: "timing_alignment",
    score: timingScore,
    weight: 0.1,
    detail: `actual=${actualMs}ms expected≈${expectedMs}ms`,
  });
  if (timingScore < 0.35) reasons.push("capture_duration_mismatch");

  let deepfakeRisk = evidence.deepfakeScore;
  if (options.deepfakeScorer) {
    deepfakeRisk = await options.deepfakeScorer(evidence);
  }
  if (typeof deepfakeRisk === "number") {
    const deepfakeTrust = clamp01(1 - deepfakeRisk);
    factors.push({
      name: "deepfake_trust",
      score: deepfakeTrust,
      weight: 0.15,
      detail: `risk=${deepfakeRisk.toFixed(3)}`,
    });
    if (deepfakeRisk >= 0.65) reasons.push("deepfake_score_high");
  } else {
    // Keep weights normalized when scorer absent: redistribute 0.15 → flash/device.
    const flashF = factors.find((f) => f.name === "flash_correlation")!;
    const deviceF = factors.find((f) => f.name === "device_trust")!;
    flashF.weight += 0.1;
    deviceF.weight += 0.05;
  }

  const weightSum = factors.reduce((s, f) => s + f.weight, 0);
  const trustScore = clamp01(
    factors.reduce((s, f) => s + f.score * f.weight, 0) / weightSum,
  );

  // Hard fails
  if (evidence.device.virtualCameraSuspected && device.score <= 0.1) {
    reasons.push("hard_reject_virtual_camera");
  }
  // Unresponsive / pre-rendered AI video: low flash correlation is a hard fail.
  if (flash.score < 0.25) {
    reasons.push("hard_reject_no_optical_response");
  }

  let decision = decide(trustScore, passThreshold, reviewThreshold);
  if (
    reasons.includes("hard_reject_virtual_camera") ||
    reasons.includes("hard_reject_no_optical_response")
  ) {
    decision = "reject";
  }

  if (decision === "pass" && reasons.length === 0) {
    reasons.push("all_checks_ok");
  }

  return {
    decision,
    trustScore,
    factors,
    reasons,
    challengeId: challenge.id,
  };
}
