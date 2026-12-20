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

  let { fields, items }: { fields: Fields; items: readonly VitalItem[] } = $props()
</script>

<div class="group" style:--count={items.length}>
  {#each items as item (item.field)}
    <VitalTile {fields} {...item} />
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

  .group > :global(* + *) {
    border-left: 1px solid var(--sd-line);
  }
</style>
