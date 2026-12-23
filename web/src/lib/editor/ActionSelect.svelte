<script lang="ts">
  import { KNOWN_ACTIONS, actionMatches, actionName, actionTheme, grouped, themeName } from '../dataPicker'
  import { t } from '../i18n/index.svelte'

  /**
   * A game action, picked by its name: grouped by theme, with a search on the name (translated or
   * English) and the identifier. The actions of the running game come first in the list; those the
   * documentation knows can be chosen without the game.
   */
  interface Props {
    value: string
    /** The actions the running game offers (none without the game). */
    offered: readonly string[]
    onchange: (action: string) => void
  }

  let { value, offered, onchange }: Props = $props()

  let query = $state('')

  const all = $derived([...new Set([...offered, ...KNOWN_ACTIONS, ...(value ? [value] : [])])])
  const groups = $derived(
    grouped(
      all.filter((action) => action === value || actionMatches(action, query)),
      actionTheme,
      actionName,
    ),
  )
  const found = $derived(groups.reduce((n, group) => n + group.items.filter((action) => action !== value).length, 0))
  const notOffered = (action: string) => offered.length > 0 && !offered.includes(action)
</script>

<div class="picker">
  <input type="search" class="search" placeholder={t('picker.search')} aria-label={t('picker.searchAction')} bind:value={query} data-testid="action-search" />
  <label class="row">
    <span>{t('editor.inspector.action')}</span>
    <select {value} onchange={(e) => onchange(e.currentTarget.value)} data-testid="action-select">
      {#each groups as group (group.theme)}
        <optgroup label={group.theme === 'other' ? t('actionName.otherTheme') : themeName(group.theme)}>
          {#each group.items as action (action)}
            <option value={action}>{actionName(action)}{actionName(action) === action ? '' : ` · ${action}`}{notOffered(action) ? ` (${t('picker.notOffered')})` : ''}</option>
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
