// Sends the telemetry passphrase typed by the player to the local bridge (`POST /api/passphrase`).

import { t } from './i18n/index.svelte'

export type Sent = { ok: true } | { ok: false; error: string }

export async function sendPassphrase(
  passphrase: string,
  remember = false,
  fetcher: typeof fetch = (input, init) => fetch(input, init),
): Promise<Sent> {
  if (passphrase.trim() === '') return { ok: false, error: t('settings.passphrase.empty') }
  try {
    const response = await fetcher('/api/passphrase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passphrase, remember }),
    })
    if (response.ok) return { ok: true }
    let reason = t('settings.error.status', { status: response.status })
    try {
      const body = (await response.json()) as { errors?: unknown }
      if (Array.isArray(body.errors) && body.errors.length > 0) reason = body.errors.map(String).join(' ; ')
    } catch {
      // Not JSON: the status says enough.
    }
    return { ok: false, error: t('settings.passphrase.refused', { reason }) }
  } catch {
    return { ok: false, error: t('settings.error.down') }
  }
}
