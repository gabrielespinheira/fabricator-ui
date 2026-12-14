export function summarizeFrameSamples(timestamps: readonly number[]) {
  if (timestamps.length < 2) return null
  const intervals = timestamps
    .slice(1)
    .map((time, index) => time - timestamps[index])
    .sort((left, right) => left - right)
  const atPercentile = (percentile: number) =>
    intervals[Math.ceil(intervals.length * percentile) - 1]

  return {
    count: intervals.length,
    medianMs: atPercentile(0.5),
    p95Ms: atPercentile(0.95),
    maxMs: atPercentile(1),
  }
}
