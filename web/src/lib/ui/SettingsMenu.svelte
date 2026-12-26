<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link'
  import SettingsIcon from '@lucide/svelte/icons/settings'
  import { LANGUAGES, langOf, locale, setLanguage, t } from '../i18n/index.svelte'
  import { loadSettings, restartBridge, saveLanguage, saveSettings, type Settings } from '../settings'
  import TabletAddress from './TabletAddress.svelte'
  import { toast } from './toast.svelte'

  /**
   * Quick settings, from the top bar: the local network (applied by restarting the bridge) and a
   * link to the full settings page. Only this PC may change them: a tablet sees them greyed out,
   * except the language, which a tablet may change too.
   */
  let open = $state(false)
  let root: HTMLElement | undefined = $state()
  let settings = $state<Settings | null>(null)
  let error = $state<string | null>(null)
  /** The local network setting asked, waiting for the player to confirm. */
  let asked = $state<boolean | null>(null)
  let busy = $state(false)

  async function toggle(): Promise<void> {
    open = !open
    if (!open) return
    asked = null
    error = null
    const answer = await loadSettings()
    if (answer.ok) take(answer.value)
    else error = answer.error
  }

  function take(next: Settings): void {
    settings = next
    setLanguage(next.language)
  }

  /** The language is saved and applied at once. */
  async function chooseLanguage(code: string): Promise<void> {
    const language = langOf(code)
    setLanguage(language)
    error = null
    const saved = await saveLanguage(language)
    if (saved.ok) take(saved.value)
    else error = t('settings.languageFailed', { error: saved.error })
  }

  function close(): void {
    open = false
  }

  async function apply(lan: boolean): Promise<void> {
    if (!settings) return
    busy = true
    error = null
    const saved = await saveSettings({ port: settings.port, lan, screens: settings.screens, language: settings.language })
    if (!saved.ok) {
      busy = false
      error = saved.error
      return
    }
    take(saved.value)
    const restarted = await restartBridge()
    busy = false
    asked = null
    if (!restarted.ok) {
      error = t('settings.restartFailed', { error: restarted.error })
      return
    }
    toast(lan ? t('settings.lanOpened') : t('settings.lanShut'))
  }

  function onkey(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') close()
  }

  function onpointer(event: PointerEvent): void {
    if (open && root && event.target instanceof Node && !root.contains(event.target)) close()
  }
</script>

<svelte:window onkeydown={onkey} onpointerdown={onpointer} />

<div class="quick" bind:this={root}>
  <button type="button" class="toggle" aria-label={t('settings.title')} aria-expanded={open} title={t('settings.title')} onclick={toggle}>
    <SettingsIcon size={22} />
  </button>
  {#if open}
    <div class="panel" role="dialog" aria-label={t('settings.title')}>
      <h2>{t('settings.title')}</h2>
      {#if settings}
        <section aria-label={t('settings.lan')}>
          <label class="switch">
            <input
              type="checkbox"
              role="switch"
              checked={asked ?? settings.lan}
              disabled={!settings.canChange || busy}
              onchange={(event) => (asked = event.currentTarget.checked)}
            />
            {t('settings.lan')}
          </label>
          {#if !settings.canChange}
            <p class="hint">{t('settings.pcOnly')}</p>
          {:else if asked !== null && asked !== settings.lan}
            {#if asked}
              <p class="hint warn">{t('settings.lanWarning')}</p>
            {/if}
            <div class="buttons">
              <button type="button" class="confirm" disabled={busy} onclick={() => apply(asked === true)}>
                {asked ? t('settings.openRestart') : t('settings.closeRestart')}
              </button>
              <button type="button" disabled={busy} onclick={() => (asked = null)}>{t('settings.cancel')}</button>
            </div>
          {:else if !settings.lan}
            <p class="hint">{t('settings.lanClosed')}</p>
          {/if}
          {#if settings.lan && asked === null}<TabletAddress addresses={settings.addresses ?? []} />{/if}
        </section>
        <section aria-label={t('language.label')}>
          <label class="language">
            {t('language.label')}
            <select aria-label={t('language.label')} value={locale.chosen ?? ''} onchange={(event) => chooseLanguage(event.currentTarget.value)}>
              <option value="">{t('language.auto')}</option>
              {#each LANGUAGES as language (language.code)}
                <option value={language.code} lang={language.code}>{language.name}</option>
              {/each}
            </select>
          </label>
        </section>
      {/if}
      {#if settings && settings.links.length > 0}
        <section aria-label={t('settings.links')}>
          <h3>{t('settings.links')}</h3>
          <ul class="links">
            {#each settings.links as link, index (index)}
              <li>
                <a href={link.url} target="_blank" rel="noopener noreferrer" title={link.url}>
                  <ExternalLink size={14} aria-hidden="true" />
                  {link.name}
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if error}<p class="hint error" role="alert">{error}</p>{/if}
      <a href="#/settings" onclick={close}>{t('settings.all')}</a>
    </div>
  {/if}
</div>

<style>
  .quick {
    position: relative;
  }

  .toggle {
    display: grid;
    place-items: center;
    width: 42px;
    height: 38px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    cursor: pointer;
  }

  .toggle[aria-expanded='true'] {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
  }

  .panel {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 360px;
    padding: 12px 14px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: linear-gradient(var(--sd-panel-top), var(--sd-panel-bottom));
    box-shadow: 0 8px 24px rgb(0 0 0 / 50%);
  }

  h2 {
    margin: 0;
    font-size: 13px;
    letter-spacing: 0.14em;
    color: var(--sd-label);
    text-transform: uppercase;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .switch {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
  }

  .hint {
    margin: 0;
    font-size: 12px;
    color: var(--sd-dim);
  }

  .warn {
    color: var(--sd-warn);
  }

  .error {
    color: var(--sd-danger);
  }

  .buttons {
    display: flex;
    gap: 8px;
  }

  .buttons button {
    padding: 6px 10px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    cursor: pointer;
  }

  .buttons .confirm {
    border-color: var(--sd-accent);
    color: var(--sd-accent);
  }

  a {
    font-size: 13px;
    color: var(--sd-accent);
  }

  .language {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    font-size: 14px;
    font-weight: 600;
  }

  .language select {
    padding: 4px 6px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-bg);
    color: var(--sd-fg);
    font: inherit;
    font-weight: 400;
  }

  h3 {
    margin: 0;
    font-size: 12px;
    letter-spacing: 0.12em;
    color: var(--sd-label);
    text-transform: uppercase;
  }

  .links {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .links a {
    display: flex;
    gap: 6px;
    align-items: center;
    overflow: hidden;
    color: var(--sd-fg);
    text-decoration: none;
    white-space: nowrap;
  }

  .links a:hover {
    color: var(--sd-accent);
  }
</style>
