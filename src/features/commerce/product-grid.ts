// A search or saved collection has the whole pane. Keep the narrower
// category rail grid compact and allow fewer columns for larger text.
export function productGrid(
  available: number,
  fontScale: number,
  fullWidth = false,
) {
  const gap = fullWidth ? 14 : 10;
  const width = Math.max(0, available - (fullWidth ? 12 : 0));
  const scale = Math.max(1, fontScale);
  const minimum = (fullWidth ? 136 : 110) * scale;
  const columns = Math.max(1, Math.floor((width + gap) / (minimum + gap)));
  const gutters = gap * (columns - 1);
  const tileWidth = Math.min(
    Math.round((fullWidth ? 182 : 164) * scale),
    Math.floor((width - gutters) / columns),
  );
  const inset = Math.max(
    0,
    Math.floor((available - tileWidth * columns - gutters) / 2),
  );
  return { columns, tileWidth, gap, inset };
}
