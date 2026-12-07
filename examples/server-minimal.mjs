/**
 * Minimal Node example:
 *   node examples/server-minimal.mjs
 */
import {
  LivenessServer,
  signEvidence,
  synthesizeResponsiveSamples,
} from "../dist/index.js";

const server = new LivenessServer({
  secret: process.env.LIVENESS_SECRET || "dev-only-change-me-16+",
});

const challenge = await server.issueChallenge({ steps: 6 });
console.log("challenge.id =", challenge.id);

const startedAt = Date.now();
const samples = synthesizeResponsiveSamples(challenge.flashes, { mix: 0.4 });
const expectedMs = challenge.flashes.reduce((s, f) => s + f.durationMs, 0);

const unsigned = {
  challengeId: challenge.id,
  startedAt,
  endedAt: startedAt + expectedMs,
  samples,
  device: {
    userAgent: "example",
    platform: "node",
    language: "en",
    cameraLabels: ["Integrated Webcam"],
    virtualCameraSuspected: false,
    virtualCameraHits: [],
    webRtcHints: { frameRate: 30, width: 1280, height: 720 },
  },
};

const evidence = {
  ...unsigned,
  signature: await signEvidence(challenge.token, unsigned),
};

const result = await server.verify(challenge, evidence);
console.log(result);
