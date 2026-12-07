export { runLiveness } from "./runLiveness.js";
export type { RunLivenessOptions } from "./runLiveness.js";
export { collectDeviceSignals } from "./deviceSignals.js";
export { runFlashOverlay } from "./flashOverlay.js";
export { openUserCamera, startColorSampler } from "./sampleVideo.js";
export type { SampleOptions } from "./sampleVideo.js";

export { scoreFlashCorrelation } from "../core/flashScore.js";
export { detectVirtualCamera } from "../core/deviceRisk.js";
export type {
  ColorSample,
  DeviceSignals,
  FlashColor,
  FlashStep,
  LivenessChallenge,
  LivenessEvidence,
  TargetPoint,
} from "../core/types.js";
