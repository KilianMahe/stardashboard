<script lang="ts">
  import { onMount } from 'svelte'
  import type { BridgeClient } from '../lib/bridge.svelte'
  import { sendPassphrase } from '../lib/passphrase'
  import type { ScreenLibrary } from '../lib/screens/library.svelte'
  import { loadSettings, restartBridge, saveSettings, validPort, type Settings } from '../lib/settings'
  import { VIEWS, type ViewId } from '../lib/views.svelte'

  /**
   * The player's settings: port and local network (applied by restarting the bridge), the screen of
   * each view, and the game's telemetry passphrase when the bridge cannot read it.
   */
  let { bridge, library, onsaved }: { bridge: BridgeClient; library: ScreenLibrary; onsaved: (settings: Settings) => void } = $props()

  let settings = $state<Settings | null>(null)
  let port = $state('')
  let lan = $state(false)
  let screens = $state<Partial<Record<ViewId, string>>>({})
  let message = $state<{ tone: 'ok' | 'error'; text: string } | null>(null)
  let busy = $state(false)

  let passphrase = $state('')
  let remember = $state(true)

  const portOk = $derived(validPort(port))
  const demo = $derived(bridge.status?.demo ?? false)

  function take(next: Settings) {
    settings = next
    port = String(next.port)
    lan = next.lan
    screens = { ...next.screens }
    onsaved(next)
  }

  onMount(async () => {
    const loaded = await loadSettings()
    if (loaded.ok) take(loaded.value)
    else message = { tone: 'error', text: `Réglages indisponibles : ${loaded.error}` }
  })

  async function save(event: SubmitEvent) {
    event.preventDefault()
    if (!portOk) return
    busy = true
    const chosen = Object.fromEntries(Object.entries(screens).filter(([, id]) => id)) as Partial<Record<ViewId, string>>
    const saved = await saveSettings({ port: Number(port), lan, screens: chosen })
    busy = false
    if (saved.ok) {
      take(saved.value)
      message = { tone: 'ok', text: saved.value.restartNeeded ? 'Réglages enregistrés : redémarrez le pont pour les appliquer.' : 'Réglages enregistrés.' }
    } else {
      message = { tone: 'error', text: `Réglages refusés : ${saved.error}` }
    }
  }

  async function restart() {
    busy = true
    const answer = await restartBridge()
    busy = false
    if (!answer.ok) {
      message = { tone: 'error', text: `Redémarrage impossible : ${answer.error}` }
      return
    }
    message = { tone: 'ok', text: 'Le pont redémarre…' }
    // On another port, the dashboard follows it.
    if (answer.value.port !== Number(location.port || 80)) {
      const next = new URL(location.href)
      next.port = String(answer.value.port)
      setTimeout(() => location.assign(next.href), 2500)
    }
  }

  async function usePassphrase(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    const sent = await sendPassphrase(passphrase, remember)
    busy = false
    passphrase = ''
    message = sent.ok ? { tone: 'ok', text: 'Passphrase envoyée : le pont redémarre pour l’utiliser…' } : { tone: 'error', text: sent.error }
  }
</script>

<section class="settings" data-testid="settings">
  <h1>Réglages</h1>
  {#if message}<p class="message {message.tone}" role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>{/if}

  {#if settings}
    <form onsubmit={save}>
      <fieldset>
        <legend>Pont local</legend>
        <label>
          Port du tableau de bord
          <input type="text" inputmode="numeric" aria-label="Port du tableau de bord" bind:value={port} aria-invalid={!portOk} disabled={busy} />
        </label>
        {#if !portOk}<p class="hint error">Un port entre 1024 et 65535.</p>{/if}
        <label class="check">
          <input type="checkbox" bind:checked={lan} disabled={busy} />
          Ouvrir au réseau local
        </label>
        {#if lan}
          <p class="hint warn">
            Tout appareil de ce réseau pourra lire la télémétrie et déclencher les boutons d’action. Seulement sur un réseau de
            confiance ; Windows demandera d’autoriser le pare-feu.
          </p>
        {/if}
      </fieldset>

      <fieldset>
        <legend>Écran de chaque vue</legend>
        {#each VIEWS as view (view.id)}
          <label>
            {view.label}
            <select bind:value={screens[view.id]} disabled={busy} aria-label={`Écran de la vue ${view.label}`}>
              <option value={undefined}>Automatique</option>
              {#each library.screens as screen (screen.id)}
                <option value={screen.id}>{screen.name}</option>
              {/each}
            </select>
          </label>
        {/each}
      </fieldset>

      <div class="buttons">
        <button type="submit" disabled={busy || !portOk}>Enregistrer</button>
        {#if settings.restartNeeded}
          <button type="button" class="restart" onclick={restart} disabled={busy}>Redémarrer le pont</button>
        {/if}
      </div>
    </form>

    <form onsubmit={usePassphrase}>
      <fieldset>
        <legend>Passphrase de télémétrie</legend>
        <p class="hint">
          {#if demo}
            Mode démo : pas de passphrase.
          {:else}
            Le pont la lit dans votre profil de jeu. Saisissez-la ici seulement s’il ne la trouve pas ou si le jeu la refuse.
            {settings.passphraseSaved ? 'Une passphrase saisie ici est gardée sur ce PC.' : ''}
          {/if}
        </p>
        <label>
          Passphrase
          <input type="password" autocomplete="off" spellcheck="false" maxlength="256" bind:value={passphrase} disabled={busy || demo} />
        </label>
        <label class="check">
          <input type="checkbox" bind:checked={remember} disabled={busy || demo} />
          La garder sur ce PC (chiffrée pour votre compte Windows)
        </label>
        <div class="buttons">
          <button type="submit" disabled={busy || demo || passphrase.trim() === ''}>Utiliser</button>
        </div>
      </fieldset>
    </form>
  {/if}
</section>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 640px;
    padding: 16px 24px;
  }

  h1 {
    margin: 0;
    font-size: 20px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--sd-accent);
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  fieldset {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 12px 16px;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
  }

  legend {
    padding: 0 6px;
    font-size: 13px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--sd-label);
  }

  label {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  label.check {
    justify-content: flex-start;
  }

  input[type='text'],
  input[type='password'],
  select {
    width: 260px;
    padding: 5px 8px;
    border: 1px solid var(--sd-line);
    border-radius: 4px;
    background: var(--sd-bg);
    color: var(--sd-fg);
    font: inherit;
  }

  input[aria-invalid='true'] {
    border-color: var(--sd-danger);
  }

  .hint {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--sd-dim);
  }

  .warn {
    color: var(--sd-warn);
  }

  .error {
    color: var(--sd-danger);
  }

  .message {
    margin: 0;
  }

  .message.ok {
    color: var(--sd-ok);
  }

  .buttons {
    display: flex;
    gap: 8px;
  }

  button {
    padding: 6px 16px;
    border: 1px solid var(--sd-accent);
    border-radius: 4px;
    background: transparent;
    color: var(--sd-accent);
    font: inherit;
    cursor: pointer;
  }

  button.restart {
    border-color: var(--sd-warn);
    color: var(--sd-warn);
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
