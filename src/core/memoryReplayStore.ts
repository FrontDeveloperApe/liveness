import type { ReplayStore } from "./types.js";

/** Simple in-memory anti-replay store (single Node process). */
export class MemoryReplayStore implements ReplayStore {
  private readonly map = new Map<string, number>();

  has(id: string): boolean {
    this.prune();
    return this.map.has(id);
  }

  add(id: string, expiresAt: number): void {
    this.map.set(id, expiresAt);
  }

  prune(now = Date.now()): void {
    for (const [id, exp] of this.map) {
      if (exp <= now) this.map.delete(id);
    }
  }

  get size(): number {
    return this.map.size;
  }
}
