import { scoreFlashCorrelation } from "../core/flashScore.js";
import { signEvidence } from "../core/evidence.js";
import type { LivenessChallenge, LivenessEvidence } from "../core/types.js";
import { collectDeviceSignals } from "./deviceSignals.js";
import { runFlashOverlay } from "./flashOverlay.js";
import { openUserCamera, startColorSampler } from "./sampleVideo.js";

export interface RunLivenessOptions {
  /** Existing video element; if omitted, opens getUserMedia. */
  video?: HTMLVideoElement;
  /** Existing stream paired with video. */
  stream?: MediaStream;
  /** DOM parent for flash overlay. */
  overlayParent?: HTMLElement;
  /** Sample FPS. */
  fps?: number;
  /** Optional deepfake model score 0..1 (1=fake) from caller. */
  deepfakeScore?: number;
  /** Face ROI normalized box. */
  roi?: { x: number; y: number; w: number; h: number };
}

/**
 * Browser entry: run optical challenge, collect evidence, sign it.
 */
export async function runLiveness(
  challenge: LivenessChallenge,
  options: RunLivenessOptions = {},
): Promise<LivenessEvidence> {
  if (Date.now() > challenge.expiresAt) {
    throw new Error("challenge_expired");
  }

  let stopCamera: (() => void) | undefined;
  let video = options.video;
  let stream = options.stream ?? null;

  if (!video) {
    const cam = await openUserCamera();
    video = cam.video;
    stream = cam.stream;
    stopCamera = cam.stop;
  }

  const startedAt = Date.now();
  const sampler = startColorSampler(video, {
    fps: options.fps ?? 30,
    roi: options.roi,
  });

  try {
    await runFlashOverlay(challenge.flashes, challenge.targets, {
      parent: options.overlayParent,
    });
  } finally {
    sampler.stop();
    await sampler.done;
  }

  const endedAt = Date.now();
  const device = await collectDeviceSignals(stream);
  const flashPreview = scoreFlashCorrelation(challenge.flashes, sampler.samples);

  const unsigned = {
    challengeId: challenge.id,
    startedAt,
    endedAt,
    samples: sampler.samples,
    device,
    deepfakeScore: options.deepfakeScore,
    clientFlashScore: flashPreview.score,
  };

  const signature = await signEvidence(challenge.token, unsigned);
  stopCamera?.();

  return { ...unsigned, signature };
}
