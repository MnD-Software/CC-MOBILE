import { tokens } from "../../theme/tokens";

export const CELEBRATION_DURATION = 6800;
export const GIFT_DURATION = 8200;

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
  return Array.from({ length: compact ? 72 : 720 }, (_, index) => {
    const depth = index % 10 < 4 ? 0 : index % 10 < 8 ? 1 : 2;
    const shower = index % 8 >= 3;
    const [color, reverse] = foil[Math.floor(sample() * foil.length)];
    const delay = shower ? 0.105 + sample() * 0.28 : sample() * 0.074;
    // Spread arrivals and exits independently so the shower has a soft tail.
    const end = shower
      ? 0.75 + delay * 0.34 + sample() * 0.118 - depth * 0.052
      : 0.66 + sample() * 0.285 - depth * 0.05;
    return {
      index,
      depth,
      shower,
      color,
      reverse,
      side: (index + Math.floor(index / 8)) % 2,
      delay: +delay.toFixed(4),
      end: +end.toFixed(4),
      size: +(2.1 + depth * 1.85 + sample() * 1.5).toFixed(2),
      energy: +(0.55 + sample() * 0.43).toFixed(3),
      phase: +(sample() * Math.PI * 2).toFixed(3),
      spin: +((sample() < 0.5 ? -1 : 1) * (3.2 + sample() * 9)).toFixed(3),
      flutter: +(9 + sample() * 10).toFixed(3),
      drag: +(0.075 + sample() * 0.12).toFixed(3),
    };
  }).sort((a, b) => a.depth - b.depth);
}

// The first foils rise as the envelope opens. Lighter pieces follow in waves.
export function giftPieces() {
  const metals = [
    ["#FFDB81", "#B66A27"],
    ["#FFE9AC", "#C9873B"],
    ["#F5B4CB", "#BC477F"],
    ["#D0E4FF", "#8195BA"],
  ];
  return celebrationPieces()
    .filter((p) => p.index < 700)
    .map((p) => {
      const [color, reverse] = metals[(p.index * 7 + p.depth) % metals.length];
      return {
        ...p,
        color,
        reverse,
        delay: 0.052 + p.delay * (p.shower ? 1.04 : 0.93),
        end: 0.07 + p.end * 0.925,
        size: p.size * 0.87,
        spin: p.spin * 0.78,
        flutter: p.flutter * 0.78,
      };
    });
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
