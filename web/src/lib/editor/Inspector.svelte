<script lang="ts">
  import type { FieldDef } from '../catalog'
  import { widgetKeys, type Widget } from '../screens/schema'
  import { ICON_NAMES } from '../ui/icons'
  import FieldSelect from './FieldSelect.svelte'
  import { presetOf } from './model'

  /** The settings of the selected widget, by what its type accepts. */
  interface Props {
    widget: Widget
    /** Game actions the bridge knows, offered for action buttons. */
    actions: readonly string[]
    onchange: (changes: Record<string, unknown>) => void
    onplace: (box: { x: number; y: number; w: number; h: number }) => void
    onremove: () => void
  }

  let { widget, actions, onchange, onplace, onremove }: Props = $props()

  const keys = $derived(new Set(widgetKeys(widget.type)))
  // Settings read through a loose view: the inspector only shows what the type accepts.
  const w = $derived(widget as unknown as Record<string, unknown>)

  const TONES = [
    ['', 'Par défaut'],
    ['accent', 'Accent'],
    ['ok', 'Normal (vert)'],
    ['warn', 'Alerte (orange)'],
    ['danger', 'Danger (rouge)'],
  ]
  const CHOICES: Record<string, [string, string][]> = {
    orientation: [
      ['', 'Horizontale'],
      ['vertical', 'Verticale'],
    ],
    side: [
      ['', 'Gauche'],
      ['right', 'Droite'],
    ],
    preset: [
      ['', 'Alarmes'],
      ['power', 'Alimentation'],
    ],
    color: TONES as [string, string][],
  }
  const NUMBERS: Record<string, { label: string; int?: boolean; min?: number; max?: number }> = {
    min: { label: 'Minimum' },
    max: { label: 'Maximum' },
    precision: { label: 'Décimales', int: true, min: 0, max: 4 },
    window: { label: 'Durée affichée (s)', int: true, min: 5, max: 600 },
    columns: { label: 'Colonnes', int: true, min: 1, max: 10 },
    majorEvery: { label: 'Graduation principale toutes les', int: true, min: 1, max: 20 },
    step: { label: 'Pas de graduation' },
    span: { label: 'Étendue visible' },
    range: { label: 'Échelle (±)' },
  }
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
</script>

