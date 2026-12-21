<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { FieldDef } from '../catalog'
  import { widgetKeys, type Widget } from '../screens/schema'
  import { t, type Key } from '../i18n/index.svelte'
  import { ICON_NAMES } from '../ui/icons'
  import FieldSelect from './FieldSelect.svelte'
  import { presetLabel } from './model'
  import { DEFAULT_SESSION_ENTRIES, SESSION_ENTRIES, type SessionEntry } from '../session'
  import { CONDITIONS, type Condition } from '../screens/when'
  import { VIEWS } from '../views.svelte'

  /** The settings of the selected widget, by what its type accepts. */
  interface Props {
    widget: Widget
    /** Game actions the bridge knows, offered for action buttons. */
    actions: readonly string[]
    onchange: (changes: Record<string, unknown>) => void
    onplace: (box: { x: number; y: number; w: number; h: number }) => void
    onremove: () => void
    /** Shown in place of the grid position (the overlay places its widgets in % of the screen). */
    placement?: Snippet
    /** Offer the contexts as conditions (the overlay has its own context choice). */
    viewConditions?: boolean
  }

  let { widget, actions, onchange, onplace, onremove, placement, viewConditions = true }: Props = $props()

  const keys = $derived(new Set(widgetKeys(widget.type)))
  // Settings read through a loose view: the inspector only shows what the type accepts.
  const w = $derived(widget as unknown as Record<string, unknown>)

  // Labels are text keys, shown with `t()` so they follow the language.
  const TONES: [string, Key][] = [
    ['', 'editor.inspector.tone.default'],
    ['accent', 'editor.inspector.tone.accent'],
    ['ok', 'editor.inspector.tone.ok'],
    ['warn', 'editor.inspector.tone.warn'],
    ['danger', 'editor.inspector.tone.danger'],
  ]
  const CHOICES: Record<string, { label: Key; options: [string, Key][] }> = {
    orientation: {
      label: 'editor.inspector.choice.orientation',
      options: [
        ['', 'editor.inspector.horizontal'],
        ['vertical', 'editor.inspector.vertical'],
      ],
    },
    side: {
      label: 'editor.inspector.choice.side',
      options: [
        ['', 'editor.inspector.left'],
        ['right', 'editor.inspector.right'],
      ],
    },
    preset: {
      label: 'editor.inspector.choice.preset',
      options: [
        ['', 'editor.inspector.alarms'],
        ['power', 'editor.inspector.powerLamps'],
      ],
    },
    color: { label: 'editor.inspector.choice.color', options: TONES },
    direction: {
      label: 'editor.inspector.choice.direction',
      options: [
        ['', 'editor.inspector.horizontal'],
        ['vertical', 'editor.inspector.vertical'],
      ],
    },
  }
  const NUMBERS: Record<string, { label: Key; int?: boolean; min?: number; max?: number }> = {
    min: { label: 'editor.inspector.number.min' },
    max: { label: 'editor.inspector.number.max' },
    precision: { label: 'editor.inspector.number.precision', int: true, min: 0, max: 4 },
    window: { label: 'editor.inspector.number.window', int: true, min: 5, max: 600 },
    columns: { label: 'editor.inspector.number.columns', int: true, min: 1, max: 10 },
    majorEvery: { label: 'editor.inspector.number.majorEvery', int: true, min: 1, max: 20 },
    step: { label: 'editor.inspector.number.step' },
    span: { label: 'editor.inspector.number.span' },
    range: { label: 'editor.inspector.number.range' },
  }
  const PLACE: [string, Key][] = [
    ['x', 'editor.inspector.column'],
    ['y', 'editor.inspector.row'],
    ['w', 'editor.inspector.width'],
    ['h', 'editor.inspector.height'],
  ]
  const LEVELS: ['warning' | 'danger' | 'critical', Key][] = [
    ['warning', 'editor.inspector.level.warning'],
    ['danger', 'editor.inspector.level.danger'],
    ['critical', 'editor.inspector.level.critical'],
  ]
  const SIDES: ['low' | 'high', Key][] = [
    ['low', 'editor.inspector.low'],
    ['high', 'editor.inspector.high'],
  ]
  const numeric = (def: FieldDef) => def.shape === 'number' || def.shape === 'gauge' || def.kind === 'count'
  const switchable = (def: FieldDef) => def.access.kind === 'toggle' || def.access.kind === 'cycle'

  function num(value: string, int = false): number | undefined {
    if (value.trim() === '') return undefined
    const n = Number(value)
    if (!Number.isFinite(n)) return undefined
    return int ? Math.round(n) : n
  }

  type Limits = { warning?: number; danger?: number; critical?: number }
  function setLimit(side: 'low' | 'high', level: keyof Limits, value: string) {
    const limits: Limits = { ...((w[side] as Limits | undefined) ?? {}) }
    const n = num(value)
    if (n === undefined) delete limits[level]
    else limits[level] = n
    onchange({ [side]: Object.keys(limits).length > 0 ? limits : undefined })
  }

  type Item = { field: string; label?: string; min?: number; max?: number }
  const items = $derived((w.items as Item[] | undefined) ?? [])
  function setItem(index: number, changes: Partial<Item>) {
    onchange({
      items: items.map((item, i) => {
        if (i !== index) return item
        const next: Record<string, unknown> = { ...item, ...changes }
        for (const [k, v] of Object.entries(changes)) if (v === undefined || v === '') delete next[k]
        return next
      }),
    })
  }

  type Button = { action: string; label: string; tone?: string; lit?: unknown }
  const buttons = $derived((w.buttons as Button[] | undefined) ?? [])
  function setButton(index: number, changes: Partial<Button>) {
    onchange({
      buttons: buttons.map((button, i) => {
        if (i !== index) return button
        const next: Record<string, unknown> = { ...button, ...changes }
        if (!next.tone) delete next.tone
        return next
      }),
    })
  }

  const switches = $derived((w.fields as string[] | undefined) ?? [])

  // Several data in one widget: its own field first (top-level keys), then `more`.
  type Row = Record<string, unknown> & { field: string }
  const rowKeys = $derived(widget.type === 'curve' ? ['field', 'label', 'color'] : ['field', 'label', 'min', 'max', 'low', 'high'])
  const maxRows = $derived(widget.type === 'curve' ? 4 : 6)
  const rows = $derived<Row[]>([
    Object.fromEntries(rowKeys.filter((k) => w[k] !== undefined).map((k) => [k, w[k]])) as Row,
    ...((w.more as Row[] | undefined) ?? []),
  ])
  function setRows(next: Row[]) {
    const [first, ...rest] = next
    const changes: Record<string, unknown> = {}
    for (const key of rowKeys) changes[key] = first?.[key]
    changes.more = rest.length > 0 ? rest.map((row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined && v !== ''))) : undefined
    onchange(changes)
  }
  function setRow(index: number, changes: Record<string, unknown>) {
    setRows(rows.map((row, i) => (i === index ? ({ ...row, ...changes } as Row) : row)))
  }
  function moveRow(index: number, by: -1 | 1) {
    const j = index + by
    if (j < 0 || j >= rows.length) return
    const next = [...rows]
    ;[next[index], next[j]] = [next[j]!, next[index]!]
    setRows(next)
  }
  const dataFilter = $derived(widget.type === 'readout' ? () => true : numeric)

  // When the widget shows: none ticked = always.
  const when = $derived((widget.when ?? []) as Condition[])
  const conditionRows = $derived(viewConditions ? CONDITIONS : (['quantum'] as const))
  const conditionName = (c: Condition) => (c === 'quantum' ? t('when.quantum') : (VIEWS.find((v) => v.id === c)?.label ?? c))
  function setCondition(condition: Condition, on: boolean) {
    const next = on ? [...when, condition] : when.filter((c) => c !== condition)
    onchange({ when: next.length > 0 ? CONDITIONS.filter((c) => next.includes(c)) : undefined })
  }

  // The Session widget: what it shows, in its order, then what it could show.
  const ENTRY_LABELS: Record<SessionEntry, Key> = {
    shard: 'fields.shard',
    localTime: 'fields.localTime',
    universeTime: 'fields.universeTime',
    ping: 'editor.inspector.session.ping',
    fps: 'editor.inspector.session.fps',
    serverFps: 'session.serverFps',
    vram: 'session.vram',
  }
  const entries = $derived((w.entries as SessionEntry[] | undefined) ?? [...DEFAULT_SESSION_ENTRIES])
  const entryRows = $derived([...entries, ...SESSION_ENTRIES.filter((e) => !entries.includes(e))])
  function setEntries(next: SessionEntry[]) {
    const same = next.length === DEFAULT_SESSION_ENTRIES.length && next.every((e, i) => e === DEFAULT_SESSION_ENTRIES[i])
    onchange({ entries: same ? undefined : next })
  }
  function moveEntry(entry: SessionEntry, by: -1 | 1) {
    const i = entries.indexOf(entry)
    const j = i + by
    if (i < 0 || j < 0 || j >= entries.length) return
    const next = [...entries]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setEntries(next)
  }
