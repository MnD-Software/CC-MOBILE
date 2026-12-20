import { tokens } from "../../theme/tokens";

export const CELEBRATION_DURATION = 6800;

// The reverse of each foil is darker so its colour survives a turn on white.
const foil = [
  [tokens.color.brand, "#A40760"],
  [tokens.color.accent, "#126BA7"],
  ["#BBC7DB", "#75839F"],
  ["#FF74BA", "#D02D83"],
  ["#6BD7FF", "#2188C0"],
] as const;

export function celebrationPieces(compact = false) {
  // Repeatable trajectories keep dropped frames and late WebView loads in sync.
  let seed = 1743;
  function sample() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return Array.from({ length: compact ? 54 : 500 }, (_, index) => {
    const depth = index % 10 < 4 ? 0 : index % 10 < 8 ? 1 : 2;
    const shower = index % 7 >= 3;
    const [color, reverse] = foil[Math.floor(sample() * foil.length)];
    const delay = shower ? 0.14 + sample() * 0.19 : sample() * 0.045;
    // The larger, nearer pieces cross the viewport faster.
    const end = (shower ? 0.84 : 0.72) + sample() * 0.16 - depth * 0.055;
    return {
      index,
      depth,
      shower,
      color,
      reverse,
      side: index % 2,
      delay: +delay.toFixed(4),
      end: +end.toFixed(4),
      size: +(2.1 + depth * 1.85 + sample() * 1.5).toFixed(2),
      energy: +(0.55 + sample() * 0.43).toFixed(3),
      phase: +(sample() * Math.PI * 2).toFixed(3),
      spin: +((sample() < 0.5 ? -1 : 1) * (3.2 + sample() * 9)).toFixed(3),
      flutter: +(10 + sample() * 13).toFixed(3),
      drag: +(0.075 + sample() * 0.12).toFixed(3),
    };
  }).sort((a, b) => a.depth - b.depth);
}

// Distance under linear drag, scaled to meet the lower edge at the end.
export function gracefulFall(
  t: number,
  rise: number,
  height: number,
  drag = 0.12,
  shower = false,
) {
  const apex = shower ? 0 : 0.18;
  if (apex && t <= apex) return -rise * (1 - (1 - t / apex) ** 3);
  const u = (t - apex) / (1 - apex);
  const ramp = drag * (shower ? 0.44 : 1);
  const fall =
    (u - ramp * (1 - Math.exp(-u / drag))) /
    (1 - ramp * (1 - Math.exp(-1 / drag)));
  return -rise + (height + rise) * fall;
}
