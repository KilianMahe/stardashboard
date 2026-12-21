<script lang="ts">
  import { onMount } from 'svelte'
  import type { BridgeClient } from '../lib/bridge.svelte'
  import { sendPassphrase } from '../lib/passphrase'
  import type { ScreenLibrary } from '../lib/screens/library.svelte'
  import { LANGUAGES, langOf, locale, setLanguage, t } from '../lib/i18n/index.svelte'
  import { loadSettings, restartBridge, saveLanguage, saveSettings, validLink, validPort, type Link, type Settings } from '../lib/settings'
  import LinksEditor from '../lib/ui/LinksEditor.svelte'
  import TabletAddress from '../lib/ui/TabletAddress.svelte'
  import { VIEWS, type ViewId } from '../lib/views.svelte'

  /**
   * The player's settings: port and local network (applied by restarting the bridge), the screen of
   * each view, the language (saved at once, also from a tablet), and the game's telemetry passphrase
   * when the bridge cannot read it.
   */
  let { bridge, library, onsaved }: { bridge: BridgeClient; library: ScreenLibrary; onsaved: (settings: Settings) => void } = $props()

  let settings = $state<Settings | null>(null)
  let port = $state('')
  let lan = $state(false)
  let screens = $state<Partial<Record<ViewId, string>>>({})
  let links = $state<Link[]>([])
  let message = $state<{ tone: 'ok' | 'error'; text: string } | null>(null)
  let busy = $state(false)

  let passphrase = $state('')
  let remember = $state(true)

  const portOk = $derived(validPort(port))
  const linksOk = $derived(links.every(validLink))
  const demo = $derived(bridge.status?.demo ?? false)

  function take(next: Settings) {
    settings = next
    port = String(next.port)
    lan = next.lan
    screens = { ...next.screens }
    links = next.links.map((link) => ({ ...link }))
    onsaved(next)
  }

  onMount(async () => {
    const loaded = await loadSettings()
    if (loaded.ok) take(loaded.value)
    else message = { tone: 'error', text: t('pages.settings.unavailable', { error: loaded.error }) }
  })

  async function save(event: SubmitEvent) {
    event.preventDefault()
    if (!portOk || !linksOk) return
    busy = true
    const chosen = Object.fromEntries(Object.entries(screens).filter(([, id]) => id)) as Partial<Record<ViewId, string>>
    const saved = await saveSettings({ port: Number(port), lan, screens: chosen, links, language: settings?.language ?? null })
    busy = false
    if (saved.ok) {
      take(saved.value)
      message = { tone: 'ok', text: saved.value.restartNeeded ? t('pages.settings.savedRestart') : t('pages.settings.saved') }
    } else {
      message = { tone: 'error', text: t('pages.settings.refused', { error: saved.error }) }
    }
  }

  /** Shows or hides the in-game overlay at once (also kept for the next start). */
  async function setOverlay(shown: boolean) {
    if (!settings) return
    busy = true
    const saved = await saveSettings({ ...settings, overlay: shown, overlayKeys: undefined })
    busy = false
    if (saved.ok) settings = saved.value
    else message = { tone: 'error', text: t('pages.settings.refused', { error: saved.error }) }
  }

  async function restart() {
    busy = true
    const answer = await restartBridge()
    busy = false
    if (!answer.ok) {
      message = { tone: 'error', text: t('settings.restartFailed', { error: answer.error }) }
      return
    }
    message = { tone: 'ok', text: t('pages.settings.restarting') }
    // On another port, the dashboard follows it.
    if (answer.value.port !== Number(location.port || 80)) {
      const next = new URL(location.href)
      next.port = String(answer.value.port)
      setTimeout(() => location.assign(next.href), 2500)
    }
  }

  /** The language is saved and applied at once, apart from the Save button; only it changes. */
  async function chooseLanguage(code: string) {
    const language = langOf(code)
    setLanguage(language)
    const saved = await saveLanguage(language)
    if (!saved.ok) {
      message = { tone: 'error', text: t('settings.languageFailed', { error: saved.error }) }
      return
    }
    // Keep what the player is editing: only the language is taken from the answer.
    if (settings) settings = { ...settings, language: saved.value.language }
    onsaved(saved.value)
  }

  async function usePassphrase(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    const sent = await sendPassphrase(passphrase, remember)
    busy = false
    passphrase = ''
    message = sent.ok ? { tone: 'ok', text: t('settings.passphrase.sent') } : { tone: 'error', text: sent.error }
  }
</script>

