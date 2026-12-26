<script lang="ts">
  import type { Limits } from '../catalog.gen'
  import type { Fields } from '../protocol'
  import type { IconName } from '../ui/icons'
  import VitalTile from './VitalTile.svelte'

  /** Several vital signs side by side (health, oxygen, temperature…), sharing one panel. */
  export interface VitalItem {
    field: string
    label?: string
    icon?: IconName
    min?: number
    max?: number
    low?: Limits
    high?: Limits
  }

  let { fields, items, direction = 'horizontal' }: { fields: Fields; items: readonly VitalItem[]; direction?: 'horizontal' | 'vertical' } = $props()
</script>

<div class="group" data-direction={direction} style:--count={items.length}>
  {#each items as item (item.field)}
    <VitalTile {fields} {...item} row={direction === 'vertical'} />
  {/each}
</div>

<style>
  .group {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: 6px;
    min-height: 0;
  }

  .group[data-direction='vertical'] {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: repeat(var(--count), minmax(0, 1fr));
  }

  .group[data-direction='horizontal'] > :global(* + *) {
    border-left: 1px var(--sd-rule, solid) var(--sd-line);
  }

  .group[data-direction='vertical'] > :global(* + *) {
    border-top: 1px var(--sd-rule, solid) var(--sd-line);
  }
</style>
