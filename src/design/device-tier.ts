import { useEffect, useState } from "react";
import { Dimensions, PixelRatio, Platform } from "react-native";

/**
 * "full" runs every effect. "lite" keeps the same look with cheaper
 * techniques (gradients instead of live blur, fewer particles, a lower
 * WebGL resolution) so older or budget phones stay smooth.
 */
export type DeviceTier = "full" | "lite";

type Signals = {
  os: string;
  version: number | string;
  pixelRatio: number;
  width: number;
  height: number;
  cores?: number;
  memoryGb?: number;
};

/** First guess from what every phone exposes, before any measurement. */
export function guessTier(s: Signals): DeviceTier {
  if (s.os === "android") {
    const api = typeof s.version === "number" ? s.version : Number(s.version);
    // Start conservatively on older OS releases and compact low-density phones.
    if (!Number.isFinite(api) || api < 30) return "lite";
    if (s.pixelRatio <= 2 && Math.min(s.width, s.height) <= 360) return "lite";
    return "full";
  }
  if (s.os === "ios") {
    const major = parseInt(String(s.version), 10);
    if (Number.isFinite(major) && major < 16) return "lite";
    if (s.pixelRatio <= 2 && Math.max(s.width, s.height) <= 667) return "lite";
    return "full";
  }
  if ((s.cores && s.cores <= 2) || (s.memoryGb && s.memoryGb <= 2))
    return "lite";
  return "full";
}

/** A fast median can hide repeated dropped frames during a fling. */
export function tierFromFrames(intervals: number[]): DeviceTier | null {
  const usable = intervals.filter((ms) => ms > 0 && ms < 1000);
  if (usable.length < 20) return null;
  const sorted = [...usable].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const slowFrames = usable.filter((ms) => ms >= 30).length;
  return 1000 / median < 45 || slowFrames >= usable.length * 0.3
    ? "lite"
    : "full";
}

function signals(): Signals {
  const { width, height } = Dimensions.get("window");
  const nav =
    typeof navigator === "object"
      ? (navigator as { hardwareConcurrency?: number; deviceMemory?: number })
      : {};
  return {
    os: Platform.OS,
    version: Platform.Version,
    pixelRatio: PixelRatio.get(),
    width,
    height,
    cores: Platform.OS === "web" ? nav.hardwareConcurrency : undefined,
    memoryGb: Platform.OS === "web" ? nav.deviceMemory : undefined,
  };
}

function initialTier(): DeviceTier {
  try {
    return guessTier(signals());
  } catch {
    return "full";
  }
}

let current: DeviceTier = initialTier();
let probed = false;
let sampling = false;
let scrollSamples = 0;
const listeners = new Set<(tier: DeviceTier) => void>();

// Warm-up and scrolling share one bounded sample. Never run a permanent frame listener.
function probe() {
  if (
    probed ||
    current === "lite" ||
    typeof requestAnimationFrame !== "function"
  )
    return;
  probed = true;
  setTimeout(measureFrames, 1500);
}

export function checkScrollPerformance() {
  if (
    Platform.OS === "web" ||
    scrollSamples >= 2 ||
    sampling ||
    current === "lite" ||
    typeof requestAnimationFrame !== "function"
  )
    return;
  scrollSamples++;
  measureFrames();
}

function measureFrames() {
  if (sampling || current === "lite") return;
  sampling = true;
  const intervals: number[] = [];
  let last: number | undefined;
  let elapsed = 0;
  let frames = 0;
  const step = (now: number) => {
    if (last !== undefined && now > last && now - last < 1000) {
      intervals.push(now - last);
      elapsed += now - last;
    }
    last = now;
    if (
      ++frames < 300 &&
      elapsed < 3000 &&
      (elapsed < 1200 || intervals.length < 20)
    ) {
      requestAnimationFrame(step);
      return;
    }
    sampling = false;
    if (tierFromFrames(intervals) === "lite") {
      current = "lite";
      listeners.forEach((listener) => listener(current));
    }
  };
  requestAnimationFrame(step);
}

export function deviceTier() {
  return current;
}

export function useDeviceTier() {
  const [tier, setTier] = useState(current);
  useEffect(() => {
    listeners.add(setTier);
    probe();
    setTier(current);
    return () => {
      listeners.delete(setTier);
    };
  }, []);
  return tier;
}
