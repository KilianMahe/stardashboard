<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { ChangeWatch } from '../lib/assistant'
  import { leaveGuard } from '../lib/leave.svelte'
  import type { BridgeClient } from '../lib/bridge.svelte'
  import Canvas from '../lib/editor/Canvas.svelte'
  import Inspector from '../lib/editor/Inspector.svelte'
  import WidgetDialog from '../lib/editor/WidgetDialog.svelte'
  import type { ActionPort } from '../lib/widgets/action'
  import { locale, t, tn, type Key } from '../lib/i18n/index.svelte'
  import { STYLES } from '../lib/styles'
  import { appStyle } from '../lib/styles/appearance.svelte'
  import { dismiss, toast } from '../lib/ui/toast.svelte'
  import {
    PRESETS,
    PRESET_GROUPS,
    addWidget,
    blankScreen,
    duplicate,
    moveTo,
    place,
    presetLabel,
    removeWidget,
    duplicateWidget,
    resizeGrid,
    updateWidget,
  } from '../lib/editor/model'
  import type { ScreenLibrary } from '../lib/screens/library.svelte'
  import { parseScreen, type Screen } from '../lib/screens/schema'
  import { MAX_FILE_BYTES, exportName, exportScreen, importScreen } from '../lib/screens/transfer'
  import { DEFAULT_THEME, THEME_VARIABLES, screenStyle, type ThemeColor } from '../lib/theme'
  import Icon from '../lib/ui/Icon.svelte'
  import Gallery from '../lib/editor/Gallery.svelte'
  import WidgetPreview from '../lib/editor/WidgetPreview.svelte'
  import { MODELS, modelSettings, type WidgetModel } from '../lib/editor/gallery'
  import { VIEWS, type ViewId } from '../lib/views.svelte'

  /**
   * The screen editor (`#/editor`): pick a screen, add widgets from the palette, drag them on the
   * grid, set their data, thresholds, actions and the screen's theme, then save. Default screens
   * are read-only: they are customised as a copy, which then replaces them for their view.
   */
  let { bridge, library }: { bridge: BridgeClient; library: ScreenLibrary } = $props()

  const first = (): Screen => library.screens[0]
  let draft = $state<Screen>(structuredClone($state.snapshot(first())))
  let saved = $state(JSON.stringify(first()))
  let selected = $state<number | null>(null)
  let messages = $state<string[]>([])

  const readOnly = $derived(library.isDefault(draft.id))
  const dirty = $derived(JSON.stringify(draft) !== saved)
  // A link out of the editor (the logo) asks before these changes are lost.
  $effect(() => {
    leaveGuard.dirty = dirty
    return () => (leaveGuard.dirty = false)
  })
  const check = $derived(parseScreen($state.snapshot(draft)))
  const errors = $derived(check.ok ? [] : check.errors)
  const actions = $derived(bridge.status?.actions ?? [])
  const takenIds = $derived([...library.screens.map((s) => s.id), draft.id])

  function open(screen: Screen) {
    if (dirty && !confirm(t('editor.confirm.discard'))) return
    draft = structuredClone($state.snapshot(screen))
    saved = JSON.stringify(screen)
    selected = null
    messages = []
  }

  // The configuration assistant changed something: offered to reload (unsaved changes asked first).
  let assistantChanged = $state(false)
  const watch = new ChangeWatch(() => (assistantChanged = true))
  onMount(() => watch.start())
  onDestroy(() => watch.stop())

  async function reloadFromAssistant() {
    await library.load()
    const fresh = library.screens.find((s) => s.id === draft.id) ?? library.screens[0]
    if (dirty && !confirm(t('editor.confirm.discard'))) return
    saved = JSON.stringify(draft) // already asked
    open(fresh)
    assistantChanged = false
  }

  /** Applies a change. On a default screen, the change goes to a personal copy, made there and then. */
  function edit(next: Screen) {
    if (next === draft) return
    if (readOnly) {
      draft = duplicate(next, takenIds)
      saved = ''
      toast(t('editor.notice.autoCopy'))
      return
    }
    draft = next
    // Another change: the deleted widget can no longer be put back as it was.
    if (removed) dismiss(removed.toast)
    removed = null
  }

  /** The screen before a widget was deleted from its window: « Annuler » puts it back, until the next change. */
  let removed = $state<{ before: Screen; index: number; toast: number } | null>(null)

  function undoRemove() {
    if (!removed) return
    draft = removed.before
    selected = removed.index
    removed = null
  }

  async function save() {
    if (readOnly || errors.length > 0) return
    messages = await library.save(draft)
    if (messages.length === 0) {
      saved = JSON.stringify(draft)
      toast(t('editor.notice.saved'))
    }
  }

  async function remove() {
    if (!library.isUser(draft.id)) return
    const restores = library.defaults.some((d) => d.id === draft.id)
    const question = t(restores ? 'editor.confirm.restore' : 'editor.confirm.delete', { name: draft.name })
    if (!confirm(question)) return
    messages = await library.remove(draft.id)
    if (messages.length === 0) {
      const next = library.screens.find((s) => s.id === draft.id) ?? library.screens[0]
      saved = JSON.stringify(draft) // no prompt for the screen just deleted
      open(next)
      toast(t(restores ? 'editor.notice.restored' : 'editor.notice.deleted'))
    }
  }

  function customise() {
    open(duplicate(draft, takenIds))
    saved = ''
    toast(t('editor.notice.copy'))
  }

  function create() {
    open(blankScreen(takenIds))
    saved = ''
  }

  /** Downloads the screen as it is in the editor, as a `.json` file. */
  function exportCurrent() {
    if (errors.length > 0) return
    const blob = new Blob([exportScreen($state.snapshot(draft))], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = exportName(draft)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    toast(t('editor.notice.exported', { file: exportName(draft) }))
  }

  /** Reads a `.json` file into the editor, unsaved: it never replaces a screen by itself. */
  async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      messages = [t('editor.import.tooBig', { kib: MAX_FILE_BYTES / 1024 })]
      return
    }
    const result = importScreen(await file.text(), takenIds)
    if (!result.ok) {
      messages = [t('editor.import.invalid', { file: file.name }), ...result.errors]
      return
    }
    open(result.screen)
    saved = ''
    toast(
      [
        t('editor.import.done', { name: result.screen.name }),
        result.renamed ? t('editor.import.renamed', { id: result.screen.id }) : '',
        result.migrated ? t('editor.import.migrated') : '',
      ]
        .filter(Boolean)
        .join(' '),
    )
  }

  function add(type: Screen['widgets'][number]['type']) {
    const result = addWidget(draft, type)
    if (!result) {
      toast(t('editor.notice.noRoom'))
      return
    }
    edit(result.screen)
    selected = result.index
  }

  let gallery = $state(false)

  /** Adds a ready-made widget, a normal widget from then on. */
  function addModel(model: WidgetModel) {
    const result = addWidget(draft, model.widget.type, { w: model.w, h: model.h, settings: modelSettings(model) })
    if (!result) {
      toast(t('editor.notice.noRoom'))
      return
    }
    edit(result.screen)
    selected = result.index
  }

  function setTheme(color: ThemeColor, value: string | undefined) {
    const theme = { ...(draft.theme ?? {}) }
    if (value === undefined) delete theme[color]
    else theme[color] = value
    edit({ ...draft, theme: Object.keys(theme).length > 0 ? theme : undefined })
  }

  /** The name of a theme colour, shown with `t()`. */
  const colorName = (color: ThemeColor): string => t(`editor.color.${color}` as Key)

  /** `<input type="color">` takes #rrggbb only. */
  function sixDigits(color: string): string {
    if (/^#[0-9a-f]{3}$/i.test(color)) return `#${[...color.slice(1)].map((c) => c + c).join('')}`
    return color.slice(0, 7)
  }

  /** The settings window of a widget: what the editor was before it, given back by « Annuler ». */
  let dialog = $state<{ index: number; draft: Screen; saved: string } | null>(null)
  /** The preview never triggers a game action. */
  const noAction: ActionPort = { canTrigger: () => false, trigger: () => Promise.resolve('not_allowed') }

  function openDialog(index: number) {
    if (!draft.widgets[index]) return
    selected = index
    dialog = { index, draft: structuredClone($state.snapshot(draft)), saved }
  }

  /** From the window: a copy of the widget, selected; the window closes and keeps the changes. */
  function duplicateFromDialog(index: number) {
    dialog = null
    const result = duplicateWidget(draft, index)
    if (!result) {
      toast(t('editor.notice.noRoom'))
      return
    }
    edit(result.screen)
    selected = result.index
  }

  function removeFromDialog(index: number) {
    dialog = null
    const before = $state.snapshot(draft) as Screen
    edit(removeWidget(draft, index))
    selected = null
    if (!readOnly) removed = {
      before,
      index,
      toast: toast(t('editor.removed'), { action: { label: t('editor.undo'), run: undoRemove } }),
    }
  }

  function cancelDialog() {
    if (!dialog) return
    draft = dialog.draft
    saved = dialog.saved
    selected = dialog.index
    dialog = null
  }

  function onkeydown(event: KeyboardEvent) {
    if (dialog || gallery) return
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, dialog')) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      void save()
      return
    }
    if (selected === null) return
    const widget = draft.widgets[selected]
    if (!widget) return
    const box = { x: widget.x, y: widget.y, w: widget.w, h: widget.h }
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      edit(removeWidget(draft, selected))
      selected = null
    } else if (event.key === 'Escape') {
      selected = null
    } else if (event.key === 'Enter') {
      openDialog(selected)
    } else if (event.key in step) {
      const [dx, dy] = step[event.key]
      edit(event.shiftKey ? place(draft, selected, { ...box, w: box.w + dx, h: box.h + dy }) : moveTo(draft, selected, { ...box, x: box.x + dx, y: box.y + dy }))
    } else return
    event.preventDefault()
  }
