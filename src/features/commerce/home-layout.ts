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
  // Keep the circles close together instead of stretching three labels to
  // fill a narrow phone. Leave room for a swipe hint below four full tiles.
  const compactLabels = contentWidth < 358 && fontScale <= 1.1;
  const labelWidth = Math.ceil(
    (compactLabels ? 74 : 82) * Math.max(1, fontScale),
  );
  const capacity = Math.max(
    1,
    Math.floor((contentWidth + occasionGap) / (labelWidth + occasionGap)),
  );
  const occasionColumns = capacity >= 6 ? 6 : Math.min(4, capacity);
  const gridColumns = Math.min(3, occasionColumns);
  const tileWidth = (columns: number) =>
    (contentWidth - (columns - 1) * occasionGap) / columns;
  const occasionWidth = Math.min(
    tileWidth(occasionColumns),
    Math.max(labelWidth, occasionColumns === 4 ? 96 : 86),
  );
  const gridWidth = Math.min(tileWidth(gridColumns), Math.max(94, labelWidth));
  const occasionSize = Math.min(66, occasionWidth - 10);
  const gridSpan = gridWidth * gridColumns + occasionGap * (gridColumns - 1);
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
    gridWidth,
    collectionCardWidth,
    productCardWidth,
  };
}
