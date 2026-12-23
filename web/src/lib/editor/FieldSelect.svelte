<script lang="ts">
  import { FIELDS, type FieldDef } from '../catalog'
  import { fieldMatches, grouped, themeName, themeOf } from '../dataPicker'
  import { t } from '../i18n/index.svelte'

  /**
   * A catalog field, picked by its name: grouped by theme, with a search on the name (translated or
   * English), the identifier and the unit; `filter` keeps the fields that make sense here.
   */
  interface Props {
    value: string | undefined
    onchange: (id: string | undefined) => void
    filter?: (def: FieldDef) => boolean
    optional?: boolean
    label?: string
  }

  let { value, onchange, filter = () => true, optional = false, label }: Props = $props()

  let query = $state('')

  const groups = $derived(
    grouped(
      (FIELDS as readonly FieldDef[]).filter((def) => def.id === value || (filter(def) && fieldMatches(def, query))),
      themeOf,
      (def) => def.longLabel,
    ),
  )
  const found = $derived(groups.reduce((n, group) => n + group.items.filter((def) => def.id !== value).length, 0))
</script>

<div class="picker">
  <input type="search" class="search" placeholder={t('picker.search')} aria-label={t('picker.searchData')} bind:value={query} data-testid="field-search" />
  <label class="row">
    <span>{label ?? t('editor.field')}</span>
    <select value={value ?? ''} onchange={(e) => onchange(e.currentTarget.value || undefined)}>
      {#if optional || !value}<option value="">—</option>{/if}
      {#each groups as group (group.theme)}
        <optgroup label={themeName(group.theme)}>
          {#each group.items as def (def.id)}
            <option value={def.id}>{def.longLabel}{def.unit ? ` (${def.unit})` : ''} · {def.id}</option>
          {/each}
        </optgroup>
      {/each}
    </select>
  </label>
  {#if query && found === 0}<p class="none">{t('picker.none')}</p>{/if}
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .search {
    align-self: flex-end;
    width: 60%;
    font-size: 0.85em;
  }

  .none {
    margin: 0;
    font-size: 0.85em;
    opacity: 0.7;
    text-align: right;
  }
</style>
