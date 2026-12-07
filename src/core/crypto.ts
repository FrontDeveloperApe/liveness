/**
 * Cross-runtime HMAC-SHA256 helpers (Node + modern browsers).
 */

function toBytes(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(view)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function getSubtle(): Promise<SubtleCrypto> {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  // Node <19 fallback via webcrypto
  const { webcrypto } = await import("node:crypto");
  return webcrypto.subtle as SubtleCrypto;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const subtle = await getSubtle();
  const keyBytes = toBytes(secret) as BufferSource;
  const msgBytes = toBytes(message) as BufferSource;
  const key = await subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await subtle.sign("HMAC", key, msgBytes);
  return bytesToHex(sig);
}

export async function timingSafeEqualHex(a: string, b: string): Promise<boolean> {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function randomId(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    // Extremely unlikely path; keep deterministic-safe fill
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(arr);
}

export function randomInt(min: number, max: number): number {
  // inclusive min, exclusive max
  const span = max - min;
  const arr = new Uint32Array(1);
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
    return min + (arr[0]! % span);
  }
  return min + Math.floor(Math.random() * span);
}
