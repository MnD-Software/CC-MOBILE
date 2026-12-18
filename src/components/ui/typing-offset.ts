/** Window coordinates already include system bars and the resized Android viewport. */
export function typingOffset(
  offset: number,
  top: number,
  height: number,
  y: number,
  fieldHeight: number,
  keyboardTop?: number,
) {
  const bottom = Math.min(top + height, keyboardTop ?? Infinity);
  if (bottom <= top) return offset;
  if (fieldHeight > bottom - top) return Math.max(0, offset + y - top);
  const gap = Math.min(28, Math.max(0, (bottom - top - fieldHeight) / 2));
  const delta =
    y < top + gap ? y - top - gap : Math.max(0, y + fieldHeight + gap - bottom);
  return Math.max(0, offset + delta);
}

export function keyboardOverlap(
  top: number,
  height: number,
  keyboardTop?: number,
) {
  if (keyboardTop === undefined || keyboardTop <= top) return 0;
  return Math.max(0, Math.ceil(top + height - keyboardTop));
}
