export type Sample = { time: number; level: number }
export type Span = { start: number; end: number }

export function below(samples: Sample[], threshold: number): Span[] {
  const spans: Span[] = []
  for (let index = 1; index < samples.length; index++) {
    const left = samples[index - 1]
    const right = samples[index]
    const gap = right.time - left.time
    if (left.level > threshold && right.level > threshold) continue
    let start = left.time
    let end = right.time
    if (left.level > threshold || right.level > threshold) {
      const crossing = left.time + gap * (threshold - left.level) / (right.level - left.level)
      if (left.level > threshold) start = crossing
      else end = crossing
    }
    if (end <= start) continue
    const previous = spans.at(-1)
    if (previous && Math.abs(previous.end - start) < 1e-7) previous.end = end
    else spans.push({ start, end })
  }
  return spans
}

/** 找出超出间隔上限的相邻样点，标记为断开位置。 */
export function gaps<T extends Sample>(samples: T[], maxGap: number): { left: T; right: T }[] {
  const found: { left: T; right: T }[] = []
  for (let index = 1; index < samples.length; index++) {
    if (samples[index].time - samples[index - 1].time > maxGap) found.push({ left: samples[index - 1], right: samples[index] })
  }
  return found
}
