import { describe, expect, it } from "vitest";
import { detectVirtualCamera, scoreDeviceTrust } from "../src/core/deviceRisk.js";

describe("detectVirtualCamera", () => {
  it("flags OBS virtual camera", () => {
    const r = detectVirtualCamera(["OBS Virtual Camera"]);
    expect(r.suspected).toBe(true);
    expect(r.hits).toContain("obs");
  });

  it("allows normal webcam labels", () => {
    const r = detectVirtualCamera(["HD Webcam", "FaceTime HD Camera"]);
    expect(r.suspected).toBe(false);
  });
});

describe("scoreDeviceTrust", () => {
  it("penalizes virtual cameras", () => {
    const { score } = scoreDeviceTrust({
      userAgent: "x",
      platform: "x",
      language: "en",
      cameraLabels: ["ManyCam Virtual Webcam"],
      virtualCameraSuspected: true,
      virtualCameraHits: ["manycam", "virtual"],
    });
    expect(score).toBeLessThan(0.2);
  });
});
