<script lang="ts">
  import type { SessionItem } from '../session'
  import Icon from './Icon.svelte'

  /** Shard, universe time, ping and frame rates in the top bar; a click opens the Session panel. */
  let { items, onopen }: { items: SessionItem[]; onopen: () => void } = $props()
</script>

<button type="button" class="strip" onclick={onopen} title="Informations de session (S)" aria-haspopup="dialog">
  {#each items as item (item.id)}
    <span class="item" data-severity={item.severity} title={item.label}>
      <Icon name={item.icon} size={14} />
      <span class="sd-num">{item.value}</span>
    </span>
  {/each}
</button>

<style>
  .strip {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    height: 34px;
    margin-left: auto;
    padding: 0 12px;
    border: 1px solid var(--sd-line);
    border-radius: var(--sd-radius-control);
    background: transparent;
    color: var(--sd-dim);
    font: inherit;
    cursor: pointer;
  }

  .strip:hover,
  .strip:focus-visible {
    border-color: var(--sd-accent);
  }

  .item {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    white-space: nowrap;
  }

  .item:first-child .sd-num {
    max-width: 14ch;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  [data-severity='warning'] {
    color: var(--sd-warn);
  }

  [data-severity='danger'],
  [data-severity='critical'] {
    color: var(--sd-danger);
  }
</style>
