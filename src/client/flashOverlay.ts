import { FLASH_RGB } from "../core/challenge.js";
import type { FlashColor, FlashStep, TargetPoint } from "../core/types.js";

function cssColor(color: FlashColor): string {
  const [r, g, b] = FLASH_RGB[color];
  return `rgb(${r},${g},${b})`;
}

export interface FlashRunnerHandles {
  overlay: HTMLDivElement;
  stop: () => void;
}

/**
 * Full-viewport flash overlay + optional target dots.
 * Caller should keep a video element sampling face ROI in parallel.
 */
export async function runFlashOverlay(
  flashes: FlashStep[],
  targets: TargetPoint[],
  options?: {
    parent?: HTMLElement;
    onStep?: (index: number, color: FlashColor) => void;
  },
): Promise<void> {
  if (typeof document === "undefined") {
    throw new Error("runFlashOverlay requires a browser DOM");
  }
  const parent = options?.parent ?? document.body;
  const overlay = document.createElement("div");
  overlay.setAttribute("data-liveness-guard", "flash-overlay");
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "2147483646",
    pointerEvents: "none",
    transition: "background-color 40ms linear",
    backgroundColor: cssColor("black"),
  } as CSSStyleDeclaration);

  const dots: HTMLDivElement[] = [];
  parent.appendChild(overlay);

  const start = performance.now();
  let aborted = false;

  const tickTargets = () => {
    const elapsed = performance.now() - start;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i]!;
      let dot = dots[i];
      if (!dot) {
        dot = document.createElement("div");
        Object.assign(dot.style, {
          position: "fixed",
          width: "18px",
          height: "18px",
          borderRadius: "50%",
          background: "#ffe566",
          boxShadow: "0 0 12px #ffe566",
          transform: "translate(-50%, -50%)",
          zIndex: "2147483647",
          pointerEvents: "none",
          display: "none",
        } as CSSStyleDeclaration);
        parent.appendChild(dot);
        dots[i] = dot;
      }
      const visible = elapsed >= t.appearAtMs && elapsed <= t.appearAtMs + t.durationMs;
      dot.style.display = visible ? "block" : "none";
      if (visible) {
        dot.style.left = `${t.x * 100}vw`;
        dot.style.top = `${t.y * 100}vh`;
      }
    }
  };

  const targetTimer = window.setInterval(tickTargets, 33);

  try {
    for (let i = 0; i < flashes.length; i++) {
      if (aborted) break;
      const step = flashes[i]!;
      overlay.style.backgroundColor = cssColor(step.color);
      options?.onStep?.(i, step.color);
      await sleep(step.durationMs);
    }
  } finally {
    window.clearInterval(targetTimer);
    overlay.remove();
    for (const d of dots) d.remove();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
