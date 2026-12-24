export const productGap = 10;

// Use the space left after rails, safe areas and page padding have been applied.
export function productGrid(available: number, fontScale: number) {
  const width = Math.max(0, available);
  const scale = Math.max(1, fontScale);
  const minimum = 110 * scale;
  const columns = Math.max(
    1,
    Math.floor((width + productGap) / (minimum + productGap)),
  );
  const tileWidth = Math.min(
    Math.round(164 * scale),
    Math.floor((width - productGap * (columns - 1)) / columns),
  );
  return { columns, tileWidth };
}
