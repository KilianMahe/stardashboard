// The overlay's layout on the bridge (`/api/overlay`): read from anywhere, changed from this PC.

import { defaultOverlay, parseOverlay, type OverlayLayout } from './schema'
import { readAppearance, type Appearance } from '../styles/appearance.svelte'

type Fetch = (input: string, init?: RequestInit) => Promise<Response>
const browserFetch: Fetch = (input, init) => fetch(input, init)

/** The layout to show, the revision it comes with, and why a saved one was set aside. */
export interface LoadedOverlay {
  layout: OverlayLayout
  revision: number
  saved: boolean
  errors: string[]
  /** The style of the whole app (settings), which the overlay takes unless the layout has its own. */
  appearance?: Appearance
}

async function answer(response: Response): Promise<LoadedOverlay> {
  const body = (await response.json().catch(() => ({}))) as { layout?: unknown; revision?: number; errors?: string[]; appearance?: unknown }
  if (!response.ok) throw new Error(body.errors?.join(' ; ') ?? String(response.status))
  const revision = body.revision ?? 0
  const appearance = readAppearance(body.appearance)
  if (body.layout === null || body.layout === undefined) return { layout: defaultOverlay(), revision, saved: false, errors: [], appearance }
  const parsed = parseOverlay(body.layout)
  return parsed.ok
    ? { layout: parsed.overlay, revision, saved: true, errors: [], appearance }
    : { layout: defaultOverlay(), revision, saved: true, errors: parsed.errors, appearance }
}

export async function loadOverlay(fetcher: Fetch = browserFetch): Promise<LoadedOverlay> {
  return answer(await fetcher('/api/overlay', { cache: 'no-store' }))
}

export async function saveOverlay(layout: OverlayLayout, fetcher: Fetch = browserFetch): Promise<LoadedOverlay> {
  return answer(
    await fetcher('/api/overlay', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(layout) }),
  )
}

export async function resetOverlay(fetcher: Fetch = browserFetch): Promise<LoadedOverlay> {
  return answer(await fetcher('/api/overlay', { method: 'DELETE' }))
}

/** Where the overlay's frame rate measure is (`/api/overlay/bench`). */
export interface BenchState {
  running: boolean
  cycle: number
  cycles: number
  withOverlay: boolean
  phaseSeconds: number
  without: number | null
  with: number | null
  /** The "1 % low" frame rates. */
  withoutLow: number | null
  withLow: number | null
  error: string | null
}

export async function loadBench(fetcher: Fetch = browserFetch): Promise<BenchState> {
  const response = await fetcher('/api/overlay/bench', { cache: 'no-store' })
  if (!response.ok) throw new Error(String(response.status))
  return (await response.json()) as BenchState
}

/** Starts the measure: a phase without, then a phase with the overlay, three times. */
export async function startBench(phaseSeconds: number, fetcher: Fetch = browserFetch): Promise<BenchState> {
  const response = await fetcher('/api/overlay/bench', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phaseSeconds }),
  })
  const body = (await response.json().catch(() => ({}))) as BenchState & { errors?: string[] }
  if (!response.ok) throw new Error(body.errors?.join(' ; ') ?? String(response.status))
  return body
}

/** The change of the frame rate with the overlay, in % (`null` without a result). */
export function benchChange(state: Pick<BenchState, 'with' | 'without'>): number | null {
  if (state.with === null || state.without === null || state.without <= 0) return null
  return ((state.with - state.without) / state.without) * 100
}
