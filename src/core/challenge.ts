import { hmacSha256Hex, randomId, randomInt, timingSafeEqualHex } from "./crypto.js";
import type {
  ChallengeConfig,
  FlashColor,
  FlashStep,
  LivenessChallenge,
  TargetPoint,
} from "./types.js";

const FLASH_PALETTE: FlashColor[] = ["red", "green", "blue", "white", "black"];

const DEFAULTS: Required<ChallengeConfig> = {
  steps: 6,
  minDurationMs: 180,
  maxDurationMs: 420,
  ttlMs: 90_000,
  includeTargets: true,
  targetCount: 2,
};

export function resolveChallengeConfig(config?: ChallengeConfig): Required<ChallengeConfig> {
  return { ...DEFAULTS, ...config };
}

function buildFlashes(cfg: Required<ChallengeConfig>): FlashStep[] {
  const flashes: FlashStep[] = [];
  let prev: FlashColor | null = null;
  for (let i = 0; i < cfg.steps; i++) {
    let color = FLASH_PALETTE[randomInt(0, FLASH_PALETTE.length)]!;
    // Avoid identical consecutive colors to keep signal contrast high.
    while (color === prev) {
      color = FLASH_PALETTE[randomInt(0, FLASH_PALETTE.length)]!;
    }
    prev = color;
    flashes.push({
      color,
      durationMs: randomInt(cfg.minDurationMs, cfg.maxDurationMs + 1),
    });
  }
  return flashes;
}

function buildTargets(cfg: Required<ChallengeConfig>, flashes: FlashStep[]): TargetPoint[] {
  if (!cfg.includeTargets || cfg.targetCount <= 0) return [];
  const totalMs = flashes.reduce((s, f) => s + f.durationMs, 0);
  const targets: TargetPoint[] = [];
  for (let i = 0; i < cfg.targetCount; i++) {
    targets.push({
      x: (randomInt(15, 86) + Math.random()) / 100,
      y: (randomInt(15, 86) + Math.random()) / 100,
      appearAtMs: randomInt(Math.floor(totalMs * 0.1), Math.floor(totalMs * 0.75)),
      durationMs: randomInt(400, 900),
    });
  }
  return targets;
}

/** Canonical string used for challenge token HMAC. */
export function canonicalChallengePayload(
  id: string,
  issuedAt: number,
  expiresAt: number,
  flashes: FlashStep[],
  targets: TargetPoint[],
): string {
  return JSON.stringify({ id, issuedAt, expiresAt, flashes, targets });
}

export async function createChallenge(
  secret: string,
  config?: ChallengeConfig,
  now = Date.now(),
): Promise<LivenessChallenge> {
  const cfg = resolveChallengeConfig(config);
  const id = randomId(16);
  const issuedAt = now;
  const expiresAt = now + cfg.ttlMs;
  const flashes = buildFlashes(cfg);
  const targets = buildTargets(cfg, flashes);
  const token = await hmacSha256Hex(
    secret,
    canonicalChallengePayload(id, issuedAt, expiresAt, flashes, targets),
  );
  return { id, issuedAt, expiresAt, flashes, targets, token };
}

export async function verifyChallengeToken(
  secret: string,
  challenge: Pick<LivenessChallenge, "id" | "issuedAt" | "expiresAt" | "flashes" | "targets" | "token">,
): Promise<boolean> {
  const expected = await hmacSha256Hex(
    secret,
    canonicalChallengePayload(
      challenge.id,
      challenge.issuedAt,
      challenge.expiresAt,
      challenge.flashes,
      challenge.targets,
    ),
  );
  return timingSafeEqualHex(expected, challenge.token);
}

export const FLASH_RGB: Record<FlashColor, [number, number, number]> = {
  red: [220, 30, 30],
  green: [30, 200, 60],
  blue: [40, 80, 230],
  white: [240, 240, 240],
  black: [10, 10, 10],
};
