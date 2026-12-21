<script lang="ts">
  import { leaveGuard } from '../lib/leave.svelte'
  import { onDestroy, onMount } from 'svelte'
  import type { BridgeClient } from '../lib/bridge.svelte'
  import Inspector from '../lib/editor/Inspector.svelte'
  import { PRESET_GROUPS } from '../lib/editor/model'
  import { t } from '../lib/i18n/index.svelte'
  import { benchChange, loadBench, loadOverlay, resetOverlay, saveOverlay, startBench, type BenchState } from '../lib/overlay/api'
  import {
    OVERLAY_PRESETS,
    addItem,
    percentDelta,
    placeItem,
    removeItem,
    toFront,
    updateItem,
    updateItemWidget,
    type Box,
  } from '../lib/overlay/editor'
  import { DEFAULT_KEYS, capture, sameCombo, type OverlayKeys } from '../lib/overlay/keys'
  import { overlayZoom } from '../lib/overlay/live.svelte'
  import { shows } from '../lib/overlay/rules'
  import WhenBadge from '../lib/editor/WhenBadge.svelte'
  import { defaultOverlay, exportOverlay, hasBackground, parseOverlay, type OverlayLayout } from '../lib/overlay/schema'
  import type { Fields } from '../lib/protocol'
  import WidgetHost from '../lib/screens/WidgetHost.svelte'
  import { MAX_FILE_BYTES } from '../lib/screens/transfer'
  import { loadSettings, saveSettings, type Settings } from '../lib/settings'
  import Icon from '../lib/ui/Icon.svelte'
  import Panel from '../lib/ui/Panel.svelte'
  import { VIEWS, type ViewId } from '../lib/views.svelte'
  import type { ActionPort } from '../lib/widgets/action'

  /**
   * The overlay editor (`#/editor/overlay`): everything about the in-game overlay is set here. Turn
   * it on or off, add widgets, place and size them with the mouse on a picture of the game's
   * screen, set their opacity, scale and the contexts they show in, then save: the overlay on the
   * game picks the new layout up within seconds. Import, export and back to the default layout.
   */
  let { bridge }: { bridge: BridgeClient } = $props()

  /** The editor never triggers a game action. */
  const port: ActionPort = { canTrigger: () => false, trigger: () => Promise.resolve('not_allowed') }

  let draft = $state<OverlayLayout>(structuredClone(defaultOverlay()))
  let saved = $state('')
  let loaded = $state(false)
  let selected = $state<number | null>(null)
  let messages = $state<string[]>([])
  let notice = $state<string | null>(null)
  let settings = $state<Settings | null>(null)
  let switching = $state(false)
  /** The context the preview shows: the widgets of other contexts are drawn faint. */
  let context = $state<ViewId | 'all'>('all')

  const dirty = $derived(loaded && JSON.stringify(draft) !== saved)
  // A link out of the editor (the logo) asks before these changes are lost.
  $effect(() => {
    leaveGuard.dirty = dirty
    return () => (leaveGuard.dirty = false)
  })
  const check = $derived(parseOverlay($state.snapshot(draft)))
  const errors = $derived(check.ok ? [] : check.errors)
  const canChange = $derived(settings?.canChange ?? false)
  const actions = $derived(bridge.status?.actions ?? [])

  function take(layout: OverlayLayout) {
    draft = structuredClone(layout)
    saved = JSON.stringify(layout)
    loaded = true
  }

  // The frame rate measure: started by a click, followed every second while it runs.
  let bench = $state<BenchState | null>(null)
  let benchError = $state<string | null>(null)
  let phaseSeconds = $state(30)
  let benchTimer: ReturnType<typeof setTimeout> | undefined
  const change = $derived(bench ? benchChange(bench) : null)
  const fps = (n: number | null) => (n === null ? '—' : n.toLocaleString(undefined, { maximumFractionDigits: 1 }))

  async function followBench() {
    clearTimeout(benchTimer)
    try {
      bench = await loadBench()
    } catch {
      // The bridge is away: try again.
    }
    if (bench?.running) benchTimer = setTimeout(followBench, 1000)
  }

  async function measure() {
    benchError = null
    try {
      bench = await startBench(phaseSeconds)
      benchTimer = setTimeout(followBench, 1000)
    } catch (error) {
      benchError = String(error instanceof Error ? error.message : error)
    }
  }

  onDestroy(() => clearTimeout(benchTimer))

  onMount(async () => {
    void followBench()
    const answer = await loadSettings()
    if (answer.ok) settings = answer.value
    else messages = [answer.error]
    try {
      const overlay = await loadOverlay()
      take(overlay.layout)
      if (overlay.errors.length > 0) messages = [t('overlayEditor.brokenSaved'), ...overlay.errors]
    } catch (error) {
      take(defaultOverlay())
      messages = [String(error)]
    }
  })

  function edit(next: OverlayLayout) {
    draft = next
    notice = null
  }

  async function setShown(shown: boolean) {
    if (!settings) return
    switching = true
    const answer = await saveSettings({ ...settings, overlay: shown, overlayKeys: undefined })
    switching = false
    if (answer.ok) settings = answer.value
    else messages = [answer.error]
  }

  async function save() {
    if (!canChange || errors.length > 0 || !dirty) return
    try {
      const answer = await saveOverlay($state.snapshot(draft))
      take(answer.layout)
      messages = []
      notice = t('overlayEditor.saved')
    } catch (error) {
      messages = [String(error)]
    }
  }

  function cancel() {
    if (!saved) return
    draft = JSON.parse(saved) as OverlayLayout
    selected = null
  }

  async function reset() {
    if (!confirm(t('overlayEditor.confirmReset'))) return
    try {
      take((await resetOverlay()).layout)
      selected = null
      messages = []
      notice = t('overlayEditor.resetDone')
    } catch (error) {
      messages = [String(error)]
    }
  }

  // The global shortcuts: a click on one, then the combination on the keyboard.
  const keys = $derived(settings?.overlayKeys ?? DEFAULT_KEYS)
  let capturing = $state<keyof OverlayKeys | null>(null)
  let keyError = $state<string | null>(null)

  async function saveKeys(next: OverlayKeys) {
    if (!settings) return
    const answer = await saveSettings({ ...settings, overlay: undefined, overlayKeys: next })
    if (answer.ok) {
      settings = answer.value
      keyError = null
    } else keyError = answer.error
  }

  function onCapture(event: KeyboardEvent, which: keyof OverlayKeys) {
    if (capturing !== which) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Escape') {
      capturing = null
      return
    }
    const result = capture(event)
    if ('waiting' in result) return
    if ('error' in result) {
      keyError = t(result.error === 'modifier' ? 'overlayEditor.keys.modifier' : 'overlayEditor.keys.unknown')
      return
    }
    const other = which === 'toggle' ? keys.edit : keys.toggle
    if (sameCombo(result.combo, other)) {
      keyError = t('overlayEditor.keys.same')
      return
    }
    capturing = null
    void saveKeys({ ...keys, [which]: result.combo })
  }

  function add(type: (typeof OVERLAY_PRESETS)[number]['type']) {
    const result = addItem(draft, type, context === 'all' ? [] : [context])
    if (!result) {
      notice = t('overlayEditor.full')
      return
    }
    edit(result.layout)
    selected = result.index
  }

  function remove(index: number) {
    edit(removeItem(draft, index))
    selected = null
  }

  function exportFile() {
    if (errors.length > 0) return
    const blob = new Blob([exportOverlay($state.snapshot(draft))], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'stardashboard-overlay.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    notice = t('editor.notice.exported', { file: link.download })
  }

  /** Reads a `.json` layout into the editor, unsaved. */
  async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      messages = [t('editor.import.tooBig', { kib: MAX_FILE_BYTES / 1024 })]
      return
    }
    const result = parseOverlay(await file.text())
    if (!result.ok) {
      messages = [t('overlayEditor.importInvalid', { file: file.name }), ...result.errors]
      notice = null
      return
    }
    edit(result.overlay)
    selected = null
    messages = []
    notice = t('overlayEditor.imported', { name: result.overlay.name })
  }

  function toggleContext(index: number, view: ViewId, on: boolean) {
    const show = draft.items[index].show.filter((v) => v !== view)
    if (on) show.push(view)
    edit(updateItem(draft, index, { show: VIEWS.map((v) => v.id).filter((id) => show.includes(id)) }))
  }

  // Moving and resizing with the mouse, in % of the screen picture.
  let screenEl: HTMLDivElement | undefined = $state()
  let screenWidth = $state(0)
  const zoom = $derived(overlayZoom(screenWidth))
  let drag: { index: number; mode: 'move' | 'resize'; x: number; y: number; from: Box; base: OverlayLayout } | null = null
  /** The data shown while dragging: frozen, so live updates do not redraw the widgets meanwhile. */
  let frozen = $state.raw<Fields | null>(null)
  const shown = $derived(frozen ?? bridge.fields)

  function start(event: PointerEvent, index: number, mode: 'move' | 'resize') {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    selected = index
    const { x, y, w, h } = draft.items[index]
    drag = { index, mode, x: event.clientX, y: event.clientY, from: { x, y, w, h }, base: draft }
    frozen = $state.snapshot(bridge.fields) as Fields
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent) {
    if (!drag || !screenEl) return
    const d = percentDelta(event.clientX - drag.x, event.clientY - drag.y, screenEl.clientWidth, screenEl.clientHeight)
    const f = drag.from
    const box = drag.mode === 'move' ? { ...f, x: f.x + d.dx, y: f.y + d.dy } : { ...f, w: f.w + d.dx, h: f.h + d.dy }
    edit(placeItem(drag.base, drag.index, box, drag.mode))
  }

  function end() {
    drag = null
    frozen = null
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      void save()
      return
    }
    if (selected === null) return
    const item = draft.items[selected]
    if (!item) return
    const box = { x: item.x, y: item.y, w: item.w, h: item.h }
    const step: Record<string, [number, number]> = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }
    if (event.key === 'Delete' || event.key === 'Backspace') remove(selected)
    else if (event.key === 'Escape') selected = null
    else if (event.key in step) {
      const [dx, dy] = step[event.key]
      edit(
        event.shiftKey
          ? placeItem(draft, selected, { ...box, w: box.w + dx, h: box.h + dy }, 'resize')
          : placeItem(draft, selected, { ...box, x: box.x + dx, y: box.y + dy }, 'move'),
      )
    } else return
    event.preventDefault()
  }

  const number = (value: string): number | undefined => {
    const n = Number(value.replace(',', '.'))
    return Number.isFinite(n) ? n : undefined
  }
