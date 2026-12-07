/** RGB flash color used as an optical challenge step. */
export type FlashColor = "red" | "green" | "blue" | "white" | "black";

export interface FlashStep {
  /** Absolute color name rendered full-screen (or large overlay). */
  color: FlashColor;
  /** Duration of this step in milliseconds. */
  durationMs: number;
}

export interface ChallengeConfig {
  /** Number of flash steps (default 6). */
  steps?: number;
  /** Min/max duration per step. */
  minDurationMs?: number;
  maxDurationMs?: number;
  /** Challenge lifetime from issuance. */
  ttlMs?: number;
  /** Optional random gaze/target points the UI may show. */
  includeTargets?: boolean;
  targetCount?: number;
}

export interface TargetPoint {
  /** Normalized x in [0,1] relative to viewport. */
  x: number;
  /** Normalized y in [0,1] relative to viewport. */
  y: number;
  /** When this target should appear, ms from challenge start. */
  appearAtMs: number;
  /** How long it stays visible. */
  durationMs: number;
}

export interface LivenessChallenge {
  /** Unique challenge id (also used as anti-replay nonce). */
  id: string;
  /** Unix ms when issued. */
  issuedAt: number;
  /** Unix ms when this challenge expires. */
  expiresAt: number;
  /** Ordered optical flash sequence. */
  flashes: FlashStep[];
  /** Optional on-screen targets for motion guidance (weak signal only). */
  targets: TargetPoint[];
  /** Opaque HMAC token binding the challenge payload to the server secret. */
  token: string;
}

export interface ColorSample {
  /** ms from local capture start. */
  tMs: number;
  r: number;
  g: number;
  b: number;
  /** Optional face-ROI confidence 0..1 if a detector is plugged in. */
  faceConfidence?: number;
}

export interface DeviceSignals {
  userAgent: string;
  platform: string;
  language: string;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  /** MediaDeviceInfo.label list (may be empty without permission). */
  cameraLabels: string[];
  /** True if any label matches known virtual-cam patterns. */
  virtualCameraSuspected: boolean;
  /** Matching patterns if any. */
  virtualCameraHits: string[];
  /** getUserMedia constraints / settings snapshot. */
  trackSettings?: Record<string, unknown>;
  /** WebRTC stats hints when available. */
  webRtcHints?: {
    facingMode?: string;
    frameRate?: number;
    width?: number;
    height?: number;
  };
}

export interface LivenessEvidence {
  challengeId: string;
  /** Client clock when capture started. */
  startedAt: number;
  /** Client clock when capture ended. */
  endedAt: number;
  /** Face-region (or center-crop) color timeline during flashes. */
  samples: ColorSample[];
  device: DeviceSignals;
  /** Optional caller-supplied deepfake model score 0..1 (1 = fake). */
  deepfakeScore?: number;
  /** Client-computed flash correlation preview (server recomputes). */
  clientFlashScore?: number;
  /** HMAC over canonical evidence fields using challenge token as key material path. */
  signature: string;
}

export type RiskDecision = "pass" | "review" | "reject";

export interface FactorScore {
  name: string;
  /** 0..1 where higher is better / more trustworthy (except where noted). */
  score: number;
  weight: number;
  detail?: string;
}

export interface VerifyResult {
  decision: RiskDecision;
  /** Aggregate trust score 0..1. */
  trustScore: number;
  factors: FactorScore[];
  reasons: string[];
  challengeId: string;
}

export interface VerifyOptions {
  /** Reject if trust below this (default 0.72). */
  passThreshold?: number;
  /** Below this but above reject → review (default 0.45). */
  reviewThreshold?: number;
  /** Max allowed clock skew between client and server ms. */
  maxClockSkewMs?: number;
  /** Pluggable deepfake scorer: return 0..1 risk (1 = likely fake). */
  deepfakeScorer?: (evidence: LivenessEvidence) => number | Promise<number>;
}

export interface ServerOptions {
  /** HMAC secret used to mint/verify challenge tokens. */
  secret: string;
  /** Default challenge generation config. */
  challenge?: ChallengeConfig;
  /** In-memory / external replay store. */
  replayStore?: ReplayStore;
}

export interface ReplayStore {
  /** Return true if id was already consumed. */
  has(id: string): boolean | Promise<boolean>;
  /** Mark id consumed until expiresAt. */
  add(id: string, expiresAt: number): void | Promise<void>;
  /** Optional cleanup hook. */
  prune?(now?: number): void | Promise<void>;
}
