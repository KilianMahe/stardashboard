import { describe, expect, it } from 'vitest'
import { duplicate } from '../editor/model'
import { screenFor } from './activation'
import { DEFAULT_SCREENS } from './defaults'
import { HttpBackend, LocalBackend, ScreenLibrary, adoptLocalScreens } from './library.svelte'

function memory(initial?: unknown) {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set('stardashboard.screens', JSON.stringify(initial))
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data }
}

const pilot = DEFAULT_SCREENS.find((s) => s.id === 'pilot')!

describe('screen library', () => {
  it('shows the defaults when the player has no screen', async () => {
    const library = new ScreenLibrary(new LocalBackend(memory()))
    await library.load()
    expect(library.screens.map((s) => s.id)).toEqual(DEFAULT_SCREENS.map((s) => s.id))
    expect(library.isDefault('pilot')).toBe(true)
  })

  it('puts a saved copy first: it replaces the default for its view, deleting it brings the default back', async () => {
    const storage = memory()
    const library = new ScreenLibrary(new LocalBackend(storage))
    await library.load()
    const copy = { ...duplicate(pilot, ['pilot']), name: 'Mon pilote' }
    expect(await library.save(copy)).toEqual([])
    expect(screenFor(library.screens, 'pilot')?.id).toBe(copy.id)
    expect(library.screens).toHaveLength(DEFAULT_SCREENS.length + 1)

    // Saved apart from the defaults: a new library (a restart) finds it again.
    const again = new ScreenLibrary(new LocalBackend(storage))
    await again.load()
    expect(again.user.map((s) => s.name)).toEqual(['Mon pilote'])

    expect(await library.remove(copy.id)).toEqual([])
    expect(screenFor(library.screens, 'pilot')?.id).toBe('pilot')
  })

  it('lets a saved screen with a default identifier replace that default, never doubling it', async () => {
    const library = new ScreenLibrary(new LocalBackend(memory()))
    await library.load()
    await library.save({ ...pilot, name: 'Pilote modifié' })
    expect(library.screens.filter((s) => s.id === 'pilot').map((s) => s.name)).toEqual(['Pilote modifié'])
    expect(library.isDefault('pilot')).toBe(false)
    expect(library.isUser('pilot')).toBe(true)
  })

  it('refuses to save an invalid screen', async () => {
    const library = new ScreenLibrary(new LocalBackend(memory()))
    await library.load()
    const errors = await library.save({ ...pilot, id: 'Pas Valide' })
    expect(errors.length).toBeGreaterThan(0)
    expect(library.user).toEqual([])
  })

  it('keeps stored screens that no longer validate apart, with their errors', async () => {
    const library = new ScreenLibrary(new LocalBackend(memory([{ ...pilot, id: 'ok-1' }, { name: 'Cassé', widgets: 3 }])))
    await library.load()
    expect(library.user.map((s) => s.id)).toEqual(['ok-1'])
    expect(library.broken.map((b) => b.name)).toEqual(['Cassé'])
    expect(library.broken[0].errors.length).toBeGreaterThan(0)
  })
})

/** A fake bridge: `/api/screens` over a map. */
function fakeBridge(refuse?: string) {
  const files = new Map<string, unknown>()
  const calls: string[] = []
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    calls.push(`${method} ${url}`)
    if (method === 'GET') return Response.json([...files.values()].reverse())
    const id = decodeURIComponent(url.split('/').pop()!)
    if (method === 'PUT') {
      if (refuse) return Response.json({ errors: [refuse] }, { status: 400 })
      files.delete(id)
      files.set(id, JSON.parse(String(init?.body)))
      return new Response(null, { status: 204 })
    }
    return new Response(null, { status: files.delete(id) ? 204 : 404 })
  }) as typeof fetch
  return { files, calls, fetcher }
}

describe('bridge backend', () => {
  it('saves, lists and deletes through /api/screens', async () => {
    const bridge = fakeBridge()
    const library = new ScreenLibrary(new HttpBackend('/api/screens', bridge.fetcher))
    await library.load()
    const copy = duplicate(pilot, ['pilot'])
    expect(await library.save(copy)).toEqual([])
    expect(bridge.calls).toContain(`PUT /api/screens/${copy.id}`)
    const again = new ScreenLibrary(new HttpBackend('/api/screens', bridge.fetcher))
    await again.load()
    expect(again.user.map((s) => s.id)).toEqual([copy.id])
    expect(await again.remove(copy.id)).toEqual([])
    expect(bridge.files.size).toBe(0)
  })

  it('reports what the bridge refused, in its words', async () => {
    const bridge = fakeBridge('name : 1 à 40 caractères')
    const library = new ScreenLibrary(new HttpBackend('/api/screens', bridge.fetcher))
    await library.load()
    expect(await library.save(duplicate(pilot, []))).toEqual(['Enregistrement impossible : name : 1 à 40 caractères'])
    expect(library.user).toEqual([])
  })

  it('reports a bridge that cannot be reached', async () => {
    const library = new ScreenLibrary(new HttpBackend('/api/screens', (() => Promise.reject(new Error('hors ligne'))) as typeof fetch))
    await library.load()
    expect(library.loaded).toBe(true)
    expect(library.error).toContain('hors ligne')
  })

  it('moves the screens kept by the browser to the bridge once', async () => {
    const bridge = fakeBridge()
    const library = new ScreenLibrary(new HttpBackend('/api/screens', bridge.fetcher))
    await library.load()
    const storage = memory([{ ...duplicate(pilot, []), id: 'local-1' }, { broken: true }])
    let cleared = false
    await adoptLocalScreens(library, new LocalBackend(storage), () => (cleared = true))
    expect([...bridge.files.keys()]).toEqual(['local-1'])
    expect(cleared).toBe(true)
  })
})
