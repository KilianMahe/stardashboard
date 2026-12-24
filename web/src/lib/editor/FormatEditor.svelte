<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { type DataFormat, fieldFormats, type UnitId } from '../widgets/units'

  /** How one data is shown: automatic or fixed unit, decimals, and the steps of the automatic unit
   * (folded). Only for the data that have other units. */
  interface Props {
    field: string | undefined
    value: DataFormat | undefined
    onchange: (format: DataFormat | undefined) => void
  }

  let { field, value, onchange }: Props = $props()

  const formats = $derived(fieldFormats(field))
  const unit = $derived(value?.unit ?? formats?.defaultUnit)

  function set(changes: Partial<DataFormat>) {
    const next: DataFormat = { ...value, ...changes }
    if (next.unit === formats?.defaultUnit) delete next.unit
    if (next.decimals === undefined) delete next.decimals
    if (next.from === undefined || Object.keys(next.from).length === 0) delete next.from
    onchange(Object.keys(next).length > 0 ? next : undefined)
  }

  function setUnit(choice: string) {
    // The steps only matter in automatic.
    set({ unit: choice as DataFormat['unit'], from: choice === 'auto' ? value?.from : undefined })
  }

  function setDecimals(text: string) {
    const n = Number(text)
    set({ decimals: text.trim() === '' || !Number.isInteger(n) ? undefined : Math.min(4, Math.max(0, n)) })
  }

  function setFrom(step: UnitId, text: string) {
    const from = { ...value?.from }
    const n = Number(text)
    if (text.trim() === '' || !Number.isFinite(n) || n <= 0 || n === 1) delete from[step]
    else from[step] = Math.min(100_000, n)
    set({ from })
  }
</script>

{#if formats}
  <div class="format" data-testid="data-format">
    <label class="row">
      <span>{t('editor.inspector.format')}</span>
      <select value={unit} onchange={(e) => setUnit(e.currentTarget.value)}>
        {#if formats.auto}<option value="auto">{t('editor.inspector.format.auto')}</option>{/if}
        {#each formats.units as id (id)}<option value={id}>{id}</option>{/each}
      </select>
    </label>
    <label class="row">
      <span>{t('editor.inspector.format.decimals')}</span>
      <input type="number" min="0" max="4" step="1" value={value?.decimals ?? ''} placeholder={t('editor.inspector.auto')} onchange={(e) => setDecimals(e.currentTarget.value)} />
    </label>
    {#if unit === 'auto' && formats.steps.length > 0}
      <details>
        <summary>{t('editor.inspector.format.steps')}</summary>
        {#each formats.steps as step (step)}
          <label class="row">
            <span>{t('editor.inspector.format.from', { unit: step })}</span>
            <input type="number" min="0" step="any" value={value?.from?.[step] ?? ''} placeholder="1" aria-label={t('editor.inspector.format.from', { unit: step })} onchange={(e) => setFrom(step, e.currentTarget.value)} />
          </label>
        {/each}
      </details>
    {/if}
    <p class="hint">{t('editor.inspector.format.hint', { unit: formats.unit })}</p>
  </div>
{/if}

<style>
  .format {
    display: grid;
    gap: 6px;
  }

  .hint {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.72rem;
  }

  details {
    display: grid;
    gap: 6px;
  }

  summary {
    cursor: pointer;
    color: var(--sd-label);
    font-size: 13px;
    padding: 4px 0;
  }
</style>
