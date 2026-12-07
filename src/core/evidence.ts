import { hmacSha256Hex, timingSafeEqualHex } from "./crypto.js";
import type { ColorSample, DeviceSignals, LivenessEvidence } from "./types.js";

/** Stable subset used for evidence HMAC (exclude signature itself). */
export function canonicalEvidencePayload(parts: {
  challengeId: string;
  startedAt: number;
  endedAt: number;
  samples: ColorSample[];
  device: DeviceSignals;
  deepfakeScore?: number;
  clientFlashScore?: number;
}): string {
  return JSON.stringify({
    challengeId: parts.challengeId,
    startedAt: parts.startedAt,
    endedAt: parts.endedAt,
    samples: parts.samples,
    device: parts.device,
    deepfakeScore: parts.deepfakeScore ?? null,
    clientFlashScore: parts.clientFlashScore ?? null,
  });
}

/**
 * Sign evidence with challenge token so server can detect tampering.
 * Key material = `evidence:${challengeToken}`.
 */
export async function signEvidence(
  challengeToken: string,
  evidence: Omit<LivenessEvidence, "signature">,
): Promise<string> {
  return hmacSha256Hex(
    `evidence:${challengeToken}`,
    canonicalEvidencePayload(evidence),
  );
}

export async function verifyEvidenceSignature(
  challengeToken: string,
  evidence: LivenessEvidence,
): Promise<boolean> {
  const expected = await signEvidence(challengeToken, evidence);
  return timingSafeEqualHex(expected, evidence.signature);
}
