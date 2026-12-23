import { describe, expect, it, vi } from 'vitest'
import { ChangeWatch, clientConfig, undoChange } from './assistant'

const answer = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }))

describe('configuration assistant', () => {
  it('tells a refused undo (a later change of the player) from other errors', async () => {
    const conflict = await undoChange(false, () => answer(409, { errors: ['modifié depuis'] }))
    expect(conflict).toEqual({ ok: false, conflict: true })
    const none = await undoChange(false, () => answer(404, { errors: ['aucune modification à annuler'] }))
    expect(none).toEqual({ ok: false, error: 'aucune modification à annuler' })
    const done = await undoChange(true, () => answer(200, { enabled: true, changes: 2, journal: [], command: null }))
    expect(done.ok).toBe(true)
  })

  it('reloads when the count of changes moves, not at the start nor after a restart', async () => {
    const counts = [3, 3, 4, 0, 1]
    const onChange = vi.fn()
    const watch = new ChangeWatch(onChange, () => Promise.resolve(counts.shift() ?? null))
    for (let i = 0; i < 5; i++) await watch.check()
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('gives a client configuration with the program and nothing secret', () => {
    const config = JSON.parse(clientConfig('C:\\StarDashboard\\sd-bridge.exe'))
    expect(config.mcpServers.stardashboard).toEqual({ command: 'C:\\StarDashboard\\sd-bridge.exe', args: ['mcp'] })
  })
})
