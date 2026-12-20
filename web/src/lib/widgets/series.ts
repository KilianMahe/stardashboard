// Samples of a value over a sliding time window, for curves.

/** Samples of one value: times in seconds, values (`null` for a gap), oldest first. */
export class SlidingSeries {
  readonly times: number[] = []
  readonly values: (number | null)[] = []

  /** `window` in seconds: older samples are dropped. */
  constructor(readonly window: number) {}

  /** Adds a sample at `time` (seconds) and drops the samples that left the window. */
  push(time: number, value: number | null): void {
    const last = this.times.at(-1)
    if (last !== undefined && time < last) {
      // Clock went back: start over rather than draw a loop.
      this.clear()
    }
    this.times.push(time)
    this.values.push(value)
    const oldest = time - this.window
    let drop = 0
    while (drop < this.times.length - 1 && this.times[drop] < oldest) drop++
    if (drop > 0) {
      this.times.splice(0, drop)
      this.values.splice(0, drop)
    }
  }

  clear(): void {
    this.times.length = 0
    this.values.length = 0
  }

  /** Smallest and largest values in the window, `null` with no value. */
  extent(): [number, number] | null {
    let min = Infinity
    let max = -Infinity
    for (const value of this.values) {
      if (value === null) continue
      if (value < min) min = value
      if (value > max) max = value
    }
    return min === Infinity ? null : [min, max]
  }
}
