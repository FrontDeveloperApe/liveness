export { LivenessServer } from "./LivenessServer.js";
export { createChallenge, verifyChallengeToken } from "../core/challenge.js";
export { computeRisk } from "../core/scoring.js";
export { scoreFlashCorrelation, synthesizeResponsiveSamples, synthesizeUnresponsiveSamples } from "../core/flashScore.js";
export { MemoryReplayStore } from "../core/memoryReplayStore.js";
export { detectVirtualCamera, scoreDeviceTrust } from "../core/deviceRisk.js";
export { signEvidence, verifyEvidenceSignature } from "../core/evidence.js";

export type {
  ChallengeConfig,
  FactorScore,
  LivenessChallenge,
  LivenessEvidence,
  ReplayStore,
  RiskDecision,
  ServerOptions,
  VerifyOptions,
  VerifyResult,
} from "../core/types.js";