</script>

<section class="inspector" aria-label={t('editor.inspector')}>
  <header>
    <h3>{presetLabel(widget.type)}</h3>
    <button type="button" class="danger" onclick={onremove} title={t('editor.inspector.delete.title')}>{t('editor.delete')}</button>
  </header>

  {#if placement}
    {@render placement()}
  {:else}
    <fieldset class="place">
      <legend>{t('editor.inspector.position')}</legend>
      {#each PLACE as [key, label] (key)}
        <label>
          <span>{t(label)}</span>
          <input
            type="number"
            min={key === 'w' || key === 'h' ? 1 : 0}
            value={(key === 'x' || key === 'y' ? 1 : 0) + Number(w[key])}
            onchange={(e) => {
              const n = num(e.currentTarget.value, true)
              if (n === undefined) return
              onplace({ x: widget.x, y: widget.y, w: widget.w, h: widget.h, [key]: key === 'x' || key === 'y' ? n - 1 : n })
            }}
          />
        </label>
      {/each}
    </fieldset>
  {/if}

  <fieldset>
    <legend>{t('editor.inspector.panel')}</legend>
    <label class="row">
      <span>{t('editor.inspector.title')}</span>
      <input type="text" maxlength="40" value={widget.title ?? ''} placeholder={t('editor.inspector.noPanel')} oninput={(e) => onchange({ title: e.currentTarget.value })} />
    </label>
    {#if widget.title}
      <label class="check">
        <input type="checkbox" data-testid="hide-header" checked={widget.hideHeader ?? false} onchange={(e) => onchange({ hideHeader: e.currentTarget.checked || undefined })} />
        {t('editor.inspector.hideHeader')}
      </label>
      <label class="row">
        <span>{t('editor.inspector.color')}</span>
        <select value={widget.tone ?? ''} onchange={(e) => onchange({ tone: e.currentTarget.value })}>
          {#each TONES as [value, label] (value)}<option {value}>{t(label)}</option>{/each}
        </select>
      </label>
      <label class="row">
        <span>{t('editor.inspector.icon')}</span>
        <select value={widget.icon ?? ''} onchange={(e) => onchange({ icon: e.currentTarget.value })}>
          <option value="">—</option>
          {#each ICON_NAMES as name (name)}<option value={name}>{name}</option>{/each}
        </select>
      </label>
    {/if}
  </fieldset>

  {#if keys.has('field') || keys.has('label') || keys.has('symbol') || keys.has('size') || Object.keys(NUMBERS).some((k) => keys.has(k)) || Object.keys(CHOICES).some((k) => keys.has(k))}
    <fieldset>
      <legend>{t('editor.inspector.data')}</legend>
      {#if keys.has('field') && !keys.has('more')}
        <FieldSelect
          value={w.field as string | undefined}
          optional={widget.type === 'compass' || widget.type === 'vario'}
          filter={widget.type === 'readout' ? () => true : numeric}
          onchange={(field) => onchange({ field })}
        />
      {/if}
      {#if keys.has('label')}
        <label class="row">
          <span>{t('editor.inspector.label')}</span>
          <input type="text" maxlength="40" value={(w.label as string | undefined) ?? ''} placeholder={t('editor.inspector.label.placeholder')} oninput={(e) => onchange({ label: e.currentTarget.value })} />
        </label>
      {/if}
      {#if keys.has('symbol')}
        <label class="row">
          <span>{t('editor.inspector.symbol')}</span>
          <select value={(w.symbol as string | undefined) ?? ''} onchange={(e) => onchange({ symbol: e.currentTarget.value })}>
            <option value="">—</option>
            {#each ICON_NAMES as name (name)}<option value={name}>{name}</option>{/each}
          </select>
        </label>
      {/if}
      {#if keys.has('size') && widget.type === 'readout'}
        <label class="row">
          <span>{t('editor.inspector.size')}</span>
          <select value={(w.size as string | undefined) ?? ''} onchange={(e) => onchange({ size: e.currentTarget.value })}>
            <option value="">{t('editor.inspector.size.md')}</option>
            <option value="sm">{t('editor.inspector.size.sm')}</option>
            <option value="lg">{t('editor.inspector.size.lg')}</option>
          </select>
        </label>
      {:else if keys.has('size')}
        <label class="row">
          <span>{t('editor.inspector.diameter')}</span>
          <input type="number" min="48" max="320" value={(w.size as number | undefined) ?? ''} onchange={(e) => onchange({ size: num(e.currentTarget.value, true) })} />
        </label>
      {/if}
      {#each Object.entries(CHOICES) as [key, choice] (key)}
        {#if keys.has(key)}
          <label class="row">
            <span>{t(choice.label)}</span>
            <select value={(w[key] as string | undefined) ?? ''} onchange={(e) => onchange({ [key]: e.currentTarget.value })}>
              {#each choice.options as [value, label] (value)}<option {value}>{t(label)}</option>{/each}
            </select>
          </label>
        {/if}
      {/each}
      {#each Object.entries(NUMBERS) as [key, spec] (key)}
        {#if keys.has(key)}
          <label class="row">
            <span>{t(spec.label)}</span>
            <input
              type="number"
              min={spec.min}
              max={spec.max}
              step={spec.int ? 1 : 'any'}
              value={(w[key] as number | undefined) ?? ''}
              placeholder={t('editor.inspector.auto')}
              onchange={(e) => onchange({ [key]: num(e.currentTarget.value, spec.int) })}
            />
          </label>
        {/if}
      {/each}
    </fieldset>
  {/if}

  {#if keys.has('low') || keys.has('high')}
    <fieldset class="limits">
      <legend>{t('editor.inspector.limits')}</legend>
      <div class="grid">
        <span></span>{#each LEVELS as [level, name] (level)}<span>{t(name)}</span>{/each}
        {#each SIDES as [side, label] (side)}
          <span>{t(label)}</span>
          {#each LEVELS as [level, name] (level)}
            <input
              type="number"
              step="any"
              aria-label="{t(label)} {t(name)}"
              value={(w[side] as Limits | undefined)?.[level] ?? ''}
              placeholder="—"
              onchange={(e) => setLimit(side, level, e.currentTarget.value)}
            />
          {/each}
        {/each}
      </div>
      <p class="hint">{t('editor.inspector.limits.hint')}</p>
    </fieldset>
  {/if}

  {#if keys.has('more')}
    <fieldset data-testid="more-data">
      <legend>{t('editor.inspector.more')}</legend>
      <p class="hint">{t(widget.type === 'curve' ? 'editor.inspector.more.hintCurve' : 'editor.inspector.more.hint')}</p>
      {#each rows as row, i (i)}
        <div class="item" data-testid="data-row">
          <FieldSelect label={t('editor.inspector.fieldN', { n: i + 1 })} value={row.field} filter={dataFilter} onchange={(field) => field && setRow(i, { field })} />
          {#if i > 0}
            <label class="row">
              <span>{t('editor.inspector.label')}</span>
              <input type="text" maxlength="40" value={(row.label as string | undefined) ?? ''} placeholder={t('editor.inspector.label.placeholder')} oninput={(e) => setRow(i, { label: e.currentTarget.value || undefined })} />
            </label>
          {/if}
          {#if rows.length > 1}
            <div class="buttons">
              <button type="button" class="small" disabled={i === 0} onclick={() => moveRow(i, -1)} aria-label={t('editor.inspector.more.up', { n: i + 1 })}>↑</button>
              <button type="button" class="small" disabled={i === rows.length - 1} onclick={() => moveRow(i, 1)} aria-label={t('editor.inspector.more.down', { n: i + 1 })}>↓</button>
              <button type="button" class="small" onclick={() => setRows(rows.filter((_, j) => j !== i))}>{t('editor.inspector.remove')}</button>
            </div>
          {/if}
        </div>
      {/each}
      {#if rows.length < maxRows}
        <button type="button" class="small" data-testid="add-data" onclick={() => setRows([...rows, { field: rows[0]!.field }])}>{t('editor.inspector.more.add')}</button>
      {/if}
    </fieldset>
  {/if}

  {#if keys.has('items')}
    <fieldset>
      <legend>{t('editor.inspector.tiles')}</legend>
      {#each items as item, i (i)}
        <div class="item">
          <FieldSelect label={t('editor.inspector.fieldN', { n: i + 1 })} value={item.field} filter={numeric} onchange={(field) => field && setItem(i, { field })} />
          <label class="row">
            <span>{t('editor.inspector.label')}</span>
            <input type="text" maxlength="40" value={item.label ?? ''} oninput={(e) => setItem(i, { label: e.currentTarget.value })} />
          </label>
          {#if items.length > 1}<button type="button" class="small" onclick={() => onchange({ items: items.filter((_, j) => j !== i) })}>{t('editor.inspector.remove')}</button>{/if}
        </div>
      {/each}
      {#if items.length < 6}<button type="button" class="small" onclick={() => onchange({ items: [...items, { field: 'health' }] })}>{t('editor.inspector.addTile')}</button>{/if}
    </fieldset>
  {/if}

  {#if keys.has('buttons')}
    <fieldset>
      <legend>{t('editor.inspector.buttons')}</legend>
      <datalist id="sd-actions">
        {#each actions as action (action)}<option value={action}></option>{/each}
      </datalist>
      {#each buttons as button, i (i)}
        <div class="item">
          <label class="row">
            <span>{t('editor.inspector.action')}</span>
            <input type="text" list="sd-actions" value={button.action} spellcheck="false" onchange={(e) => setButton(i, { action: e.currentTarget.value.trim() })} />
          </label>
          <label class="row">
            <span>{t('editor.inspector.label')}</span>
            <input type="text" maxlength="40" value={button.label} oninput={(e) => setButton(i, { label: e.currentTarget.value })} />
          </label>
          <label class="row">
            <span>{t('editor.inspector.color')}</span>
            <select value={button.tone ?? ''} onchange={(e) => setButton(i, { tone: e.currentTarget.value })}>
              <option value="">{t('editor.inspector.tone.normal')}</option>
              <option value="accent">{t('editor.inspector.tone.accent')}</option>
              <option value="warn">{t('editor.inspector.tone.alert')}</option>
              <option value="danger">{t('editor.inspector.tone.dangerShort')}</option>
            </select>
          </label>
          {#if buttons.length > 1}<button type="button" class="small" onclick={() => onchange({ buttons: buttons.filter((_, j) => j !== i) })}>{t('editor.inspector.remove')}</button>{/if}
        </div>
      {/each}
      {#if buttons.length < 16}
        <button type="button" class="small" onclick={() => onchange({ buttons: [...buttons, { action: actions[0] ?? 'v_atc_request', label: t('editor.inspector.action') }] })}>{t('editor.inspector.addButton')}</button>
      {/if}
    </fieldset>
  {/if}

  <fieldset data-testid="widget-when">
    <legend>{t('editor.inspector.when')}</legend>
    <p class="hint">{t(viewConditions ? 'editor.inspector.when.hint' : 'editor.inspector.when.hintOverlay')}</p>
    {#each conditionRows as condition (condition)}
      <label class="check">
        <input type="checkbox" checked={when.includes(condition)} onchange={(e) => setCondition(condition, e.currentTarget.checked)} />
        {conditionName(condition)}
      </label>
    {/each}
  </fieldset>

  {#if widget.type === 'session'}
    <fieldset data-testid="session-entries">
      <legend>{t('editor.inspector.session')}</legend>
      <p class="hint">{t('editor.inspector.session.hint')}</p>
      {#each entryRows as entry (entry)}
        {const shown = $derived(entries.includes(entry))}
        <div class="entry">
          <label class="check">
            <input
              type="checkbox"
              checked={shown}
              disabled={shown && entries.length === 1}
              onchange={(e) => setEntries(e.currentTarget.checked ? [...entries, entry] : entries.filter((x) => x !== entry))}
            />
            {t(ENTRY_LABELS[entry])}
          </label>
          {#if shown}
            <button type="button" class="small" disabled={entries.indexOf(entry) === 0} onclick={() => moveEntry(entry, -1)} aria-label={t('editor.inspector.session.up', { name: t(ENTRY_LABELS[entry]) })}>↑</button>
            <button type="button" class="small" disabled={entries.indexOf(entry) === entries.length - 1} onclick={() => moveEntry(entry, 1)} aria-label={t('editor.inspector.session.down', { name: t(ENTRY_LABELS[entry]) })}>↓</button>
          {/if}
        </div>
      {/each}
    </fieldset>
  {/if}

  {#if widget.type === 'switches'}
    <fieldset>
      <legend>{t('editor.inspector.switches')}</legend>
      {#each switches as field, i (i)}
        <div class="line">
          <FieldSelect label={t('editor.inspector.switchN', { n: i + 1 })} value={field} filter={switchable} onchange={(next) => next && onchange({ fields: switches.map((f, j) => (j === i ? next : f)) })} />
          {#if switches.length > 1}<button type="button" class="small" onclick={() => onchange({ fields: switches.filter((_, j) => j !== i) })}>×</button>{/if}
        </div>
      {/each}
      {#if switches.length < 16}<button type="button" class="small" onclick={() => onchange({ fields: [...switches, 'lights'] })}>{t('editor.inspector.addSwitch')}</button>{/if}
    </fieldset>
  {/if}
</section>

<style>
  .inspector {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  h3 {
    margin: 0;
    color: var(--sd-label);
    font-size: 0.95rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  fieldset {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 8px 10px 10px;
    border: 1px solid var(--sd-line);
    border-radius: 6px;
  }

  legend {
    padding: 0 4px;
    color: var(--sd-dim);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .place {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .place input {
    width: 100%;
  }

  .place label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 0.75rem;
    color: var(--sd-dim);
  }

  :global(.inspector .row) {
    display: grid;
    grid-template-columns: 92px 1fr;
    align-items: center;
    gap: 6px;
    font-size: 0.8rem;
    color: var(--sd-dim);
  }

  .limits .grid {
    display: grid;
    grid-template-columns: 56px repeat(3, 1fr);
    gap: 4px;
    align-items: center;
    font-size: 0.75rem;
    color: var(--sd-dim);
  }

  .hint {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.72rem;
  }

  .item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-bottom: 6px;
    border-bottom: 1px dashed var(--sd-line);
  }

  .entry {
    display: grid;
    grid-template-columns: 1fr 28px 28px;
    align-items: center;
    gap: 4px;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.82rem;
  }

  :global(.inspector) .check input {
    height: auto;
  }

  .buttons {
    display: flex;
    gap: 4px;
  }

  .line {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px;
  }

  :global(.inspector input),
  :global(.inspector select) {
    min-width: 0;
    height: 28px;
    padding: 0 6px;
    border: 1px solid var(--sd-line);
    border-radius: 4px;
    background: var(--sd-control, #0a1626);
    color: var(--sd-fg);
    font: inherit;
    font-size: 0.82rem;
  }

  button {
    height: 30px;
    padding: 0 12px;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control, 4px);
    background: var(--sd-control, #0a1626);
    color: var(--sd-label);
    font: inherit;
    font-size: 0.8rem;
    letter-spacing: 0.04em;
    cursor: pointer;
  }

  button.small {
    align-self: flex-start;
    height: 26px;
    font-size: 0.75rem;
  }

  button.danger {
    border-color: color-mix(in srgb, var(--sd-danger) 60%, var(--sd-line));
    color: var(--sd-danger);
  }
</style>
