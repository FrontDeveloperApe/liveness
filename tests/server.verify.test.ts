import { describe, expect, it } from "vitest";
import { signEvidence } from "../src/core/evidence.js";
import { synthesizeResponsiveSamples, synthesizeUnresponsiveSamples } from "../src/core/flashScore.js";
import type { DeviceSignals, LivenessEvidence } from "../src/core/types.js";
import { LivenessServer } from "../src/server/LivenessServer.js";

const SECRET = "test-secret-key-32chars-minimum!";

function cleanDevice(over: Partial<DeviceSignals> = {}): DeviceSignals {
  return {
    userAgent: "vitest",
    platform: "test",
    language: "en",
    hardwareConcurrency: 8,
    cameraLabels: ["Integrated Webcam"],
    virtualCameraSuspected: false,
    virtualCameraHits: [],
    webRtcHints: { frameRate: 30, width: 1280, height: 720 },
    ...over,
  };
}

async function makeEvidence(
  challenge: Awaited<ReturnType<LivenessServer["issueChallenge"]>>,
  kind: "live" | "fake" | "virtual",
): Promise<LivenessEvidence> {
  const samples =
    kind === "live"
      ? synthesizeResponsiveSamples(challenge.flashes, { mix: 0.4, noise: 3 })
      : synthesizeUnresponsiveSamples(challenge.flashes);

  const device =
    kind === "virtual"
      ? cleanDevice({
          cameraLabels: ["OBS Virtual Camera"],
          virtualCameraSuspected: true,
          virtualCameraHits: ["obs", "virtual"],
        })
      : cleanDevice();

  const startedAt = challenge.issuedAt + 50;
  const expectedMs = challenge.flashes.reduce((s, f) => s + f.durationMs, 0);
  const unsigned = {
    challengeId: challenge.id,
    startedAt,
    endedAt: startedAt + expectedMs,
    samples,
    device,
    clientFlashScore: 0,
  };
  const signature = await signEvidence(challenge.token, unsigned);
  return { ...unsigned, signature };
}

describe("LivenessServer", () => {
  it("passes responsive optical evidence", async () => {
    const server = new LivenessServer({ secret: SECRET });
    const challenge = await server.issueChallenge({ steps: 6, ttlMs: 60_000 });
    const evidence = await makeEvidence(challenge, "live");
    const result = await server.verify(challenge, evidence);
    expect(result.decision).toBe("pass");
    expect(result.trustScore).toBeGreaterThan(0.7);
  });

  it("rejects AI video with no flash response", async () => {
    const server = new LivenessServer({ secret: SECRET });
    const challenge = await server.issueChallenge({ steps: 6 });
    const evidence = await makeEvidence(challenge, "fake");
    const result = await server.verify(challenge, evidence);
    expect(result.decision).toBe("reject");
    expect(result.reasons.some((r) => r.includes("flash") || r.includes("optical"))).toBe(true);
  });

  it("rejects virtual camera even with responsive samples", async () => {
    const server = new LivenessServer({ secret: SECRET });
    const challenge = await server.issueChallenge({ steps: 6 });
    const evidence = await makeEvidence(challenge, "virtual");
    // still responsive colors, but virtual cam
    evidence.samples = synthesizeResponsiveSamples(challenge.flashes, { mix: 0.4, noise: 3 });
    evidence.signature = await signEvidence(challenge.token, evidence);
    const result = await server.verify(challenge, evidence);
    expect(result.decision).toBe("reject");
    expect(result.reasons.join(",")).toMatch(/virtual/i);
  });

  it("rejects replayed challenge id", async () => {
    const server = new LivenessServer({ secret: SECRET });
    const challenge = await server.issueChallenge({ steps: 6 });
    const evidence = await makeEvidence(challenge, "live");
    const first = await server.verify(challenge, evidence);
    expect(first.decision).toBe("pass");
    const second = await server.verify(challenge, evidence);
    expect(second.decision).toBe("reject");
    expect(second.reasons).toContain("challenge_replay");
  });

  it("rejects tampered evidence", async () => {
    const server = new LivenessServer({ secret: SECRET });
    const challenge = await server.issueChallenge({ steps: 6 });
    const evidence = await makeEvidence(challenge, "live");
    evidence.samples = synthesizeUnresponsiveSamples(challenge.flashes);
    const result = await server.verify(challenge, evidence);
    expect(result.decision).toBe("reject");
    expect(result.reasons).toContain("evidence_signature_invalid");
  });
});
