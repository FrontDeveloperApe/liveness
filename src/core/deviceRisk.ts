import type { DeviceSignals } from "./types.js";

/** Common virtual / injected camera label fragments (case-insensitive). */
export const VIRTUAL_CAMERA_PATTERNS = [
  "obs",
  "virtual",
  "vcam",
  "manycam",
  "xsplit",
  "snap camera",
  "mmhmm",
  "nvidia broadcast",
  "ecamm",
  "iriun",
  "droidcam",
  "epoccam",
  "ndisource",
  "streamlabs",
  "fake",
  "capture card", // weak heuristic — often still physical, scored milder
] as const;

const HARD_VIRTUAL = new Set([
  "obs",
  "virtual",
  "vcam",
  "manycam",
  "xsplit",
  "snap camera",
  "mmhmm",
  "droidcam",
  "epoccam",
  "fake",
]);

export function detectVirtualCamera(labels: string[]): {
  suspected: boolean;
  hits: string[];
} {
  const hits: string[] = [];
  for (const label of labels) {
    const lower = label.toLowerCase();
    for (const p of VIRTUAL_CAMERA_PATTERNS) {
      if (lower.includes(p) && !hits.includes(p)) hits.push(p);
    }
  }
  const hard = hits.some((h) => HARD_VIRTUAL.has(h));
  return { suspected: hard || hits.length >= 2, hits };
}

/**
 * Device trust 0..1. Virtual cams heavily penalized.
 * Missing labels alone is not fatal (browsers often hide labels).
 */
export function scoreDeviceTrust(device: DeviceSignals): { score: number; detail: string } {
  if (device.virtualCameraSuspected) {
    const hard = device.virtualCameraHits.some((h) => HARD_VIRTUAL.has(h));
    return {
      score: hard ? 0.05 : 0.25,
      detail: `virtual_camera:${device.virtualCameraHits.join(",") || "yes"}`,
    };
  }

  let score = 0.75;
  const notes: string[] = ["no_virtual_hit"];

  if (device.cameraLabels.length > 0) {
    score += 0.1;
    notes.push("labels_present");
  }
  if (device.webRtcHints?.frameRate && device.webRtcHints.frameRate >= 15) {
    score += 0.05;
    notes.push("fps_ok");
  }
  if (device.webRtcHints?.width && device.webRtcHints.width >= 480) {
    score += 0.05;
    notes.push("res_ok");
  }

  return { score: Math.min(1, score), detail: notes.join(",") };
}