</script>

<svelte:window {onkeydown} />

<div class="editor" data-testid="overlay-editor">
  <aside class="left">
    <nav class="tabs" aria-label={t('overlayEditor.tabs')}>
      <a href="#/editor">{t('overlayEditor.tab.screens')}</a>
      <a href="#/editor/overlay" aria-current="page">{t('overlayEditor.tab.overlay')}</a>
    </nav>

    <h3>{t('overlayEditor.overlay')}</h3>
    <label class="switch">
      <input
        type="checkbox"
        data-testid="overlay-shown"
        checked={settings?.overlay ?? false}
        disabled={!canChange || switching}
        onchange={(e) => setShown(e.currentTarget.checked)}
      />
      <span>{t('overlayEditor.shown')}</span>
    </label>
    <p class="hint">{t('overlayEditor.shown.hint')}</p>
    {#if settings?.overlayError}<p class="error" role="alert">{settings.overlayError}</p>{/if}
    {#if settings && !canChange}<p class="hint">{t('overlayEditor.pcOnly')}</p>{/if}

    <label class="check">
      <input
        type="checkbox"
        checked={draft.hideWhenDisconnected}
        onchange={(e) => edit({ ...draft, hideWhenDisconnected: e.currentTarget.checked })}
      />
      <span>{t('overlayEditor.hideWhenDisconnected')}</span>
    </label>
    <label class="check">
      <input
        type="checkbox"
        data-testid="overlay-background"
        checked={draft.background ?? true}
        onchange={(e) => {
          const { background: _, ...rest } = draft
          edit(e.currentTarget.checked ? rest : { ...rest, background: false })
        }}
      />
      <span>{t('overlayEditor.background')}</span>
    </label>
    <p class="hint">{t('overlayEditor.background.hint')}</p>

    <h3>{t('overlayEditor.keys')}</h3>
    {#each [['toggle', 'overlayEditor.keys.toggle'], ['edit', 'overlayEditor.keys.edit']] as const as [which, label] (which)}
      {const problem = $derived(settings?.overlayKeysStatus?.[which] ?? null)}
      <div class="key">
        <span>{t(label)}</span>
        <button
          type="button"
          class={{ capturing: capturing === which }}
          data-testid="overlay-key-{which}"
          disabled={!canChange}
          onclick={() => {
            capturing = capturing === which ? null : which
            keyError = null
          }}
          onkeydown={(e) => onCapture(e, which)}
          onblur={() => capturing === which && (capturing = null)}
        >
          {capturing === which ? t('overlayEditor.keys.press') : keys[which]}
        </button>
        {#if problem}<p class="error">{problem}</p>{/if}
      </div>
    {/each}
    {#if keyError}<p class="error" role="alert">{keyError}</p>{/if}
    <p class="hint">{t('overlayEditor.keys.hint')}</p>
    <button type="button" disabled={!canChange || (sameCombo(keys.toggle, DEFAULT_KEYS.toggle) && sameCombo(keys.edit, DEFAULT_KEYS.edit))} onclick={() => saveKeys(DEFAULT_KEYS)}>
      {t('overlayEditor.keys.default')}
    </button>

    <h3>{t('overlayEditor.file')}</h3>
    <div class="buttons">
      <button type="button" disabled={errors.length > 0} title={t('overlayEditor.export.title')} onclick={exportFile}>{t('editor.export')}</button>
      <label class="button" title={t('overlayEditor.import.title')}>
        {t('editor.import')}
        <input type="file" accept=".json,application/json" data-testid="overlay-import" onchange={importFile} />
      </label>
    </div>
    <button type="button" disabled={!canChange} onclick={reset}>{t('overlayEditor.reset')}</button>

    <h3>{t('overlayEditor.bench')}</h3>
    <p class="hint">{t('overlayEditor.bench.hint')}</p>
    <div class="buttons">
      <select bind:value={phaseSeconds} disabled={bench?.running} aria-label={t('overlayEditor.bench.phase')}>
        {#each [20, 30, 60, 120] as seconds (seconds)}<option value={seconds}>{t('overlayEditor.bench.seconds', { n: seconds })}</option>{/each}
      </select>
      <button type="button" data-testid="overlay-bench" disabled={!canChange || bench?.running} onclick={measure}>{t('overlayEditor.bench.start')}</button>
    </div>
    {#if bench?.running}
      <p class="hint" role="status" data-testid="overlay-bench-state">
        {t(bench.withOverlay ? 'overlayEditor.bench.runningWith' : 'overlayEditor.bench.runningWithout', { cycle: bench.cycle, cycles: bench.cycles })}
      </p>
    {:else if bench?.error}
      <p class="error" role="alert" data-testid="overlay-bench-state">{bench.error}</p>
    {:else if bench && change !== null}
      <p class="result" role="status" data-testid="overlay-bench-state">
        {t('overlayEditor.bench.result', { without: fps(bench.without), with: fps(bench.with), change: `${change >= 0 ? '+' : ''}${change.toFixed(1)}` })}
        <br />{t('overlayEditor.bench.low', { without: fps(bench.withoutLow), with: fps(bench.withLow) })}
      </p>
    {/if}
    {#if benchError}<p class="error" role="alert">{benchError}</p>{/if}

    <h3>{t('editor.addWidget')}</h3>
    <p class="hint">{t('overlayEditor.addHint')}</p>
    {#each PRESET_GROUPS as group (group)}
      {const presets = $derived(OVERLAY_PRESETS.filter((p) => p.group === group))}
      {#if presets.length > 0}
        <p class="group">{t(group)}</p>
        <div class="palette">
          {#each presets as preset (preset.type)}
            <button type="button" title={t('editor.addWidget.title', { name: t(preset.label) })} onclick={() => add(preset.type)}>
              <Icon name={preset.icon} size={14} />
              {t(preset.label)}
            </button>
          {/each}
        </div>
      {/if}
    {/each}
  </aside>

  <section class="center">
    <div class="toolbar">
      <label>
        <span>{t('editor.name')}</span>
        <input type="text" maxlength="40" value={draft.name} oninput={(e) => edit({ ...draft, name: e.currentTarget.value })} />
      </label>
      <label>
        <span>{t('overlayEditor.preview')}</span>
        <select bind:value={context} data-testid="overlay-context">
          <option value="all">{t('overlayEditor.preview.all')}</option>
          {#each VIEWS as view (view.id)}<option value={view.id}>{view.label}</option>{/each}
        </select>
      </label>
      <span class="spacer"></span>
      <span class="status" data-state={errors.length > 0 ? 'error' : dirty ? 'dirty' : 'saved'} role="status" data-testid="overlay-status">
        {errors.length > 0 ? t('overlayEditor.invalid') : t(dirty ? 'editor.modified' : 'editor.saved')}
      </span>
      <button type="button" disabled={!dirty} onclick={cancel}>{t('editor.cancel')}</button>
      <button type="button" class="primary" disabled={!canChange || !dirty || errors.length > 0} onclick={save}>{t('editor.save')}</button>
    </div>
    {#if notice || messages.length > 0 || errors.length > 0}
      <div class="messages" role="alert">
        {#if notice}<p class="notice">{notice}</p>{/if}
        {#each [...messages, ...errors] as message (message)}<p class="error">{message}</p>{/each}
      </div>
    {/if}
    <div class="stage">
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="screen" bind:this={screenEl} bind:clientWidth={screenWidth} onclick={() => (selected = null)} data-testid="overlay-screen">
        <span class="backdrop">{t('overlayEditor.screen')}</span>
        {#each draft.items as item, i (i)}
          {const visible = $derived(context === 'all' || shows(item, { view: context, connected: true, inGame: true, quantum: false }))}
          <div
            class={['item', { selected: selected === i, faint: !visible }]}
            data-widget={item.widget.type}
            style:left="{item.x}%"
            style:top="{item.y}%"
            style:width="{item.w}%"
            style:height="{item.h}%"
          >
            <WhenBadge when={item.widget.when} />
            <div class="content" inert style:opacity={item.opacity}>
              <div class="zoom" style:zoom={zoom * (item.scale ?? 1)}>
                <Panel title={item.widget.title ?? ''} tone={item.widget.tone} icon={item.widget.icon} header={!item.widget.hideHeader} bare={!hasBackground(draft, item)}>
                  <WidgetHost widget={item.widget} fields={shown} {port} />
                </Panel>
              </div>
            </div>
            <div
              class="frame"
              role="button"
              tabindex="-1"
              aria-label={t('overlayEditor.move')}
              onpointerdown={(e) => start(e, i, 'move')}
              onpointermove={move}
              onpointerup={end}
              onpointercancel={end}
              onclick={(e) => e.stopPropagation()}
            ></div>
            {#if selected === i}
              <div
                class="resize"
                role="button"
                tabindex="-1"
                aria-label={t('editor.canvas.resize')}
                data-testid="overlay-resize"
                onpointerdown={(e) => start(e, i, 'resize')}
                onpointermove={move}
                onpointerup={end}
                onpointercancel={end}
                onclick={(e) => e.stopPropagation()}
              ></div>
            {/if}
          </div>
        {/each}
      </div>
    </div>
  </section>

  <aside class="right">
    {#if selected !== null && draft.items[selected]}
      {const index = $derived(selected)}
      {const item = $derived(draft.items[index])}
      <Inspector
        widget={item.widget}
        {actions}
        onchange={(changes) => edit(updateItemWidget(draft, index, changes))}
        onplace={() => {}}
        onremove={() => remove(index)}
        viewConditions={false}
      >
        {#snippet placement()}
          <fieldset class="overlay-item" data-testid="overlay-item">
            <legend>{t('overlayEditor.item')}</legend>
            <div class="box">
              {#each ['x', 'y', 'w', 'h'] as const as key (key)}
                <label>
                  <span>{t(`overlayEditor.box.${key}`)}</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={item[key]}
                    onchange={(e) => {
                      const n = number(e.currentTarget.value)
                      if (n !== undefined) edit(placeItem(draft, index, { x: item.x, y: item.y, w: item.w, h: item.h, [key]: n }, key === 'w' || key === 'h' ? 'resize' : 'move'))
                    }}
                  />
                </label>
              {/each}
            </div>
            <label class="range">
              <span>{t('overlayEditor.opacity')} <output>{Math.round(item.opacity * 100)} %</output></span>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={item.opacity}
                data-testid="overlay-opacity"
                oninput={(e) => edit(updateItem(draft, index, { opacity: Number(e.currentTarget.value) }))}
              />
            </label>
            <label class="range">
              <span>{t('overlayEditor.scale')} <output>{Math.round((item.scale ?? 1) * 100)} %</output></span>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.05"
                value={item.scale ?? 1}
                data-testid="overlay-scale"
                oninput={(e) => edit(updateItem(draft, index, { scale: Number(e.currentTarget.value) }))}
              />
            </label>
            <label class="field">
              <span>{t('overlayEditor.background')}</span>
              <select
                data-testid="overlay-item-background"
                value={item.background === undefined ? 'inherit' : item.background ? 'shown' : 'none'}
                onchange={(e) => {
                  const v = e.currentTarget.value
                  edit(updateItem(draft, index, { background: v === 'inherit' ? undefined : v === 'shown' }))
                }}
              >
                <option value="inherit">{t('overlayEditor.background.inherit', { value: t((draft.background ?? true) ? 'overlayEditor.background.shown' : 'overlayEditor.background.none') })}</option>
                <option value="shown">{t('overlayEditor.background.shown')}</option>
                <option value="none">{t('overlayEditor.background.none')}</option>
              </select>
            </label>
            <div class="contexts" role="group" aria-label={t('overlayEditor.show')}>
              <span>{t('overlayEditor.show')}</span>
              {#each VIEWS as view (view.id)}
                <label class="check">
                  <input type="checkbox" checked={item.show.includes(view.id)} onchange={(e) => toggleContext(index, view.id, e.currentTarget.checked)} />
                  <span>{view.label}</span>
                </label>
              {/each}
              <p class="hint">{t(item.show.length === 0 ? 'overlayEditor.show.always' : 'overlayEditor.show.only')}</p>
            </div>
            <button
              type="button"
              disabled={index === draft.items.length - 1}
              onclick={() => {
                const front = toFront(draft, index)
                edit(front.layout)
                selected = front.index
              }}>{t('overlayEditor.front')}</button
            >
          </fieldset>
        {/snippet}
      </Inspector>
    {:else}
      <h3>{t('overlayEditor.help.title')}</h3>
      <p class="hint">{t('overlayEditor.help')}</p>
      <ul class="list" data-testid="overlay-items">
        {#each draft.items as item, i (i)}
          <li>
            <button type="button" onclick={() => (selected = i)}>
              <span>{item.widget.title || item.widget.type}</span>
              <span class="meta">{item.show.length === 0 ? t('overlayEditor.show.alwaysShort') : item.show.map((v) => VIEWS.find((x) => x.id === v)?.label).join(', ')}</span>
            </button>
          </li>
        {:else}
          <li class="hint">{t('overlayEditor.empty')}</li>
        {/each}
      </ul>
    {/if}
  </aside>
</div>

<style>
  .editor {
    display: grid;
    grid-template-columns: 230px minmax(0, 1fr) 300px;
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

  .right {
    border-left-width: 1px;
  }

  .tabs {
    display: flex;
    gap: 4px;
  }

  .tabs a {
    flex: 1;
    padding: 6px 8px;
    border: 1px solid var(--sd-line);
    border-radius: 4px;
    color: var(--sd-label);
    font-size: 0.8rem;
    text-align: center;
    text-decoration: none;
  }

  .tabs a[aria-current='page'] {
    border-color: var(--sd-accent);
    color: var(--sd-fg);
    background: color-mix(in srgb, var(--sd-accent) 18%, transparent);
  }

  h3 {
    margin: 4px 0 0;
    color: var(--sd-label);
    font-size: 0.85rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .hint {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.78rem;
  }

  .switch,
  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--sd-fg);
    font-size: 0.85rem;
  }

  .switch input,
  .check input {
    width: 16px;
    height: 16px;
    padding: 0;
  }

  .buttons {
    display: flex;
    gap: 6px;
  }

  .result {
    margin: 0;
    color: var(--sd-ok);
    font-size: 0.82rem;
  }

  .key {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--sd-dim);
    font-size: 0.75rem;
  }

  .key button {
    justify-content: flex-start;
    font-family: var(--sd-mono, monospace);
  }

  .key button.capturing {
    border-color: var(--sd-warn);
    color: var(--sd-warn);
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

  .messages {
    padding: 6px 14px;
    border-bottom: 1px solid var(--sd-line);
    font-size: 0.8rem;
  }

  .messages p {
    margin: 2px 0;
  }

  .notice {
    color: var(--sd-ok);
  }

  .error {
    margin: 0;
    color: var(--sd-danger);
    font-size: 0.8rem;
  }

  /* The game's screen, 16:9, as large as the room allows. */
  .stage {
    flex: 1;
    min-height: 0;
    padding: 14px;
    container-type: size;
    display: grid;
    place-items: center;
  }

  .screen {
    position: relative;
    width: min(100cqw, 100cqh * 16 / 9);
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border: 1px solid var(--sd-line);
    border-radius: 4px;
    /* A neutral backdrop standing for the game: no game picture. */
    background:
      radial-gradient(ellipse at 35% 60%, #334455 0%, #1b2433 55%, #0b0f17 100%),
      #111;
    user-select: none;
  }

  .backdrop {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: rgb(255 255 255 / 25%);
    font-size: 0.9rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    pointer-events: none;
  }

  .item {
    position: absolute;
    display: flex;
  }

  .item.faint {
    opacity: 0.2;
  }

  .content {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    pointer-events: none;
    text-shadow:
      0 0 2px rgb(0 0 0 / 90%),
      0 1px 3px rgb(0 0 0 / 70%);
  }

  .zoom {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }

  .zoom > :global(*) {
    flex: 1;
    min-height: 0;
  }

  .frame {
    position: absolute;
    inset: 0;
    border: 1px dashed color-mix(in srgb, var(--sd-accent) 35%, transparent);
    border-radius: 4px;
    cursor: move;
    touch-action: none;
  }

  .item:hover .frame {
    border-color: color-mix(in srgb, var(--sd-accent) 70%, transparent);
  }

  .selected {
    z-index: 2;
  }

  .selected .frame {
    border: 2px solid var(--sd-accent);
    box-shadow: 0 0 12px color-mix(in srgb, var(--sd-accent) 40%, transparent);
  }

  .resize {
    position: absolute;
    right: -5px;
    bottom: -5px;
    width: 14px;
    height: 14px;
    border: 2px solid var(--sd-bg);
    border-radius: 3px;
    background: var(--sd-accent);
    cursor: nwse-resize;
    touch-action: none;
  }

  .overlay-item {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 8px 10px 10px;
    border: 1px solid var(--sd-line);
    border-radius: 6px;
  }

  .overlay-item legend {
    padding: 0 4px;
    color: var(--sd-dim);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .box {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .box label,
  .range,
  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--sd-dim);
    font-size: 0.75rem;
  }

  .box input {
    width: 100%;
  }

  .range input {
    height: auto;
    padding: 0;
  }

  .contexts {
    display: flex;
    flex-direction: column;
    gap: 4px;
    color: var(--sd-dim);
    font-size: 0.75rem;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .list button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    height: auto;
    padding: 6px 10px;
    text-align: left;
  }

  .meta {
    color: var(--sd-muted);
    font-size: 0.72rem;
  }

  input,
  select {
    height: 30px;
    padding: 0 8px;
    border: 1px solid var(--sd-line);
    border-radius: 4px;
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
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control, 4px);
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
</style>
