/**
 * Root export: shared types + server helpers.
 * Browser apps should prefer `liveness-guard/client`.
 * Node apps should prefer `liveness-guard/server`.
 */
export type {
  ChallengeConfig,
  ColorSample,
  DeviceSignals,
  FactorScore,
  FlashColor,
  FlashStep,
  LivenessChallenge,
  LivenessEvidence,
  ReplayStore,
  RiskDecision,
  ServerOptions,
  TargetPoint,
  VerifyOptions,
  VerifyResult,
} from "./core/types.js";

export { createChallenge, verifyChallengeToken, FLASH_RGB } from "./core/challenge.js";
export { scoreFlashCorrelation, synthesizeResponsiveSamples, synthesizeUnresponsiveSamples } from "./core/flashScore.js";
export { computeRisk } from "./core/scoring.js";
export { MemoryReplayStore } from "./core/memoryReplayStore.js";
export { detectVirtualCamera, scoreDeviceTrust, VIRTUAL_CAMERA_PATTERNS } from "./core/deviceRisk.js";
export { signEvidence, verifyEvidenceSignature } from "./core/evidence.js";
export { LivenessServer } from "./server/LivenessServer.js";
