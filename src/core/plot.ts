import type { Plot } from '../core/types'

export function chartScale(plot: Plot) {
  const values = plot.marks.flatMap(mark => [mark.value, mark.limit ?? mark.value])
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const size = hi - lo || 1
  return (value: number) => (value - lo) / size
}
