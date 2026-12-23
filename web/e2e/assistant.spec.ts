// The configuration assistant (ticket 494), driven as an MCP client drives it: the relay
// `sd-bridge mcp` started by the test, JSON-RPC on its stdin / stdout.

import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { expect, test } from '@playwright/test'

const EXE = resolve(import.meta.dirname, '..', '..', 'bridge', 'target', 'debug', process.platform === 'win32' ? 'sd-bridge.exe' : 'sd-bridge')
const SETTINGS = resolve(import.meta.dirname, '..', 'e2e-settings.json')

/** A minimal MCP client over stdio. */
class Client {
  readonly process: ChildProcessWithoutNullStreams
  readonly #waiting = new Map<number, (message: Record<string, unknown>) => void>()
  #id = 0

  constructor() {
    this.process = spawn(EXE, ['mcp', '--settings', SETTINGS, '--port', '2950'])
    createInterface({ input: this.process.stdout }).on('line', (line) => {
      const message = JSON.parse(line) as Record<string, unknown>
      this.#waiting.get(message.id as number)?.(message)
    })
  }

  request(method: string, params: unknown = {}): Promise<Record<string, unknown>> {
    const id = ++this.#id
    const answer = new Promise<Record<string, unknown>>((done) => this.#waiting.set(id, done))
    this.process.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return answer
  }

  /** A tool's text answer, parsed when it is JSON. */
  async tool(name: string, args: unknown = {}): Promise<{ error: boolean; value: any }> {
    const answer = (await this.request('tools/call', { name, arguments: args })) as { result: { isError: boolean; content: { text: string }[] } }
    const text = answer.result.content[0].text
    let value: unknown = text
    try {
      value = JSON.parse(text)
    } catch {
      // A message.
    }
    return { error: answer.result.isError, value }
  }

  close(): void {
    this.process.stdin.end()
  }
}

test('an MCP client sets up a screen; the player sees it flagged and can undo it', async ({ page, request }) => {
  const client = new Client()
  try {
    await client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } })
    const tools = (await client.request('tools/list')) as { result: { tools: { name: string }[] } }
    expect(tools.result.tools.map((tool) => tool.name)).not.toContain('trigger')

    // Off by default: the relay says how to turn it on.
    const off = await client.tool('list_screens')
    expect(off.error).toBe(true)
    expect(String(off.value)).toContain('Réglages')

    await page.goto('/#/settings')
    const section = page.getByTestId('settings-assistant')
    await expect(section).toContainText('fournisseur')
    // (A bridge kept from an earlier run may have it on, with its files removed by the setup.)
    const enabled = section.getByTestId('assistant-enabled')
    if (await enabled.isChecked()) await enabled.uncheck()
    await enabled.check()
    await expect(section.getByTestId('assistant-config')).toContainText('"mcp"')

    // The editor is open while the assistant works (once it has read the count of changes).
    const counted = page.waitForResponse((r) => r.url().includes('/api/mcp/changes'))
    await page.goto('/#/editor')
    await counted
    const pilot = await client.tool('get_screen', { id: 'pilot' })
    expect(pilot.value.default, JSON.stringify(pilot.value)).toBe(true)
    const screen = {
      ...pilot.value.screen,
      id: 'ia-essai',
      name: 'Essai assistant',
      view: undefined,
      widgets: [
        { type: 'ship', x: 0, y: 0, w: 4, h: 1 },
        { type: 'actions', x: 0, y: 1, w: 4, h: 1, buttons: [{ action: 'v_lights', label: 'Feux' }] },
      ],
    }
    const saved = await client.tool('save_screen', { screen, baseRevision: 'none' })
    expect(saved.error, JSON.stringify(saved.value)).toBe(false)
    expect(saved.value.addedButtons).toEqual(['v_lights « Feux »'])
    expect((await client.tool('set_view_screen', { view: 'pilot', screenId: 'ia-essai' })).error).toBe(false)
    await expect(page.getByTestId('assistant-changed')).toBeVisible({ timeout: 10_000 })

    // A stale revision is refused (the player changed it meanwhile).
    const response = await request.put('/api/screens/ia-essai', { data: { ...screen, name: 'Modifié à la main' } })
    expect(response.ok()).toBe(true)
    const stale = await client.tool('save_screen', { screen, baseRevision: saved.value.revision })
    expect(stale.error).toBe(true)
    expect(String(stale.value)).toContain('conflit')

    // The undo of the assistant refuses to overwrite the player's change.
    const undo = await client.tool('undo_last_change')
    expect(undo.error).toBe(false) // the view map change, untouched since
    const refused = await client.tool('undo_last_change')
    expect(refused.error).toBe(true)

    // In the settings: the change and its button are flagged; the undo asks before overwriting.
    await page.goto('/#/settings')
    await expect(section.getByTestId('assistant-buttons')).toContainText('v_lights « Feux »')
    await section.getByTestId('assistant-undo').click()
    await section.getByRole('button', { name: 'Annuler quand même' }).click()
    await expect(page.getByTestId('toasts')).toContainText('annulée')
    expect((await request.get('/api/screens')).ok()).toBe(true)
    const left = (await (await request.get('/api/screens')).json()) as { id: string }[]
    expect(left.map((s) => s.id)).not.toContain('ia-essai')
  } finally {
    client.close()
  }
})