<section class="settings" data-testid="settings">
  <h1>{t('pages.settings.title')}</h1>
  {#if message}<p class="message {message.tone}" role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>{/if}

  {#if settings}
    {#if !settings.canChange}<p class="message" role="status">{t('pages.settings.pcOnly')}</p>{/if}
    <fieldset>
      <legend>{t('language.label')}</legend>
      <label>
        {t('language.label')}
        <select aria-label={t('language.label')} value={locale.chosen ?? ''} onchange={(event) => chooseLanguage(event.currentTarget.value)}>
          <option value="">{t('language.auto')}</option>
          {#each LANGUAGES as language (language.code)}
            <option value={language.code} lang={language.code}>{language.name}</option>
          {/each}
        </select>
      </label>
      <p class="hint">{t('settings.languageHint')}</p>
    </fieldset>

    <fieldset disabled={!settings.canChange} data-testid="settings-overlay">
      <legend>{t('overlayEditor.tab.overlay')}</legend>
      <label class="check">
        <input type="checkbox" checked={settings.overlay ?? false} disabled={busy} onchange={(event) => setOverlay(event.currentTarget.checked)} />
        {t('overlayEditor.shown')}
      </label>
      <p class="hint">{t('overlayEditor.shown.hint')}</p>
      {#if settings.overlayError}<p class="hint error">{settings.overlayError}</p>{/if}
      <a class="link" href="#/editor/overlay">{t('settings.overlay.edit')}</a>
    </fieldset>

    <form onsubmit={save}>
      <fieldset disabled={!settings.canChange}>
        <legend>{t('pages.settings.bridge')}</legend>
        <label>
          {t('pages.settings.port')}
          <input type="text" inputmode="numeric" aria-label={t('pages.settings.port')} bind:value={port} aria-invalid={!portOk} disabled={busy} />
        </label>
        {#if !portOk}<p class="hint error">{t('pages.settings.portHint')}</p>{/if}
        <label class="check">
          <input type="checkbox" bind:checked={lan} disabled={busy} />
          {t('pages.settings.openLan')}
        </label>
        {#if settings.lan && lan}<TabletAddress addresses={settings.addresses ?? []} />{/if}
        {#if lan}
          <p class="hint warn">{t('settings.lanWarning')}</p>
        {/if}
      </fieldset>

      <fieldset disabled={!settings.canChange}>
        <legend>{t('pages.settings.screens')}</legend>
        {#each VIEWS as view (view.id)}
          <label>
            {view.label}
            <select bind:value={screens[view.id]} disabled={busy} aria-label={t('pages.settings.screenOf', { view: view.label })}>
              <option value={undefined}>{t('pages.settings.auto')}</option>
              {#each library.screens as screen (screen.id)}
                <option value={screen.id}>{screen.name}</option>
              {/each}
            </select>
          </label>
        {/each}
      </fieldset>

      <fieldset disabled={!settings.canChange}>
        <legend>{t('settings.links')}</legend>
        <p class="hint">{t('pages.settings.linksHint')}</p>
        <LinksEditor bind:links disabled={busy || !settings.canChange} />
        {#if !linksOk}<p class="hint error">{t('pages.settings.linksInvalid')}</p>{/if}
      </fieldset>

      <div class="buttons">
        <button type="submit" disabled={busy || !portOk || !linksOk || !settings.canChange}>{t('pages.settings.save')}</button>
        {#if settings.restartNeeded}
          <button type="button" class="restart" onclick={restart} disabled={busy || !settings.canChange}>{t('pages.settings.restart')}</button>
        {/if}
      </div>
    </form>

    <form onsubmit={usePassphrase}>
      <fieldset>
        <legend>{t('settings.passphrase.legend')}</legend>
        <p class="hint">
          {#if demo}
            {t('settings.passphrase.demo')}
          {:else}
            {t('settings.passphrase.help')}
            {settings.passphraseSaved ? t('settings.passphrase.saved') : ''}
          {/if}
        </p>
        <label>
          {t('settings.passphrase.label')}
          <input type="password" autocomplete="off" spellcheck="false" maxlength="256" bind:value={passphrase} disabled={busy || demo} />
        </label>
        <label class="check">
          <input type="checkbox" bind:checked={remember} disabled={busy || demo} />
          {t('settings.passphrase.remember')}
        </label>
        <div class="buttons">
          <button type="submit" disabled={busy || demo || passphrase.trim() === ''}>{t('settings.passphrase.use')}</button>
        </div>
      </fieldset>
    </form>
  {/if}
</section>

<style>
  .link {
    color: var(--sd-accent);
    font-size: 0.9rem;
  }

  .settings {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 760px;
    max-height: 100%;
    overflow-y: auto;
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