</script>

<svelte:window {onkeydown} />

<div class="editor">
  <aside class="left">
    <nav class="tabs" aria-label={t('overlayEditor.tabs')}>
      <a href="#/editor" aria-current="page">{t('overlayEditor.tab.screens')}</a>
      <a href="#/editor/overlay">{t('overlayEditor.tab.overlay')}</a>
    </nav>

    <h3>{t('editor.screens')}</h3>
    <ul class="screens" data-testid="screen-list">
      {#each library.screens as screen (screen.id)}
        <li>
          <button type="button" class={{ current: screen.id === draft.id }} onclick={() => open(screen)}>
            <span class="name">{screen.name}</span>
            <span class="meta">
              {VIEWS.find((v) => v.id === screen.view)?.label ?? t('editor.noView')} ·
              {t(library.isDefault(screen.id) ? 'editor.isDefault' : 'editor.isPersonal')}
            </span>
          </button>
        </li>
      {/each}
    </ul>
    {#if library.broken.length > 0}
      <div class="broken" role="alert">
        {#each library.broken as screen (screen.name)}
          <p><strong>{screen.name}</strong> {t('editor.broken', { error: screen.errors[0] })}</p>
        {/each}
      </div>
    {/if}
    <div class="buttons">
      <button type="button" onclick={create}>{t('editor.new')}</button>
      <button type="button" onclick={customise}>{t('editor.duplicate')}</button>
    </div>
    <div class="buttons">
      <button type="button" disabled={errors.length > 0} title={t('editor.export.title')} onclick={exportCurrent}>{t('editor.export')}</button>
      <label class="button" title={t('editor.import.title')}>
        {t('editor.import')}
        <input type="file" accept=".json,application/json" data-testid="import" onchange={importFile} />
      </label>
    </div>

    <!-- The whole screen's settings: its colours (its name, view and grid are in the toolbar). -->
    <details class="screen-settings" data-testid="screen-theme">
      <summary>{t('editor.theme')}</summary>
      <p class="hint">{t('editor.theme.hint')}</p>
      <div class="colors">
        {#each Object.keys(THEME_VARIABLES) as ThemeColor[] as color (color)}
          <label>
            <input
              type="color"
              disabled={readOnly}
              value={sixDigits(draft.theme?.[color] ?? DEFAULT_THEME[color])}
              oninput={(e) => setTheme(color, e.currentTarget.value)}
            />
            <span>{colorName(color)}</span>
            {#if draft.theme?.[color]}
              <button type="button" class="reset" disabled={readOnly} title={t('editor.theme.defaultColor')} onclick={() => setTheme(color, undefined)}>×</button>
            {/if}
          </label>
        {/each}
      </div>
      {#if draft.theme && !readOnly}
        <button type="button" onclick={() => edit({ ...draft, theme: undefined })}>{t('editor.theme.default')}</button>
      {/if}
      <!-- The screen's own style (ticket 644): an exception to the app's style. -->
      <label class="field style">
        <span>{t('editor.style')}</span>
        <select
          data-testid="screen-style"
          disabled={readOnly}
          value={draft.style ?? ''}
          onchange={(e) => {
            const { style: _, ...rest } = draft
            const id = e.currentTarget.value
            edit(id === '' ? rest : { ...rest, style: id })
          }}
        >
          <option value="">{t('editor.style.inherit', { value: appStyle().name[locale.lang] })}</option>
          {#each STYLES as style (style.id)}<option value={style.id}>{style.name[locale.lang]}</option>{/each}
        </select>
      </label>
      <p class="hint">{t('editor.style.hint')}</p>
    </details>

    <h3>{t('editor.addWidget')}</h3>
    <button type="button" class="gallery-open" data-testid="gallery-open" onclick={() => (gallery = true)}>
      <Icon name="sparkles" size={14} />
      {t('gallery.open')}
    </button>
    {#each PRESET_GROUPS as group (group)}
      <p class="group">{t(group)}</p>
      <div class="palette">
        {#each PRESETS.filter((p) => p.group === group) as preset (preset.type)}
          <button type="button" title={t('editor.addWidget.title', { name: t(preset.label) })} onclick={() => add(preset.type)}>
            <Icon name={preset.icon} size={14} />
            {t(preset.label)}
          </button>
        {/each}
      </div>
    {/each}
  </aside>

  <section class="center">
    <div class="toolbar">
      <label>
        <span>{t('editor.name')}</span>
        <input type="text" maxlength="40" value={draft.name} disabled={readOnly} oninput={(e) => edit({ ...draft, name: e.currentTarget.value })} />
      </label>
      <label>
        <span>{t('editor.view')}</span>
        <select
          value={draft.view ?? ''}
          disabled={readOnly}
          onchange={(e) => edit({ ...draft, view: (e.currentTarget.value || undefined) as ViewId | undefined })}
        >
          <option value="">{t('editor.view.none')}</option>
          {#each VIEWS as view (view.id)}<option value={view.id}>{view.label}</option>{/each}
        </select>
      </label>
      <label class="small">
        <span>{t('editor.columns')}</span>
        <input type="number" min="1" max="24" value={draft.grid.columns} disabled={readOnly} onchange={(e) => edit(resizeGrid(draft, Number(e.currentTarget.value), draft.grid.rows))} />
      </label>
      <label class="small">
        <span>{t('editor.rows')}</span>
        <input type="number" min="1" max="24" value={draft.grid.rows} disabled={readOnly} onchange={(e) => edit(resizeGrid(draft, draft.grid.columns, Number(e.currentTarget.value)))} />
      </label>
      <span class="spacer"></span>
      {#if readOnly}
        <span class="status">{t('editor.readOnly')}</span>
        <button type="button" class="primary" onclick={customise}>{t('editor.customise')}</button>
      {:else}
        <span class="status" data-state={errors.length > 0 ? 'error' : dirty ? 'dirty' : 'saved'} role="status">
          {errors.length > 0 ? tn('editor.errors', errors.length) : t(dirty ? 'editor.modified' : 'editor.saved')}
        </span>
        {#if library.isUser(draft.id)}
          <button type="button" onclick={remove}>{t(library.defaults.some((d) => d.id === draft.id) ? 'editor.restoreDefault' : 'editor.delete')}</button>
        {/if}
        <button type="button" disabled={!dirty} onclick={() => (saved ? open(JSON.parse(saved) as Screen) : undefined)}>{t('editor.cancel')}</button>
        <button type="button" class="primary" disabled={!dirty || errors.length > 0} onclick={save}>{t('editor.save')}</button>
      {/if}
    </div>
    <div class="stage">
      <!-- Over the top of the grid (ticket 511): a message never moves the grid nor the buttons. -->
      <div class="banners">
        {#if assistantChanged}
          <div class="messages" role="alert" data-testid="assistant-changed">
            <p class="notice">{t('assistant.changed')} <button type="button" onclick={reloadFromAssistant}>{t('assistant.reload')}</button></p>
          </div>
        {/if}
        {#if library.error || messages.length > 0 || errors.length > 0}
          <div class="messages" role="alert">
            {#if library.error}<p class="error">{library.error}</p>{/if}
            {#each [...messages, ...errors] as message (message)}<p class="error">{message}</p>{/each}
          </div>
        {/if}
      </div>
      <Canvas
        screen={draft}
        fields={bridge.fields}
        {selected}
        onselect={(i) => (selected = i)}
        onedit={edit}
        onopen={openDialog}
      />
    </div>
  </section>

</div>

{#if gallery}
  <Gallery models={MODELS} fields={bridge.fields} onadd={addModel} onclose={() => (gallery = false)} />
{/if}

{#if dialog && draft.widgets[dialog.index]}
  {const index = $derived(dialog.index)}
  {const widget = $derived(draft.widgets[index])}
  <WidgetDialog title={presetLabel(widget.type)} conditions={widget.when?.length ?? 0} onapply={() => (dialog = null)} oncancel={cancelDialog}>
    {#snippet preview()}
      <!-- At its size on the dashboard: its cells of the screen's grid, on the page's room. -->
      <WidgetPreview
        {widget}
        fields={bridge.fields}
        port={noAction}
        width={(widget.w * (globalThis.innerWidth || 1600)) / draft.grid.columns}
        height={(widget.h * Math.max(200, (globalThis.innerHeight || 900) - 48)) / draft.grid.rows}
        style={screenStyle(draft)}
      />
    {/snippet}
    {#snippet tools()}
      <button type="button" data-testid="widget-duplicate" disabled={readOnly} onclick={() => duplicateFromDialog(index)}>{t('editor.duplicateWidget')}</button>
      <button type="button" class="danger" data-testid="widget-delete" disabled={readOnly} onclick={() => removeFromDialog(index)}>{t('editor.delete')}</button>
    {/snippet}
    {#snippet settings(section)}
      <Inspector
        {widget}
        {actions}
        fields={bridge.fields}
        {section}
        onchange={(changes) => edit(updateWidget(draft, index, changes))}
        onplace={(box) => edit(place(draft, index, box))}
        onremove={() => {}}
      />
    {/snippet}
  </WidgetDialog>
{/if}

<style>
  .editor {
    display: grid;
    grid-template-columns: 230px minmax(0, 1fr);
    height: 100%;
    min-height: 0;
  }

  aside {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    padding: 12px;
    overflow: auto;
    border-color: var(--sd-line);
    border-style: solid;
    border-width: 0;
    background: color-mix(in srgb, var(--sd-bg) 70%, #000);
  }

  .left {
    border-right-width: 1px;
  }

  .screen-settings .style {
    display: grid;
    gap: 4px;
    margin-top: 10px;
    color: var(--sd-label);
    font-size: 0.8rem;
  }

  .screen-settings summary {
    min-height: 32px;
    padding: 6px 0;
    color: var(--sd-label);
    cursor: pointer;
  }

  .tabs {
    display: flex;
    gap: 4px;
  }

  .tabs a {
    flex: 1;
    padding: 6px 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    color: var(--sd-label);
    font-size: 0.8rem;
    text-align: center;
    text-decoration: none;
  }

  .tabs a[aria-current='page'] {
    border-color: var(--sd-accent);
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-fg));
    background: color-mix(in srgb, var(--sd-accent) 18%, transparent);
    background-image: var(--sd-active-texture, none);
    box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--sd-accent) var(--sd-active-fill, 0%), transparent);
  }

  h3 {
    margin: 4px 0 0;
    color: var(--sd-label);
    font-size: 0.85rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .screens {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .screens button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    height: auto;
    padding: 6px 10px;
    text-align: left;
  }

  .screens button.current {
    border-color: var(--sd-accent);
    color: var(--sd-fg);
  }

  .meta {
    color: var(--sd-muted);
    font-size: 0.72rem;
  }

  .buttons {
    display: flex;
    gap: 6px;
  }

  .group {
    margin: 4px 0 0;
    color: var(--sd-dim);
    font-size: 0.72rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .palette {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }

  .palette button {
    justify-content: flex-start;
    gap: 4px;
    height: 30px;
    padding: 0 6px;
    overflow: hidden;
    font-size: 0.72rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .broken {
    padding: 6px 8px;
    border: 1px solid var(--sd-warn);
    border-radius: 4px;
    font-size: 0.75rem;
  }

  .broken p {
    margin: 0;
  }

  .center {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 10px;
    padding: 8px 14px;
    border-bottom: 1px solid var(--sd-line);
  }

  .toolbar label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--sd-dim);
    font-size: 0.72rem;
  }

  .toolbar label.small input {
    width: 64px;
  }

  .spacer {
    flex: 1;
  }

  .status {
    align-self: center;
    color: var(--sd-dim);
    font-size: 0.8rem;
  }

  .status[data-state='error'] {
    color: var(--sd-danger);
  }

  .status[data-state='dirty'] {
    color: var(--sd-warn);
  }

  .banners {
    position: absolute;
    top: 6px;
    left: 12px;
    right: 12px;
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 6px;
    pointer-events: none;
  }

  .messages {
    max-height: 40vh;
    overflow: auto;
    padding: 6px 14px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 6px;
    clip-path: var(--sd-control-clip, none);
    background: color-mix(in srgb, var(--sd-bg, #050b14) 94%, var(--sd-danger));
    font-size: 0.8rem;
    box-shadow: 0 4px 16px rgb(0 0 0 / 50%);
    pointer-events: auto;
  }

  .messages p {
    margin: 2px 0;
  }

  .notice {
    color: var(--sd-ok);
  }

  .error {
    color: var(--sd-danger);
  }

  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
  }

  .hint {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.78rem;
  }

  .colors {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .colors label {
    display: grid;
    grid-template-columns: 36px 1fr auto;
    align-items: center;
    gap: 8px;
    color: var(--sd-dim);
    font-size: 0.8rem;
  }

  .colors input {
    width: 36px;
    height: 24px;
    padding: 0;
    border: 1px solid var(--sd-line);
    background: none;
  }

  input,
  select {
    height: 30px;
    padding: 0 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 4px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-fg);
    font: inherit;
    font-size: 0.85rem;
  }

  label.button input {
    display: none;
  }

  button,
  label.button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 12px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control, 4px);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control, #0a1626);
    color: var(--sd-label);
    font: inherit;
    font-size: 0.82rem;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  button.primary {
    border-color: var(--sd-accent);
    color: var(--sd-fg);
    background: color-mix(in srgb, var(--sd-accent) 18%, var(--sd-control, #0a1626));
  }

  button.reset {
    width: 24px;
    height: 24px;
    padding: 0;
  }

  .gallery-open {
    justify-content: center;
    gap: 6px;
    width: 100%;
    min-height: 36px;
    margin-bottom: 6px;
    border-color: var(--sd-accent);
  }
</style>
