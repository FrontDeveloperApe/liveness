# Liveness Guard Implementation Plan

**Goal:** Ship a publishable npm package with browser optical liveness + Node verifier.

**Architecture:** Shared core (challenge/crypto/scoring) + `client` DOM capture + `server` verify/anti-replay.

**Tech Stack:** TypeScript, tsup, vitest, Web Crypto HMAC-SHA256.

## Tasks

1. Package skeleton — done
2. Core challenge / flash score / evidence / device risk — done
3. Client `runLiveness` — done
4. Server `LivenessServer` — done
5. Tests + build + README — in progress
