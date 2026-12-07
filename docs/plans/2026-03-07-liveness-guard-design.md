# Liveness Guard Design

**Goal:** Browser + Node anti-deepfake liveness package publishable to git/npm.

## Architecture

- `liveness-guard/client` — camera capture, random optical flash challenge, device signals, signed evidence
- `liveness-guard/server` — challenge minting, anti-replay, HMAC verify, risk scoring
- Shared core — types, challenge codec, correlation scoring, crypto helpers

## Threat model addressed

1. Pre-rendered AI video from a still photo (blink/mouth/head motion)
2. Replay of previously recorded successful sessions
3. Virtual camera / frame injection

## vs traditional action liveness

Traditional liveness asks the user to perform a small set of motions (blink / nod / open mouth). Those motions are **predictable** and can be synthesized by image-to-video models from a single still photo.

This package instead issues a **server-minted, one-time random optical flash challenge**. Evidence is whether the face ROI color timeline **correlates in real time** with that unknown flash sequence, plus device-path heuristics and an optional deepfake scorer. Replay is blocked by single-use challenges and HMAC-signed evidence.

| | Traditional action liveness | Optical challenge (this package) |
|--|--|--|
| Challenge | Fixed motion prompts | Unpredictable flash sequence |
| Core claim | “User can perform actions” | “Live optical response to this challenge” |
| AI video / replay | Weak | Stronger (correlation + anti-replay + device trust) |
| Decision | Often binary | `pass` / `review` / `reject` with factor scores |

Does **not** replace face matching or business identity checks; compose as a liveness layer on top.

## Non-goals (v1)

- Shipping a trained deepfake CNN weights file (pluggable scorer instead)
- Hardware depth/NIR drivers
- Face identity matching (caller supplies / plugs in)

## Decision outputs

`pass` | `review` | `reject` with factor scores and reasons.
