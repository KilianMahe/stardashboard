<script lang="ts">
  import { onMount } from 'svelte'
  import type { BridgeClient } from '../lib/bridge.svelte'
  import { clientConfig, loadAssistant, renewToken, setAssistant, undoChange, type AssistantState, type Change } from '../lib/assistant'
  import { exportFileName, exportText, fetchExport } from '../lib/export'
  import { ALL_PARTS, applyImport, loadImportBackup, previewImport, readImportFile, undoImport, type ImportChoices, type ImportPreview } from '../lib/import'
  import { sendPassphrase } from '../lib/passphrase'
  import { importPlayTime, loadPlayTime, parseHours, playDuration, resetPlayTime, saveStartHours, type PlayPreview, type PlayTime } from '../lib/playtime'
  import type { ScreenLibrary } from '../lib/screens/library.svelte'
  import { LANGUAGES, intlTag, langOf, locale, setLanguage, t, type Key } from '../lib/i18n/index.svelte'
  import { toast } from '../lib/ui/toast.svelte'
  import { announceSettings, loadSettings, restartBridge, saveLanguage, saveSettings, validLink, validPort, type Link, type Settings } from '../lib/settings'
  import type { SessionDisplay } from '../lib/session'
  import SessionDisplayEditor from '../lib/ui/SessionDisplayEditor.svelte'
  import LinksEditor from '../lib/ui/LinksEditor.svelte'
  import TabletAddress from '../lib/ui/TabletAddress.svelte'
  import StylePicker from '../lib/ui/StylePicker.svelte'
  import MakerStyles from '../lib/ui/MakerStyles.svelte'
  import { ship } from '../lib/styles/appearance.svelte'
  import { knownStyle } from '../lib/styles'
  import type { Appearance } from '../lib/styles/appearance.svelte'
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
  /** Downloads all the player's data as one file. */
  async function exportAll(): Promise<void> {
    busy = true
    const answer = await fetchExport()
    busy = false
    if (!answer.ok) {
      say({ tone: 'error', text: t('data.failed', { error: answer.error }) })
      return
    }
    const name = exportFileName(new Date())
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([exportText(answer.value)], { type: 'application/json' }))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    say({ tone: 'ok', text: t('data.exported', { file: name, screens: answer.value.screens.length, sessions: answer.value.playTime?.sessions.length ?? 0 }) })
  }

  /** A short message over the page (ticket 511): what was done, or why it was not. */
  function say(message: { tone: 'ok' | 'error'; text: string }): void {
    toast(message.text, { tone: message.tone })
  }
  let busy = $state(false)

  // Import (ticket 492): the file is read and checked, the bridge shows what would change, and
  // nothing is written before the player confirms.
  let importFile = $state<Record<string, unknown> | null>(null)
  let importName = $state('')
  let importPreview = $state<ImportPreview | null>(null)
  let choices = $state<ImportChoices>({ ...ALL_PARTS })
  let backupAt = $state<number | null>(null)
  let undoing = $state(false)
  let picker: HTMLInputElement | undefined = $state()
  const when = $derived(new Intl.DateTimeFormat(intlTag(), { dateStyle: 'medium', timeStyle: 'short' }))

  async function pickFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement
    const chosen = input.files?.[0]
    input.value = ''
    if (!chosen) return
    importPreview = null
    importFile = null
    const read = readImportFile(await chosen.text(), chosen.size)
    if (!read.ok) {
      say({ tone: 'error', text: t('import.refused', { error: read.errors.join(' ; ') }) })
      return
    }
    importFile = read.file
    importName = chosen.name
    choices = { ...ALL_PARTS }
    await refreshPreview()
  }

  async function refreshPreview() {
    if (!importFile) return
    busy = true
    const answer = await previewImport(importFile, choices)
    busy = false
    if (answer.ok) importPreview = answer.value
    else {
      importFile = null
      importPreview = null
      say({ tone: 'error', text: t('import.refused', { error: answer.error }) })
    }
  }

  function cancelImport() {
    importFile = null
    importPreview = null
  }

  /** After an import or its undo: everything shown here is read again. */
  async function reloadAll() {
    const loaded = await loadSettings()
    if (loaded.ok) take(loaded.value)
    const played = await loadPlayTime()
    if (played.ok) takePlay(played.value)
    await library.load()
    backupAt = await loadImportBackup()
  }

  async function confirmImport() {
    if (!importFile) return
    busy = true
    const done = await applyImport(importFile, choices)
    busy = false
    importFile = null
    importPreview = null
    if (!done.ok) {
      say({ tone: 'error', text: t('import.failed', { error: done.error }) })
      return
    }
    await reloadAll()
    say({ tone: 'ok', text: t('import.done', { screens: done.value.screens, sessions: done.value.playTime?.newSessions ?? 0 }) })
  }

  async function undo() {
    busy = true
    const done = await undoImport()
    busy = false
    undoing = false
    if (!done.ok) {
      say({ tone: 'error', text: t('import.failed', { error: done.error }) })
      return
    }
    await reloadAll()
    say({ tone: 'ok', text: t('import.undone') })
  }

  const hoursDiffer = $derived(
    importPreview?.playTime != null && importPreview.playTime.startHoursHere > 0 && Math.abs(importPreview.playTime.startHoursFile - importPreview.playTime.startHoursHere) > 1e-6,
  )
  const hours = (h: number) => playDuration(Math.round(h * 3600))
  const SETTING_NAMES: Record<string, Key> = { language: 'import.setting.language', links: 'import.setting.links', screens: 'import.setting.screens', overlay: 'import.setting.overlay', overlayKeys: 'import.setting.overlayKeys', session: 'import.setting.session', appearance: 'import.setting.appearance' }
  const settingName = (c: string) => (c in SETTING_NAMES ? t(SETTING_NAMES[c]) : c)

  let passphrase = $state('')
  let remember = $state(true)

  let play = $state<PlayTime | null>(null)
  let startHours = $state('')
  let confirming = $state<'total' | 'history' | null>(null)
  const hoursOk = $derived(parseHours(startHours) !== null)

  function takePlay(next: PlayTime) {
    play = next
    startHours = String(Math.round(next.startHours * 100) / 100)
  }

  async function saveHours(event: SubmitEvent) {
    event.preventDefault()
    const hours = parseHours(startHours)
    if (hours === null) return
    busy = true
    const saved = await saveStartHours(hours)
    busy = false
    if (saved.ok) {
      takePlay(saved.value)
      say({ tone: 'ok', text: t('playtime.saved') })
    } else say({ tone: 'error', text: t('pages.settings.refused', { error: saved.error }) })
  }

  let preview = $state<PlayPreview | null>(null)
  const day = $derived(new Intl.DateTimeFormat(intlTag(), { dateStyle: 'medium' }))
  const period = (first: number | null, last: number | null) => (first !== null && last !== null ? t('playtime.logs.period', { from: day.format(new Date(first)), to: day.format(new Date(last)) }) : '')

  /** Reads the game's logs: a preview first, the import only once confirmed. */
  async function readLogs(apply: boolean) {
    busy = true
    const answer = await importPlayTime(apply)
    busy = false
    if (!answer.ok) {
      preview = null
      say({ tone: 'error', text: t('playtime.logs.failed', { error: answer.error }) })
      return
    }
    if (!apply) {
      preview = answer.value
      return
    }
    preview = null
    const played = await loadPlayTime()
    if (played.ok) takePlay(played.value)
    say({ tone: 'ok', text: t('playtime.logs.done') })
  }

  /** Erases what `confirming` names, once the player confirmed. */
  async function reset() {
    const what = confirming
    if (!what) return
    busy = true
    const done = await resetPlayTime({ total: what === 'total', history: what === 'history' })
    busy = false
    confirming = null
    if (done.ok) {
      takePlay(done.value)
      say({ tone: 'ok', text: what === 'total' ? t('playtime.reset.totalDone') : t('playtime.reset.historyDone') })
    } else say({ tone: 'error', text: t('pages.settings.refused', { error: done.error }) })
  }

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
    else say({ tone: 'error', text: t('pages.settings.unavailable', { error: loaded.error }) })
    const played = await loadPlayTime()
    if (played.ok) takePlay(played.value)
    backupAt = await loadImportBackup()
    const helper = await loadAssistant()
    if (helper.ok) assistant = helper.value
  })

  // The configuration assistant (ticket 494).
  let assistant = $state<AssistantState | null>(null)
  /** The last undo was refused: the player changed the same thing since. */
  let undoConflict = $state(false)

  async function assistantAnswer(answer: { ok: true; value: AssistantState } | { ok: false; error: string }, done?: string) {
    if (answer.ok) {
      assistant = answer.value
      if (done) say({ tone: 'ok', text: done })
    } else say({ tone: 'error', text: t('assistant.failed', { error: answer.error }) })
  }

  async function toggleAssistant(enabled: boolean) {
    busy = true
    await assistantAnswer(await setAssistant(enabled), t(enabled ? 'assistant.on' : 'assistant.off'))
    busy = false
  }

  async function renewAssistant() {
    busy = true
    await assistantAnswer(await renewToken(), t('assistant.renewed'))
    busy = false
  }

  async function undoAssistant(force: boolean) {
    busy = true
    const answer = await undoChange(force)
    busy = false
    if ('conflict' in answer) {
      undoConflict = true
      return
    }
    undoConflict = false
    await assistantAnswer(answer, t('assistant.undone'))
    if (answer.ok) await reloadAll()
  }

  function targetName(change: Change): string {
    if (change.target.kind === 'overlay') return t('assistant.target.overlay')
    if (change.target.kind === 'view') return t('assistant.target.view', { view: VIEWS.find((v) => v.id === (change.target as { view: string }).view)?.label ?? change.target.view })
    return t('assistant.target.screen', { id: change.target.id })
  }

  async function save(event: SubmitEvent) {
    event.preventDefault()
    if (!portOk || !linksOk) return
    busy = true
    const chosen = Object.fromEntries(Object.entries(screens).filter(([, id]) => id)) as Partial<Record<ViewId, string>>
    const saved = await saveSettings({ port: Number(port), lan, screens: chosen, links, language: settings?.language ?? null })
    busy = false
    if (saved.ok) {
      take(saved.value)
      say({ tone: 'ok', text: saved.value.restartNeeded ? t('pages.settings.savedRestart') : t('pages.settings.saved') })
    } else {
      say({ tone: 'error', text: t('pages.settings.refused', { error: saved.error }) })
    }
  }

  /** Shows or hides the in-game overlay at once (also kept for the next start). */
  async function setOverlay(shown: boolean) {
    if (!settings) return
    busy = true
    const saved = await saveSettings({ ...settings, overlay: shown, overlayKeys: undefined })
    busy = false
    if (saved.ok) settings = saved.value
    else say({ tone: 'error', text: t('pages.settings.refused', { error: saved.error }) })
  }

  /** What the strip and the Session panel show: saved at each change, and given to the bar at once. */
  async function setSessionDisplay(session: SessionDisplay) {
    if (!settings) return
    busy = true
    const saved = await saveSettings({ ...settings, overlay: undefined, overlayKeys: undefined, session })
    busy = false
    if (saved.ok) {
      settings = saved.value
      announceSettings(saved.value)
    } else say({ tone: 'error', text: t('pages.settings.refused', { error: saved.error }) })
  }

  /** The style of the whole app: saved at each change, and taken by every page at once. */
  async function setAppearance(appearance: Appearance) {
    if (!settings) return
    busy = true
    const saved = await saveSettings({ ...settings, overlay: undefined, overlayKeys: undefined, session: undefined, appearance })
    busy = false
    if (saved.ok) {
      settings = saved.value
      announceSettings(saved.value)
    } else say({ tone: 'error', text: t('pages.settings.refused', { error: saved.error }) })
  }

  async function restart() {
    busy = true
    const answer = await restartBridge()
    busy = false
    if (!answer.ok) {
      say({ tone: 'error', text: t('settings.restartFailed', { error: answer.error }) })
      return
    }
    say({ tone: 'ok', text: t('pages.settings.restarting') })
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
      say({ tone: 'error', text: t('settings.languageFailed', { error: saved.error }) })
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
    say(sent.ok ? { tone: 'ok', text: t('settings.passphrase.sent') } : { tone: 'error', text: sent.error })
  }
