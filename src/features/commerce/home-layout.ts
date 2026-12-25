export const occasionGap = 8;
export const collectionGap = 10;

export function homeLayout(
  availableWidth: number,
  height: number,
  fontScale: number,
) {
  // Match the centred scroll container and its two 16pt gutters.
  const contentWidth = Math.max(1, Math.min(availableWidth, 600) - 32);
  const heroHeight = Math.round(
    Math.max(194, Math.min(236, contentWidth * 0.6, height * 0.27)),
  );
  const largeText = fontScale > 1.15;
  // Keep whole occasions in view, leaving space for longer labels at larger type sizes.
  const slots = Math.min(
    6,
    Math.max(
      1,
      Math.floor((contentWidth + occasionGap) / (largeText ? 92 : 72)),
    ),
  );
  const occasionWidth = Math.min(
    largeText ? 100 : 76,
    Math.floor((contentWidth + occasionGap) / slots) - occasionGap,
  );
  const occasionSize = Math.max(1, Math.min(58, occasionWidth - 6));
  const collectionCardWidth = Math.min(
    contentWidth,
    Math.round(
      largeText
        ? Math.max(158, Math.min(194, contentWidth * 0.46))
        : Math.max(126, Math.min(174, contentWidth * 0.4)),
    ),
  );
  const productCardWidth = Math.min(
    contentWidth,
    Math.round(
      largeText
        ? Math.max(174, Math.min(184, (contentWidth - 14) / 1.8))
        : Math.max(128, Math.min(154, (contentWidth - 13) / 2.45)),
    ),
  );
  return {
    contentWidth,
    heroHeight,
    occasionWidth,
    occasionSize,
    collectionCardWidth,
    productCardWidth,
  };
}
