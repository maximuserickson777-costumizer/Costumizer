/** Index to focus when Tab/Shift+Tab is pressed among `count` focusable items, or null to let the browser decide. */
export function nextTrapIndex(count: number, current: number, shift: boolean): number | null {
  if (count === 0) return -1
  if (shift && current <= 0) return count - 1
  if (!shift && current === count - 1) return 0
  return null
}
