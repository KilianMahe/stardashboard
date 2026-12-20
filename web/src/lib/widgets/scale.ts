// Ticks of moving scales (tapes, compass).

export interface Tick {
  value: number
  /** Offset from the center of the scale, in pixels (positive: up for a tape, right for a compass). */
  offset: number
  major: boolean
}

/**
 * Ticks of a tape centered on `value`: every `step`, a major one every `majorEvery` steps,
 * within `span` value units on each side, `pixelsPerUnit` apart.
 */
export function tapeTicks(value: number, span: number, step: number, majorEvery: number, pixelsPerUnit: number): Tick[] {
  if (!(step > 0) || !Number.isFinite(value)) return []
  const ticks: Tick[] = []
  const first = Math.ceil((value - span) / step)
  const last = Math.floor((value + span) / step)
  for (let i = first; i <= last; i++) {
    const tickValue = i * step
    ticks.push({ value: tickValue, offset: (tickValue - value) * pixelsPerUnit, major: i % majorEvery === 0 })
  }
  return ticks
}

/** A heading in 0…360 (excluded). */
export function wrapHeading(degrees: number): number {
  return ((degrees % 360) + 360) % 360
}

/** Compass label of a heading tick: N, NE, E… on cardinals and inter-cardinals, else degrees. */
export function headingLabel(degrees: number): string {
  const h = wrapHeading(Math.round(degrees))
  const names: Record<number, string> = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' }
  return names[h] ?? String(h).padStart(3, '0')
}

/** Compass ticks centered on `heading`, wrapping around north. */
export function compassTicks(heading: number, span: number, step: number, majorEvery: number, pixelsPerDegree: number): Tick[] {
  return tapeTicks(heading, span, step, majorEvery, pixelsPerDegree).map((tick) => ({
    ...tick,
    value: wrapHeading(tick.value),
  }))
}
