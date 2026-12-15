// Some bundlers shorten 250ms to .25s. Without motion tokens, keep native input.
export function getScrollDuration(duration: string, scale: string) {
  const match = duration.trim().match(/^([\d.]+)(ms|s)$/)
  if (!match) return 0
  return (
    Number(match[1]) * (match[2] === "s" ? 1000 : 1) * Number(scale.trim() || 1)
  )
}

// Work in logical coordinates, including for a negative RTL scrollLeft.
export function getScrollTarget(
  current: number,
  target: number,
  delta: number,
  limit: number
) {
  const start = (target - current) * delta < 0 ? current : target
  return Math.max(0, Math.min(limit, start + delta))
}

// Exponential damping covers 98% of the remaining distance in one move.
// Keep fractions until the last half pixel so rounding can't stall the tail.
export function stepScroll(
  current: number,
  target: number,
  elapsed: number,
  duration: number
) {
  if (duration <= 0) return target
  const remaining = (target - current) * Math.exp((-4 * elapsed) / duration)
  return Math.abs(remaining) < 0.5 ? target : target - remaining
}
