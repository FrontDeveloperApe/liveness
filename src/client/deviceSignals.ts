import { detectVirtualCamera } from "../core/deviceRisk.js";
import type { DeviceSignals } from "../core/types.js";

export async function collectDeviceSignals(
  stream?: MediaStream | null,
): Promise<DeviceSignals> {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const cameraLabels: string[] = [];

  if (nav?.mediaDevices?.enumerateDevices) {
    try {
      const devices = await nav.mediaDevices.enumerateDevices();
      for (const d of devices) {
        if (d.kind === "videoinput" && d.label) cameraLabels.push(d.label);
      }
    } catch {
      // ignore permission / unsupported
    }
  }

  const { suspected, hits } = detectVirtualCamera(cameraLabels);
  const track = stream?.getVideoTracks?.()[0];
  const settings = track?.getSettings?.() as Record<string, unknown> | undefined;

  const deviceMemoryGb =
    typeof nav !== "undefined" && "deviceMemory" in nav
      ? Number((nav as Navigator & { deviceMemory?: number }).deviceMemory)
      : undefined;

  return {
    userAgent: nav?.userAgent ?? "unknown",
    platform: nav?.platform ?? "unknown",
    language: nav?.language ?? "unknown",
    hardwareConcurrency: nav?.hardwareConcurrency,
    deviceMemoryGb: Number.isFinite(deviceMemoryGb) ? deviceMemoryGb : undefined,
    cameraLabels,
    virtualCameraSuspected: suspected,
    virtualCameraHits: hits,
    trackSettings: settings,
    webRtcHints: settings
      ? {
          facingMode: typeof settings.facingMode === "string" ? settings.facingMode : undefined,
          frameRate: typeof settings.frameRate === "number" ? settings.frameRate : undefined,
          width: typeof settings.width === "number" ? settings.width : undefined,
          height: typeof settings.height === "number" ? settings.height : undefined,
        }
      : undefined,
  };
}
