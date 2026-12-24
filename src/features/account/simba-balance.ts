export type Side = -1 | 0 | 1;
type Track = { inputRange: number[]; outputRange: number[] };

// Reanimated supplies screen-relative acceleration on both platforms. Use
// its direction so the same tilt feels alike in g and m/s?. Discard impacts
// and filter brief shakes independently of the display refresh rate.
export function filteredTilt(
  previous: number,
  { x, y, z }: { x: number; y: number; z: number },
  dt: number,
) {
  "worklet";
  const length = Math.sqrt(x * x + y * y + z * z);
  const valid = (length > 0.7 && length < 1.35) || (length > 7 && length < 13);
  const target = valid ? (9.81 * x) / length : 0;
  const alpha = 1 - Math.exp(-Math.min(50, Math.max(0, dt)) / 95);
  return previous + (target - previous) * alpha;
}

// Screen-relative gravity, in m/s². Engage near 5°, release near 2.5°.
// The gap keeps an unsteady hand from repeatedly starting and stopping a slide.
export function downhill(x: number, previous: Side): Side {
  "worklet";
  if (!Number.isFinite(x)) return 0;
  if (x >= 0.85) return 1;
  if (x <= -0.85) return -1;
  return x * previous > 0.42 ? previous : 0;
}

// The sprite track contains hundreds of paw changes. Find the active pair
// without scanning the entire routine on every animation frame.
export function sampleTrack(track: Track, time: number) {
  "worklet";
  const { inputRange: t, outputRange: v } = track;
  let lo = 0,
    hi = t.length - 1;
  if (time <= t[0]) return v[0];
  if (time >= t[hi]) return v[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (time < t[mid]) hi = mid;
    else lo = mid;
  }
  return v[lo] + (v[hi] - v[lo]) * ((time - t[lo]) / (t[hi] - t[lo]));
}

// Find the stride at the exact landing spot in the original direction. Skipping
// the tumble and rest segments also handles leveling midway through a slide.
export function resumeStride(
  track: Track,
  returnStart: number,
  x: number,
  facing: -1 | 1,
) {
  "worklet";
  const { inputRange: t, outputRange: v } = track;
  for (let i = 1; i < t.length; i++) {
    if (facing === -1 ? t[i - 1] < returnStart : t[i] > returnStart) continue;
    const span = v[i] - v[i - 1];
    if (span * facing <= 0) continue;
    const progress = (x - v[i - 1]) / span;
    if (progress >= 0 && progress <= 1) {
      return t[i - 1] + progress * (t[i] - t[i - 1]);
    }
  }
  return facing === -1 ? returnStart : 0;
}

type Routine = ReturnType<typeof import("./PixelSimba").navbarRoutine>;
type Balance = {
  mode: "walk" | "struggle" | "slide" | "fall" | "recover";
  time: number;
  x: number;
  facing: -1 | 1;
  side: Side;
  velocity: number;
  elapsed: number;
};

export const initialBalance: Balance = {
  mode: "walk",
  time: 0,
  x: 0,
  facing: 1,
  side: 0,
  velocity: 0,
  elapsed: 0,
};

// Express speed in rail lengths per second so the same tilt feels alike
// on different phone sizes. A full-speed crossing still takes over 1.4 s.
export function slideSpeed(gravity: number) {
  "worklet";
  const strength = Math.min(1, Math.max(0, (Math.abs(gravity) - 0.42) / 6.5));
  return 0.048 + 0.64 * strength;
}

export const struggleDuration = 1450;

// Two short gains, then the paws lose traction. Evaluate the same curve at
// both ends of each frame so the distance is independent of refresh rate.
function uphillOffset(ms: number) {
  "worklet";
  const p = ms / struggleDuration;
  return (
    7 * Math.sin(Math.PI * p) + 1.6 * Math.sin(6 * Math.PI * p) - 10 * p ** 3
  );
}

