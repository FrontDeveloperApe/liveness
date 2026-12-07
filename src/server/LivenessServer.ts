import { createChallenge, verifyChallengeToken } from "../core/challenge.js";
import { verifyEvidenceSignature } from "../core/evidence.js";
import { MemoryReplayStore } from "../core/memoryReplayStore.js";
import { computeRisk } from "../core/scoring.js";
import type {
  ChallengeConfig,
  LivenessChallenge,
  LivenessEvidence,
  ReplayStore,
  ServerOptions,
  VerifyOptions,
  VerifyResult,
} from "../core/types.js";

export class LivenessServer {
  private readonly secret: string;
  private readonly challengeConfig?: ChallengeConfig;
  private readonly replayStore: ReplayStore;

  constructor(options: ServerOptions) {
    if (!options.secret || options.secret.length < 16) {
      throw new Error("secret must be at least 16 characters");
    }
    this.secret = options.secret;
    this.challengeConfig = options.challenge;
    this.replayStore = options.replayStore ?? new MemoryReplayStore();
  }

  /** Mint a one-time optical challenge for the client. */
  async issueChallenge(config?: ChallengeConfig, now = Date.now()): Promise<LivenessChallenge> {
    return createChallenge(this.secret, { ...this.challengeConfig, ...config }, now);
  }

  /**
   * Verify client evidence against the original challenge object.
   * Caller should persist the issued challenge (or enough fields) server-side.
   */
  async verify(
    challenge: LivenessChallenge,
    evidence: LivenessEvidence,
    options: VerifyOptions = {},
    now = Date.now(),
  ): Promise<VerifyResult> {
    const reasonsEarly: string[] = [];

    if (evidence.challengeId !== challenge.id) {
      return reject("challenge_id_mismatch", challenge.id);
    }

    if (now > challenge.expiresAt) {
      return reject("challenge_expired", challenge.id);
    }

    const tokenOk = await verifyChallengeToken(this.secret, challenge);
    if (!tokenOk) {
      return reject("challenge_token_invalid", challenge.id);
    }

    if (await this.replayStore.has(challenge.id)) {
      return reject("challenge_replay", challenge.id);
    }

    const sigOk = await verifyEvidenceSignature(challenge.token, evidence);
    if (!sigOk) {
      return reject("evidence_signature_invalid", challenge.id);
    }

    const skew = options.maxClockSkewMs ?? 120_000;
    if (Math.abs(evidence.startedAt - challenge.issuedAt) > skew + (challenge.expiresAt - challenge.issuedAt)) {
      reasonsEarly.push("client_clock_suspicious");
    }

    // Consume nonce before scoring to reduce double-submit races.
    await this.replayStore.add(challenge.id, challenge.expiresAt);
    await this.replayStore.prune?.(now);

    const result = await computeRisk(challenge, evidence, options);
    if (reasonsEarly.length) {
      result.reasons = [...reasonsEarly, ...result.reasons];
      if (result.decision === "pass") result.decision = "review";
    }
    return result;
  }
}

function reject(reason: string, challengeId: string): VerifyResult {
  return {
    decision: "reject",
    trustScore: 0,
    factors: [],
    reasons: [reason],
    challengeId,
  };
}
