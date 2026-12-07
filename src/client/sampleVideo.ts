import type { ColorSample } from "../core/types.js";

export interface SampleOptions {
  /** Samples per second (default 30). */
  fps?: number;
  /**
   * Normalized ROI in the video frame used as "face proxy".
   * Default center box — plug a face detector to tighten this.
   */
  roi?: { x: number; y: number; w: number; h: number };
  /** Called each sample; return false to stop early. */
  shouldContinue?: () => boolean;
}

/**
 * Average RGB over a center (or custom) ROI of a playing HTMLVideoElement.
 */
export function startColorSampler(
  video: HTMLVideoElement,
  options: SampleOptions = {},
): { samples: ColorSample[]; stop: () => void; done: Promise<void> } {
  const fps = options.fps ?? 30;
  const roi = options.roi ?? { x: 0.3, y: 0.2, w: 0.4, h: 0.5 };
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2d canvas context unavailable");

  const samples: ColorSample[] = [];
  const started = performance.now();
  let timer: number | undefined;
  let resolveDone!: () => void;
  const done = new Promise<void>((r) => {
    resolveDone = r;
  });

  const tick = () => {
    if (options.shouldContinue && !options.shouldContinue()) {
      stop();
      return;
    }
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return;

    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);
    const sx = Math.floor(roi.x * w);
    const sy = Math.floor(roi.y * h);
    const sw = Math.max(1, Math.floor(roi.w * w));
    const sh = Math.max(1, Math.floor(roi.h * h));
    const data = ctx.getImageData(sx, sy, sw, sh).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const pixels = sw * sh;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i]!;
      g += data[i + 1]!;
      b += data[i + 2]!;
    }
    samples.push({
      tMs: performance.now() - started,
      r: r / pixels,
      g: g / pixels,
      b: b / pixels,
    });
  };

  timer = window.setInterval(tick, 1000 / fps);

  function stop() {
    if (timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
      resolveDone();
    }
  }

  return { samples, stop, done };
}

export async function openUserCamera(
  constraints: MediaStreamConstraints = {
    audio: false,
    video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
  },
): Promise<{ stream: MediaStream; video: HTMLVideoElement; stop: () => void }> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("getUserMedia is not available in this environment");
  }
  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  const video = document.createElement("video");
  video.playsInline = true;
  video.muted = true;
  video.autoplay = true;
  video.srcObject = stream;
  await video.play();

  const stop = () => {
    for (const t of stream.getTracks()) t.stop();
    video.srcObject = null;
  };

  return { stream, video, stop };
}
