<script lang="ts">
  import type { BridgeClient } from '../lib/bridge.svelte'
  import Canvas from '../lib/editor/Canvas.svelte'
  import Inspector from '../lib/editor/Inspector.svelte'
  import {
    PRESETS,
    PRESET_GROUPS,
    addWidget,
    blankScreen,
    duplicate,
    moveTo,
    place,
    removeWidget,
    resizeGrid,
    updateWidget,
  } from '../lib/editor/model'
  import type { ScreenLibrary } from '../lib/screens/library.svelte'
  import { parseScreen, type Screen } from '../lib/screens/schema'
  import { MAX_FILE_BYTES, exportName, exportScreen, importScreen } from '../lib/screens/transfer'
  import { DEFAULT_THEME, THEME_VARIABLES, type ThemeColor } from '../lib/theme'
  import Icon from '../lib/ui/Icon.svelte'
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
  let notice = $state<string | null>(null)

  const readOnly = $derived(library.isDefault(draft.id))
  const dirty = $derived(JSON.stringify(draft) !== saved)
  const check = $derived(parseScreen($state.snapshot(draft)))
  const errors = $derived(check.ok ? [] : check.errors)
  const actions = $derived(bridge.status?.actions ?? [])
  const takenIds = $derived([...library.screens.map((s) => s.id), draft.id])

  function open(screen: Screen) {
    if (dirty && !confirm('Abandonner les modifications non enregistrées ?')) return
    draft = structuredClone($state.snapshot(screen))
    saved = JSON.stringify(screen)
    selected = null
    messages = []
    notice = null
  }

  /** Applies a change. On a default screen, the change goes to a personal copy, made there and then. */
  function edit(next: Screen) {
    if (next === draft) return
    if (readOnly) {
      draft = duplicate(next, takenIds)
      saved = ''
      notice = 'Copie personnelle créée : enregistrez-la pour qu\u2019elle remplace l\u2019écran par défaut dans sa vue.'
      return
    }
    draft = next
    notice = null
  }

  async function save() {
    if (readOnly || errors.length > 0) return
    messages = await library.save(draft)
    if (messages.length === 0) {
      saved = JSON.stringify(draft)
      notice = 'Écran enregistré.'
    }
  }

  async function remove() {
    if (!library.isUser(draft.id)) return
    const restores = library.defaults.some((d) => d.id === draft.id)
    const question = restores ? `Rétablir l'écran par défaut « ${draft.name} » ?` : `Supprimer l'écran « ${draft.name} » ?`
    if (!confirm(question)) return
    messages = await library.remove(draft.id)
    if (messages.length === 0) {
      const next = library.screens.find((s) => s.id === draft.id) ?? library.screens[0]
      saved = JSON.stringify(draft) // no prompt for the screen just deleted
      open(next)
      notice = restores ? 'Écran par défaut rétabli.' : 'Écran supprimé.'
    }
  }

  function customise() {
    open(duplicate(draft, takenIds))
    saved = ''
    notice = 'Copie créée : enregistrez-la pour qu\u2019elle remplace l\u2019écran par défaut dans sa vue.'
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
    notice = `Écran exporté : ${exportName(draft)}`
  }

  /** Reads a `.json` file into the editor, unsaved: it never replaces a screen by itself. */
  async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      messages = [`Import refusé : fichier trop gros (${MAX_FILE_BYTES / 1024} Kio au plus)`]
      return
    }
    const result = importScreen(await file.text(), takenIds)
    if (!result.ok) {
      messages = [`Import refusé : « ${file.name} » n’est pas un écran valide.`, ...result.errors]
      notice = null
      return
    }
    open(result.screen)
    saved = ''
    notice = [
      `Écran « ${result.screen.name} » importé : vérifiez-le puis enregistrez-le.`,
      result.renamed ? `Identifiant déjà pris, devenu « ${result.screen.id} ».` : '',
      result.migrated ? 'Converti depuis une version plus ancienne du format.' : '',
    ]
      .filter(Boolean)
      .join(' ')
  }

  function add(type: Screen['widgets'][number]['type']) {
    const result = addWidget(draft, type)
    if (!result) {
      notice = 'Plus de place libre : agrandissez la grille ou libérez des cases.'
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

  const COLOR_NAMES: Record<ThemeColor, string> = {
    accent: 'Accent',
    ok: 'Normal',
    warning: 'Alerte',
    danger: 'Danger',
    critical: 'Critique',
    background: 'Fond',
    glow: 'Halo du fond',
    panel: 'Panneau (haut)',
    panelBottom: 'Panneau (bas)',
    line: 'Bordures',
    text: 'Texte',
    label: 'Libellés',
    dim: 'Texte atténué',
  }

  /** `<input type="color">` takes #rrggbb only. */
  function sixDigits(color: string): string {
    if (/^#[0-9a-f]{3}$/i.test(color)) return `#${[...color.slice(1)].map((c) => c + c).join('')}`
    return color.slice(0, 7)
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return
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
    <h3>Écrans</h3>
    <ul class="screens" data-testid="screen-list">
      {#each library.screens as screen (screen.id)}
        <li>
          <button type="button" class={{ current: screen.id === draft.id }} onclick={() => open(screen)}>
            <span class="name">{screen.name}</span>
            <span class="meta">
              {VIEWS.find((v) => v.id === screen.view)?.label ?? 'sans vue'} ·
              {library.isDefault(screen.id) ? 'par défaut' : 'personnel'}
            </span>
          </button>
        </li>
      {/each}
    </ul>
    {#if library.broken.length > 0}
      <div class="broken" role="alert">
        {#each library.broken as screen (screen.name)}
          <p><strong>{screen.name}</strong> ignoré : {screen.errors[0]}</p>
        {/each}
      </div>
    {/if}
    <div class="buttons">
      <button type="button" onclick={create}>Nouveau</button>
      <button type="button" onclick={customise}>Dupliquer</button>
    </div>
    <div class="buttons">
      <button type="button" disabled={errors.length > 0} title="Télécharger cet écran en .json" onclick={exportCurrent}>Exporter</button>
      <label class="button" title="Ouvrir un écran .json">
        Importer
        <input type="file" accept=".json,application/json" data-testid="import" onchange={importFile} />
      </label>
    </div>

    <h3>Ajouter un widget</h3>
    {#each PRESET_GROUPS as group (group)}
      <p class="group">{group}</p>
      <div class="palette">
        {#each PRESETS.filter((p) => p.group === group) as preset (preset.type)}
          <button type="button" title="Ajouter : {preset.label}" onclick={() => add(preset.type)}>
            <Icon name={preset.icon} size={14} />
            {preset.label}
          </button>
        {/each}
      </div>
    {/each}
  </aside>

  <section class="center">
    <div class="toolbar">
      <label>
        <span>Nom</span>
        <input type="text" maxlength="40" value={draft.name} disabled={readOnly} oninput={(e) => edit({ ...draft, name: e.currentTarget.value })} />
      </label>
      <label>
        <span>Vue</span>
        <select
          value={draft.view ?? ''}
          disabled={readOnly}
          onchange={(e) => edit({ ...draft, view: (e.currentTarget.value || undefined) as ViewId | undefined })}
        >
          <option value="">Aucune</option>
          {#each VIEWS as view (view.id)}<option value={view.id}>{view.label}</option>{/each}
        </select>
      </label>
      <label class="small">
        <span>Colonnes</span>
        <input type="number" min="1" max="24" value={draft.grid.columns} disabled={readOnly} onchange={(e) => edit(resizeGrid(draft, Number(e.currentTarget.value), draft.grid.rows))} />
      </label>
      <label class="small">
        <span>Lignes</span>
        <input type="number" min="1" max="24" value={draft.grid.rows} disabled={readOnly} onchange={(e) => edit(resizeGrid(draft, draft.grid.columns, Number(e.currentTarget.value)))} />
      </label>
      <span class="spacer"></span>
      {#if readOnly}
        <span class="status">Écran par défaut : une modification crée une copie personnelle</span>
        <button type="button" class="primary" onclick={customise}>Personnaliser</button>
      {:else}
        <span class="status" data-state={errors.length > 0 ? 'error' : dirty ? 'dirty' : 'saved'} role="status">
          {errors.length > 0 ? `${errors.length} erreur(s)` : dirty ? 'Modifié' : 'Enregistré'}
        </span>
        {#if library.isUser(draft.id)}
          <button type="button" onclick={remove}>{library.defaults.some((d) => d.id === draft.id) ? 'Rétablir le défaut' : 'Supprimer'}</button>
        {/if}
        <button type="button" disabled={!dirty} onclick={() => (saved ? open(JSON.parse(saved) as Screen) : undefined)}>Annuler</button>
        <button type="button" class="primary" disabled={!dirty || errors.length > 0} onclick={save}>Enregistrer</button>
      {/if}
    </div>
    {#if library.error || notice || messages.length > 0 || errors.length > 0}
      <div class="messages" role="alert">
        {#if library.error}<p class="error">{library.error}</p>{/if}
        {#if notice}<p class="notice">{notice}</p>{/if}
        {#each [...messages, ...errors] as message (message)}<p class="error">{message}</p>{/each}
      </div>
    {/if}
    <div class="stage">
      <Canvas
        screen={draft}
        fields={bridge.fields}
        {selected}
        onselect={(i) => (selected = i)}
        onedit={edit}
      />
    </div>
  </section>

  <aside class="right">
    {#if selected !== null && draft.widgets[selected]}
      <Inspector
        widget={draft.widgets[selected]}
        {actions}
        onchange={(changes) => selected !== null && edit(updateWidget(draft, selected, changes))}
        onplace={(box) => selected !== null && edit(place(draft, selected, box))}
        onremove={() => {
          if (selected !== null) edit(removeWidget(draft, selected))
          selected = null
        }}
      />
    {:else}
      <h3>Thème de l'écran</h3>
      <p class="hint">Cliquez un widget pour le régler. Glissez-le pour le déplacer, tirez son coin pour le redimensionner (flèches et Maj + flèches au clavier).</p>
      <div class="colors">
        {#each Object.keys(THEME_VARIABLES) as ThemeColor[] as color (color)}
          <label>
            <input
              type="color"
              disabled={readOnly}
              value={sixDigits(draft.theme?.[color] ?? DEFAULT_THEME[color])}
              oninput={(e) => setTheme(color, e.currentTarget.value)}
            />
            <span>{COLOR_NAMES[color]}</span>
            {#if draft.theme?.[color]}
              <button type="button" class="reset" disabled={readOnly} title="Couleur par défaut" onclick={() => setTheme(color, undefined)}>×</button>
            {/if}
          </label>
        {/each}
      </div>
      {#if draft.theme && !readOnly}
        <button type="button" onclick={() => edit({ ...draft, theme: undefined })}>Thème par défaut</button>
      {/if}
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
    color: var(--sd-danger);
  }

  .stage {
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

  button.reset {
    width: 24px;
    height: 24px;
    padding: 0;
  }
</style>
