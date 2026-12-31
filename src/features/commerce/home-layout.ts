export const occasionGap = 6;
export const collectionGap = 10;

export function homeLayout(
  availableWidth: number,
  height: number,
  fontScale: number,
) {
  // Match the centred scroll container and its two 16pt gutters.
  const contentWidth = Math.max(1, Math.min(availableWidth, 600) - 32);
  const heroHeight = Math.round(
    Math.max(
      (height <= 700 || availableWidth < 360) && fontScale <= 1.15 ? 168 : 194,
      Math.min(236, contentWidth * 0.6, height * 0.27),
    ),
  );
  const largeText = fontScale > 1.15;
  // Use the same tile pitch in the rail and the expanded grid. Stretching
  // labels to fill the row introduced large gaps around fixed-size artwork.
  const compactLabels = contentWidth < 358 && fontScale <= 1.1;
  const occasionWidth = Math.min(
    contentWidth,
    Math.ceil((compactLabels ? 74 : 82) * Math.max(1, fontScale)),
  );
  // Keep the visible gap at 16pt. With accessibility text, let labels
  // grow independently once the artwork reaches its maximum size.
  const occasionSize = Math.min(92, occasionWidth + occasionGap - 16);
  const occasionColumns = Math.min(
    6,
    Math.floor((contentWidth + occasionGap) / (occasionWidth + occasionGap)),
  );
  const gridColumns = Math.min(3, occasionColumns);
  const gridSpan = (occasionWidth + occasionGap) * gridColumns - occasionGap;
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
    compactLabels,
    gridSpan,
    occasionWidth,
    occasionSize,
    occasionColumns,
    collectionCardWidth,
    productCardWidth,
  };
}