</script>

<section class="settings" data-testid="settings">
  <h1>{t('pages.settings.title')}</h1>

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

    <fieldset disabled={!settings.canChange || busy} data-testid="settings-style">
      <legend>{t('pages.settings.style')}</legend>
      <p class="hint">{t('pages.settings.style.hint')}</p>
      <StylePicker
        value={knownStyle(settings.appearance?.style)}
        disabled={!settings.canChange || busy}
        onchange={(id) => setAppearance({ ...settings?.appearance, style: id })}
      />
      <h3 class="sub">{t('styles.makers.legend')}</h3>
      <MakerStyles
        value={settings.appearance ?? {}}
        current={ship.maker}
        disabled={!settings.canChange || busy}
        onchange={(value) => setAppearance(value)}
      />
      <p class="hint" data-testid="style-order">{t('pages.settings.style.order')}</p>
    </fieldset>

    <fieldset disabled={!settings.canChange || busy} data-testid="settings-session">
      <legend>{t('pages.settings.session')}</legend>
      <p class="hint">{t('pages.settings.session.hint')}</p>
      <SessionDisplayEditor value={settings.session ?? {}} onchange={setSessionDisplay} />
    </fieldset>

    {#if play}
      <form onsubmit={saveHours}>
        <fieldset disabled={!settings.canChange} data-testid="settings-playtime">
          <legend>{t('playtime.legend')}</legend>
          <p class="hint">{t('playtime.help')}</p>
          <p class="totals">
            <span>{t('fields.playSession')} <b class="sd-num">{playDuration(play.sessionSeconds)}</b></span>
            <span>{t('fields.playTotal')} <b class="sd-num">{playDuration(play.totalSeconds)}</b></span>
          </p>
          {#if !play.saved}<p class="hint">{t('playtime.notSaved')}</p>{/if}
          {#if play.setAside}<p class="hint warn" role="alert" data-testid="playtime-set-aside">{t('playtime.setAside', { file: play.setAside })}</p>{/if}
          {#if (play.importedSeconds ?? 0) > 0}
            <p class="hint" data-testid="playtime-imported">
              {t('playtime.logs.source', { time: playDuration(play.importedSeconds ?? 0), n: play.importedSessions ?? 0 })}
              {period(play.importedFirstMs ?? null, play.importedLastMs ?? null)}
              {t('playtime.logs.estimate')}
            </p>
          {/if}
          {#if play.logs}<p class="hint">{t('playtime.logs.sync')}</p>{/if}
          {#if play.syncFromMs}<p class="hint">{t('playtime.logs.since', { date: day.format(new Date(play.syncFromMs)) })}</p>{/if}
          <label>
            {t('playtime.startHours')}
            <input type="text" inputmode="decimal" aria-label={t('playtime.startHours')} bind:value={startHours} aria-invalid={!hoursOk} disabled={busy} />
          </label>
          {#if !hoursOk}<p class="hint error">{t('playtime.startHoursHint')}</p>{/if}
          <div class="buttons">
            <button type="submit" disabled={busy || !hoursOk || !settings.canChange}>{t('playtime.saveHours')}</button>
            <button type="button" class="danger" disabled={busy || !settings.canChange} onclick={() => (confirming = 'total')}>{t('playtime.reset.total')}</button>
            <button type="button" class="danger" disabled={busy || !settings.canChange} onclick={() => (confirming = 'history')}>{t('playtime.reset.history')}</button>
            {#if play.logs}<button type="button" disabled={busy || !settings.canChange} onclick={() => readLogs(false)}>{t('playtime.logs.recompute')}</button>{/if}
          </div>
          {#if preview}
            <div class="confirm" role="alertdialog" aria-label={t('playtime.logs.confirm')}>
              <p>
                {t('playtime.logs.preview', { n: preview.sessions, files: preview.files })}
                {period(preview.firstMs, preview.lastMs)}
              </p>
              <p>{t('playtime.logs.after', { before: playDuration(preview.totalSeconds), after: playDuration(preview.totalAfterSeconds) })}</p>
              <p>{t('playtime.logs.replaces')}</p>
              {#if preview.undoesReset}<p class="warn">{t('playtime.logs.undoesReset')}</p>{/if}
              {#if preview.unreadable.length > 0}<p class="warn">{t('playtime.logs.unreadable', { n: preview.unreadable.length })}</p>{/if}
              <div class="buttons">
                <button type="button" disabled={busy} onclick={() => readLogs(true)}>{t('playtime.logs.confirm')}</button>
                <button type="button" disabled={busy} onclick={() => (preview = null)}>{t('playtime.reset.cancel')}</button>
              </div>
            </div>
          {/if}
          {#if confirming}
            <div class="confirm" role="alertdialog" aria-label={t('playtime.reset.confirm')}>
              <p>{confirming === 'total' ? t('playtime.reset.totalWhat') : t('playtime.reset.historyWhat')}</p>
              <div class="buttons">
                <button type="button" class="danger" disabled={busy} onclick={reset}>{t('playtime.reset.confirm')}</button>
                <button type="button" disabled={busy} onclick={() => (confirming = null)}>{t('playtime.reset.cancel')}</button>
              </div>
            </div>
          {/if}
        </fieldset>
      </form>
    {/if}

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

    <fieldset disabled={!settings.canChange} data-testid="settings-data">
      <legend>{t('data.legend')}</legend>
      <p class="hint">{t('data.contents')}</p>
      <p class="hint">{t('data.excluded')}</p>
      <div class="buttons">
        <button type="button" disabled={busy || !settings.canChange} onclick={exportAll}>{t('data.export')}</button>
        <button type="button" disabled={busy || !settings.canChange} onclick={() => picker?.click()} data-testid="import-pick">{t('import.button')}</button>
        <input bind:this={picker} type="file" accept=".json,application/json" hidden onchange={pickFile} data-testid="import-file" />
        {#if backupAt !== null}
          <button type="button" disabled={busy || !settings.canChange} onclick={() => (undoing = true)}>{t('import.undo')}</button>
        {/if}
      </div>
      <p class="hint">{t('import.hint')}</p>
      {#if undoing && backupAt !== null}
        <div class="confirm" role="alertdialog" aria-label={t('import.undo')}>
          <p>{t('import.undoWhat', { date: when.format(new Date(backupAt)) })}</p>
          <div class="buttons">
            <button type="button" class="danger" disabled={busy} onclick={undo}>{t('import.undo')}</button>
            <button type="button" disabled={busy} onclick={() => (undoing = false)}>{t('playtime.reset.cancel')}</button>
          </div>
        </div>
      {/if}
      {#if importPreview}
        {@render importDialog(importPreview)}
      {/if}
    </fieldset>

    <fieldset disabled={!settings.canChange} data-testid="settings-assistant">
      <legend>{t('assistant.legend')}</legend>
      <p class="hint">{t('assistant.what')}</p>
      <p class="hint warn">{t('assistant.provider')}</p>
      <p class="hint">{t('assistant.dpapi')}</p>
      {#if assistant}
        <label class="check">
          <input type="checkbox" checked={assistant.enabled} disabled={busy} onchange={(event) => toggleAssistant(event.currentTarget.checked)} data-testid="assistant-enabled" />
          {t('assistant.enable')}
        </label>
        {#if assistant.enabled}
          <p class="hint">{t('assistant.config')}</p>
          <pre class="config" data-testid="assistant-config">{clientConfig(assistant.command)}</pre>
          <div class="buttons">
            <button type="button" disabled={busy} onclick={renewAssistant}>{t('assistant.renew')}</button>
          </div>
        {/if}
        {#if assistant.journal.length > 0}
          <h3>{t('assistant.journal')}</h3>
          <ul class="journal" data-testid="assistant-journal">
            {#each assistant.journal as change (change.atMs)}
              <li class={{ undone: change.undone }}>
                <span>{when.format(new Date(change.atMs))} · {targetName(change)}{change.undone ? ` · ${t('assistant.wasUndone')}` : ''}</span>
                {#if change.addedButtons.length > 0}
                  <span class="flag" data-testid="assistant-buttons">{t('assistant.buttons', { list: change.addedButtons.join(', ') })}</span>
                {/if}
                {#if change.links.length > 0}
                  <span class="flag">{t('assistant.links', { list: change.links.join(', ') })}</span>
                {/if}
              </li>
            {/each}
          </ul>
          {#if assistant.journal.some((change) => !change.undone)}
            <div class="buttons">
              <button type="button" disabled={busy} onclick={() => undoAssistant(false)} data-testid="assistant-undo">{t('assistant.undo')}</button>
            </div>
          {/if}
          {#if undoConflict}
            <div class="confirm" role="alertdialog" aria-label={t('assistant.undo')}>
              <p>{t('assistant.conflict')}</p>
              <div class="buttons">
                <button type="button" class="danger" disabled={busy} onclick={() => undoAssistant(true)}>{t('assistant.undoAnyway')}</button>
                <button type="button" disabled={busy} onclick={() => (undoConflict = false)}>{t('playtime.reset.cancel')}</button>
              </div>
            </div>
          {/if}
        {/if}
      {/if}
    </fieldset>
  {/if}
</section>

{#snippet importDialog(p: ImportPreview)}
  <div class="confirm import" role="alertdialog" aria-label={t('import.confirm')} data-testid="import-preview">
    <p>{t('import.file', { file: importName })}{#if p.exportedAtMs !== null} — {t('import.exportedAt', { date: when.format(new Date(p.exportedAtMs)), version: p.appVersion ?? '?' })}{/if}</p>
    {#if p.screens}
      <label><input type="checkbox" bind:checked={choices.screens} onchange={refreshPreview} /> {t('import.part.screens')}</label>
      <ul>
        {#if p.screens.added.length > 0}<li>{t('import.screens.added', { names: p.screens.added.map((s) => s.name).join(', ') })}</li>{/if}
        {#if p.screens.replaced.length > 0}<li>{t('import.screens.replaced', { names: p.screens.replaced.map((s) => s.name).join(', ') })}</li>{/if}
        {#if p.screens.kept.length > 0}<li>{t('import.screens.kept', { names: p.screens.kept.map((s) => s.name).join(', ') })}</li>{/if}
        {#if p.screens.added.length + p.screens.replaced.length === 0}<li>{t('import.screens.none')}</li>{/if}
      </ul>
    {/if}
    {#if p.overlay}
      <label><input type="checkbox" bind:checked={choices.overlay} onchange={refreshPreview} /> {t('import.part.overlay')}</label>
      <ul><li>{p.overlay.changes ? (p.overlay.default ? t('import.overlay.default') : t('import.overlay.replaced')) : t('import.same')}</li></ul>
    {/if}
    {#if p.settings}
      <label><input type="checkbox" bind:checked={choices.settings} onchange={refreshPreview} /> {t('import.part.settings')}</label>
      <ul>
        <li>{p.settings.changes.length > 0 ? t('import.settings.changes', { list: p.settings.changes.map(settingName).join(', ') }) : t('import.same')}</li>
        <li>{t('import.settings.never')}</li>
      </ul>
    {/if}
    {#if p.playTime}
      <label><input type="checkbox" bind:checked={choices.playTime} onchange={refreshPreview} /> {t('import.part.playTime')}</label>
      <ul>
        <li>{t('import.play.sessions', { n: p.playTime.sessions, added: p.playTime.merge.newSessions, completed: p.playTime.merge.completed })}</li>
        <li>{t('playtime.logs.after', { before: playDuration(p.playTime.totalSeconds), after: playDuration(p.playTime.totalAfterSeconds) })}</li>
        <li>{t('import.play.noDouble')}</li>
      </ul>
      {#if hoursDiffer}
        <fieldset class="choice">
          <legend>{t('import.play.hoursDiffer')}</legend>
          <label><input type="radio" name="start-hours" checked={!choices.startHoursFromFile} onchange={() => { choices.startHoursFromFile = false; refreshPreview() }} /> {t('import.play.hoursHere', { hours: hours(p.playTime.startHoursHere) })}</label>
          <label><input type="radio" name="start-hours" checked={choices.startHoursFromFile} onchange={() => { choices.startHoursFromFile = true; refreshPreview() }} /> {t('import.play.hoursFile', { hours: hours(p.playTime.startHoursFile) })}</label>
        </fieldset>
      {/if}
      {#if p.playTime.beforeReset > 0 && p.playTime.syncFromMs !== null}
        <label class="warn"><input type="checkbox" bind:checked={choices.beforeReset} onchange={refreshPreview} /> {t('import.play.beforeReset', { n: p.playTime.beforeReset, date: when.format(new Date(p.playTime.syncFromMs)) })}</label>
      {/if}
    {/if}
    {#if p.ignored.length > 0}<p class="warn">{t('import.ignored', { list: p.ignored.slice(0, 10).join(', ') })}</p>{/if}
    <p class="hint">{t('import.backup')}</p>
    <div class="buttons">
      <button type="button" disabled={busy || !(choices.screens || choices.overlay || choices.settings || choices.playTime)} onclick={confirmImport} data-testid="import-confirm">{t('import.confirm')}</button>
      <button type="button" disabled={busy} onclick={cancelImport}>{t('playtime.reset.cancel')}</button>
    </div>
  </div>
{/snippet}

<style>
  .config {
    margin: 0;
    padding: 8px;
    border: 1px solid var(--sd-line, currentColor);
    overflow-x: auto;
    font-size: 0.85rem;
    user-select: all;
  }

  .journal {
    margin: 0;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .journal li {
    display: flex;
    flex-direction: column;
  }

  .journal .undone {
    opacity: 0.6;
  }

  .journal .flag {
    color: var(--sd-warn);
  }

  .import ul {
    margin: 0 0 4px;
    padding-left: 20px;
  }

  .import label {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .choice {
    border: 1px solid var(--sd-line, currentColor);
    padding: 4px 8px;
  }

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
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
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
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-bg);
    color: var(--sd-fg);
    font: inherit;
  }

  input[aria-invalid='true'] {
    border-color: var(--sd-danger);
  }

  .sub {
    margin: 10px 0 0;
    color: var(--sd-label);
    font-size: 14px;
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

  button.danger {
    border-color: var(--sd-danger);
    color: var(--sd-danger);
  }

  .totals {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    margin: 0;
    color: var(--sd-label);
  }

  .totals b {
    color: var(--sd-fg);
    font-weight: normal;
  }

  .confirm {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--sd-danger);
    border-radius: var(--sd-radius-control);
  }

  .confirm p {
    margin: 0;
  }

  .buttons {
    flex-wrap: wrap;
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