export function advanceBalance(
  state: Balance,
  gravity: number,
  deltaMs: number,
  distance: number,
  motion: Routine,
): Balance {
  "worklet";
  const dt = Math.min(50, Math.max(0, deltaMs));
  const side = downhill(gravity, state.side);
  const elapsed = state.elapsed + dt;
  if (state.mode === "walk") {
    const time = (state.time + dt) % motion.duration;
    const x = sampleTrack(motion.travel, time);
    const facing = sampleTrack(motion.facing, time) < 0 ? -1 : 1;
    // Let the existing playful tumble finish if the phone tips mid-fall.
    const startSlide =
      side !== 0 &&
      (time < motion.fallStart || time >= motion.fallStart + fallDuration) &&
      x <= distance;
    // A sleeping or stationary Simba can't be caught mid-stride.
    const fightingSlope =
      startSlide &&
      side === -facing &&
      (x - sampleTrack(motion.travel, time - 1)) * facing > 0;
    return {
      mode: fightingSlope ? "struggle" : startSlide ? "slide" : "walk",
      time,
      x,
      facing,
      side: startSlide ? side : 0,
      velocity: 0,
      elapsed: 0,
    };
  }

  if (state.mode === "fall") {
    // A missed grip commits the fall, even if the phone is leveled midair.
    // Move in from the rim only once he is completely below the bar.
    const inset = Math.min(50, distance * 0.2);
    if (elapsed < fallDuration) {
      return {
        ...state,
        elapsed,
        x:
          elapsed < hiddenAt
            ? state.x
            : state.side === 1
              ? distance - inset
              : inset,
      };
    }
    return {
      ...state,
      mode: "recover",
      elapsed: 0,
      velocity: 0,
    };
  }

  if (state.mode === "recover") {
    // After a fall, one sustained tilt must not cause an endless series of falls.
    if (state.side && side === state.side) return state;
    if (side) return { ...state, mode: "slide", side, elapsed: 0, velocity: 0 };
    if (elapsed < 320) return { ...state, side: 0, elapsed };
    return {
      ...state,
      mode: "walk",
      side: 0,
      elapsed: 0,
      velocity: 0,
      time: resumeStride(
        motion.travel,
        motion.returnStart,
        state.x,
        state.facing,
      ),
    };
  }

  if (!side) return { ...state, mode: "recover", side: 0, elapsed: 0 };
  if (state.mode === "struggle") {
    if (side !== state.side) {
      return { ...state, mode: "slide", side, elapsed: 0, velocity: 0 };
    }
    // Steeper inclines tire him sooner, even if the angle changes mid-step.
    const effort = Math.min(
      struggleDuration,
      state.elapsed + dt * (0.9 + slideSpeed(gravity)),
    );
    const dx =
      state.facing * (uphillOffset(effort) - uphillOffset(state.elapsed));
    const x = Math.max(0, Math.min(distance, state.x + dx));
    if (effort >= struggleDuration) {
      return {
        ...state,
        mode: "slide",
        x,
        elapsed: 0,
        velocity: side * Math.min(24, slideSpeed(gravity) * distance),
      };
    }
    return { ...state, x, elapsed: effort };
  }
  // Smooth changes of slope and reversals without ever mirroring the sprite.
  const target = side * slideSpeed(gravity) * distance;
  const velocity =
    state.velocity + (target - state.velocity) * (1 - Math.exp(-dt / 115));
  const x = Math.max(0, Math.min(distance, state.x + (velocity * dt) / 1000));
  const atEdge = side === 1 ? x === distance : x === 0;
  const hanging = atEdge && side === state.side ? elapsed : 0;
  if (hanging >= 190)
    return { ...state, mode: "fall", x, side, velocity: 0, elapsed: 0 };
  return { ...state, x, side, velocity, elapsed: hanging };
}

// Both the spontaneous slip and a tilt use the same beats. The two pulls get
// weaker before gravity takes over. The invisible second hides the reset.
export const hiddenAt = 1320;
export const fallDuration = hiddenAt + 1000 + 360;
const returnAt = hiddenAt + 1000;
export const fallBeats = [
  { ms: 0, x: 0, y: 0, angle: 0, pose: "slip" },
  { ms: 120, x: 9, y: 0, angle: 5, pose: "crouch" },
  { ms: 320, x: 32, y: 10, angle: 29, pose: "grab" },
  { ms: 470, x: 25, y: 4, angle: 12, pose: "scramble" },
  { ms: 630, x: 37, y: 14, angle: 41, pose: "grab" },
  { ms: 750, x: 32, y: 8, angle: 24, pose: "scramble" },
  { ms: 880, x: 40, y: 12, angle: 35, pose: "grab" },
  { ms: hiddenAt, x: 66, y: 84, angle: 106, pose: "blink" },
  { ms: returnAt, x: 0, y: -12, angle: -9, pose: "blink" },
  { ms: returnAt + 160, x: 0, y: 1, angle: 2, pose: "crouch" },
  { ms: returnAt + 240, x: 0, y: -2, angle: -2, pose: "still" },
  { ms: fallDuration, x: 0, y: 0, angle: 0, pose: "still" },
] as const;

export function rimFall(ms: number) {
  "worklet";
  let i = 1;
  while (i < fallBeats.length - 1 && ms >= fallBeats[i].ms) i++;
  const a = fallBeats[i - 1],
    b = fallBeats[i];
  const t = Math.max(0, Math.min(1, (ms - a.ms) / (b.ms - a.ms)));
  const dropping = b.ms === hiddenAt;
  const landing = a.ms === returnAt;
  const eased = t * t * (3 - 2 * t);
  const vertical = dropping || landing ? t * t : eased;
  const y = a.y + (b.y - a.y) * vertical;
  // The forepaws release before the body drops. Keep the reset hidden so
  // the landing starts above the rim and never passes through a tab.
  const release = Math.min(1, t * 2.1);
  return {
    // Carry him out past the rounded end before gravity pulls him down.
    // The 28pt inset and 34pt sprite are fully clear at 62pt of travel.
    x: a.x + (b.x - a.x) * (dropping ? release * (2 - release) : eased),
    y,
    angle: a.angle + (b.angle - a.angle) * (dropping ? t : eased),
    opacity:
      ms < hiddenAt
        ? Math.min(1, (84 - y) / 28)
        : Math.min(1, Math.max(0, (ms - returnAt) / 100)),
    pose: dropping && t > 0.32 ? ("blink" as const) : a.pose,
  };
}