<section class="inspector" aria-label="Réglages du widget">
  <header>
    <h3>{presetOf(widget.type)?.label ?? widget.type}</h3>
    <button type="button" class="danger" onclick={onremove} title="Supprimer le widget (touche Suppr)">Supprimer</button>
  </header>

  <fieldset class="place">
    <legend>Position</legend>
    {#each [['x', 'Colonne'], ['y', 'Ligne'], ['w', 'Largeur'], ['h', 'Hauteur']] as [key, label] (key)}
      <label>
        <span>{label}</span>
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

  <fieldset>
    <legend>Panneau</legend>
    <label class="row">
      <span>Titre</span>
      <input type="text" maxlength="40" value={widget.title ?? ''} placeholder="Sans panneau" oninput={(e) => onchange({ title: e.currentTarget.value })} />
    </label>
    {#if widget.title}
      <label class="row">
        <span>Couleur</span>
        <select value={widget.tone ?? ''} onchange={(e) => onchange({ tone: e.currentTarget.value })}>
          {#each TONES as [value, label] (value)}<option {value}>{label}</option>{/each}
        </select>
      </label>
      <label class="row">
        <span>Icône</span>
        <select value={widget.icon ?? ''} onchange={(e) => onchange({ icon: e.currentTarget.value })}>
          <option value="">—</option>
          {#each ICON_NAMES as name (name)}<option value={name}>{name}</option>{/each}
        </select>
      </label>
    {/if}
  </fieldset>

  {#if keys.has('field') || keys.has('label') || keys.has('symbol') || keys.has('size') || Object.keys(NUMBERS).some((k) => keys.has(k)) || Object.keys(CHOICES).some((k) => keys.has(k))}
    <fieldset>
      <legend>Donnée</legend>
      {#if keys.has('field')}
        <FieldSelect
          value={w.field as string | undefined}
          optional={widget.type === 'compass' || widget.type === 'vario'}
          filter={widget.type === 'readout' ? () => true : numeric}
          onchange={(field) => onchange({ field })}
        />
      {/if}
      {#if keys.has('label')}
        <label class="row">
          <span>Libellé</span>
          <input type="text" maxlength="40" value={(w.label as string | undefined) ?? ''} placeholder="Libellé du champ" oninput={(e) => onchange({ label: e.currentTarget.value })} />
        </label>
      {/if}
      {#if keys.has('symbol')}
        <label class="row">
          <span>Symbole</span>
          <select value={(w.symbol as string | undefined) ?? ''} onchange={(e) => onchange({ symbol: e.currentTarget.value })}>
            <option value="">—</option>
            {#each ICON_NAMES as name (name)}<option value={name}>{name}</option>{/each}
          </select>
        </label>
      {/if}
      {#if keys.has('size') && widget.type === 'readout'}
        <label class="row">
          <span>Taille</span>
          <select value={(w.size as string | undefined) ?? ''} onchange={(e) => onchange({ size: e.currentTarget.value })}>
            <option value="">Moyenne</option>
            <option value="sm">Petite</option>
            <option value="lg">Grande</option>
          </select>
        </label>
      {:else if keys.has('size')}
        <label class="row">
          <span>Diamètre (px)</span>
          <input type="number" min="48" max="320" value={(w.size as number | undefined) ?? ''} onchange={(e) => onchange({ size: num(e.currentTarget.value, true) })} />
        </label>
      {/if}
      {#each Object.entries(CHOICES) as [key, options] (key)}
        {#if keys.has(key)}
          <label class="row">
            <span>{{ orientation: 'Orientation', side: 'Graduations', preset: 'Voyants', color: 'Couleur' }[key]}</span>
            <select value={(w[key] as string | undefined) ?? ''} onchange={(e) => onchange({ [key]: e.currentTarget.value })}>
              {#each options as [value, label] (value)}<option {value}>{label}</option>{/each}
            </select>
          </label>
        {/if}
      {/each}
      {#each Object.entries(NUMBERS) as [key, spec] (key)}
        {#if keys.has(key)}
          <label class="row">
            <span>{spec.label}</span>
            <input
              type="number"
              min={spec.min}
              max={spec.max}
              step={spec.int ? 1 : 'any'}
              value={(w[key] as number | undefined) ?? ''}
              placeholder="auto"
              onchange={(e) => onchange({ [key]: num(e.currentTarget.value, spec.int) })}
            />
          </label>
        {/if}
      {/each}
    </fieldset>
  {/if}

  {#if keys.has('low') || keys.has('high')}
    <fieldset class="limits">
      <legend>Seuils</legend>
      <div class="grid">
        <span></span><span>Alerte</span><span>Danger</span><span>Critique</span>
        {#each [['low', 'Bas ≤'], ['high', 'Haut ≥']] as [side, label] (side)}
          <span>{label}</span>
          {#each ['warning', 'danger', 'critical'] as level (level)}
            <input
              type="number"
              step="any"
              aria-label="{label} {level}"
              value={((w[side] as Limits | undefined)?.[level as keyof Limits]) ?? ''}
              placeholder="—"
              onchange={(e) => setLimit(side as 'low' | 'high', level as keyof Limits, e.currentTarget.value)}
            />
          {/each}
        {/each}
      </div>
      <p class="hint">Vides : seuils du catalogue.</p>
    </fieldset>
  {/if}

  {#if keys.has('items')}
    <fieldset>
      <legend>Tuiles</legend>
      {#each items as item, i (i)}
        <div class="item">
          <FieldSelect label="Champ {i + 1}" value={item.field} filter={numeric} onchange={(field) => field && setItem(i, { field })} />
          <label class="row">
            <span>Libellé</span>
            <input type="text" maxlength="40" value={item.label ?? ''} oninput={(e) => setItem(i, { label: e.currentTarget.value })} />
          </label>
          {#if items.length > 1}<button type="button" class="small" onclick={() => onchange({ items: items.filter((_, j) => j !== i) })}>Retirer</button>{/if}
        </div>
      {/each}
      {#if items.length < 6}<button type="button" class="small" onclick={() => onchange({ items: [...items, { field: 'health' }] })}>Ajouter une tuile</button>{/if}
    </fieldset>
  {/if}

  {#if keys.has('buttons')}
    <fieldset>
      <legend>Boutons (un clic = une action)</legend>
      <datalist id="sd-actions">
        {#each actions as action (action)}<option value={action}></option>{/each}
      </datalist>
      {#each buttons as button, i (i)}
        <div class="item">
          <label class="row">
            <span>Action</span>
            <input type="text" list="sd-actions" value={button.action} spellcheck="false" onchange={(e) => setButton(i, { action: e.currentTarget.value.trim() })} />
          </label>
          <label class="row">
            <span>Libellé</span>
            <input type="text" maxlength="40" value={button.label} oninput={(e) => setButton(i, { label: e.currentTarget.value })} />
          </label>
          <label class="row">
            <span>Couleur</span>
            <select value={button.tone ?? ''} onchange={(e) => setButton(i, { tone: e.currentTarget.value })}>
              <option value="">Normale</option>
              <option value="accent">Accent</option>
              <option value="warn">Alerte</option>
              <option value="danger">Danger</option>
            </select>
          </label>
          {#if buttons.length > 1}<button type="button" class="small" onclick={() => onchange({ buttons: buttons.filter((_, j) => j !== i) })}>Retirer</button>{/if}
        </div>
      {/each}
      {#if buttons.length < 16}
        <button type="button" class="small" onclick={() => onchange({ buttons: [...buttons, { action: actions[0] ?? 'v_atc_request', label: 'Action' }] })}>Ajouter un bouton</button>
      {/if}
    </fieldset>
  {/if}

  {#if widget.type === 'switches'}
    <fieldset>
      <legend>Interrupteurs</legend>
      {#each switches as field, i (i)}
        <div class="line">
          <FieldSelect label="N° {i + 1}" value={field} filter={switchable} onchange={(next) => next && onchange({ fields: switches.map((f, j) => (j === i ? next : f)) })} />
          {#if switches.length > 1}<button type="button" class="small" onclick={() => onchange({ fields: switches.filter((_, j) => j !== i) })}>×</button>{/if}
        </div>
      {/each}
      {#if switches.length < 16}<button type="button" class="small" onclick={() => onchange({ fields: [...switches, 'lights'] })}>Ajouter un interrupteur</button>{/if}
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
