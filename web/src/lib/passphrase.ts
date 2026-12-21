// Sends the telemetry passphrase typed by the player to the local bridge (`POST /api/passphrase`).

export type Sent = { ok: true } | { ok: false; error: string }

export async function sendPassphrase(
  passphrase: string,
  remember = false,
  fetcher: typeof fetch = (input, init) => fetch(input, init),
): Promise<Sent> {
  if (passphrase.trim() === '') return { ok: false, error: 'Passphrase vide' }
  try {
    const response = await fetcher('/api/passphrase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passphrase, remember }),
    })
    if (response.ok) return { ok: true }
    let reason = `le pont a répondu ${response.status}`
    try {
      const body = (await response.json()) as { errors?: unknown }
      if (Array.isArray(body.errors) && body.errors.length > 0) reason = body.errors.map(String).join(' ; ')
    } catch {
      // Not JSON: the status says enough.
    }
    return { ok: false, error: `Passphrase refusée : ${reason}` }
  } catch {
    return { ok: false, error: 'Le pont local ne répond pas.' }
  }
}
