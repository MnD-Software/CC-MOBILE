export type MenuOrigin = { x: number; y: number };
type Insets = { top: number; right: number; bottom: number; left: number };

/** Keep a short menu near its trigger and leave room for system navigation. */
export function menuPlacement(
  width: number,
  height: number,
  insets: Insets,
  panelHeight: number,
  origin?: MenuOrigin,
) {
  const margin = 12;
  const minX = insets.left + margin;
  const minY = insets.top + margin;
  const right = width - insets.right - margin;
  const bottom = height - insets.bottom - margin;
  if (!origin || right - minX < 310 || bottom - minY < 440) return null;
  const menuWidth = Math.min(340, right - minX);
  const maxHeight = Math.min(height * 0.8, bottom - minY);
  const measured = Math.min(panelHeight, maxHeight);
  const below = origin.y + 28;
  const above = origin.y - 28 - measured;
  const preferred =
    below + measured <= bottom
      ? below
      : above >= minY
        ? above
        : bottom - measured;
  return {
    width: menuWidth,
    maxHeight,
    left: Math.max(minX, Math.min(origin.x - menuWidth / 2, right - menuWidth)),
    top: Math.max(minY, Math.min(preferred, bottom - measured)),
  };
}
