<script lang="ts">
  import { FIELDS, type FieldDef } from '../catalog'
  import { t } from '../i18n/index.svelte'

  /** A catalog field, picked by its name; `filter` keeps the fields that make sense here. */
  interface Props {
    value: string | undefined
    onchange: (id: string | undefined) => void
    filter?: (def: FieldDef) => boolean
    optional?: boolean
    label?: string
  }

  let { value, onchange, filter = () => true, optional = false, label }: Props = $props()

  const options = $derived(
    (FIELDS as readonly FieldDef[]).filter((def) => filter(def) || def.id === value).toSorted((a, b) => a.longLabel.localeCompare(b.longLabel)),
  )
</script>

<label class="row">
  <span>{label ?? t('editor.field')}</span>
  <select value={value ?? ''} onchange={(e) => onchange(e.currentTarget.value || undefined)}>
    {#if optional || !value}<option value="">—</option>{/if}
    {#each options as def (def.id)}
      <option value={def.id}>{def.longLabel}{def.unit ? ` (${def.unit})` : ''} · {def.id}</option>
    {/each}
  </select>
</label>
