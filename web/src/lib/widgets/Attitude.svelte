<script lang="ts">
  import type { Fields } from '../protocol'
  import Compass from './Compass.svelte'
  import GMeter from './GMeter.svelte'

  /** Heading strip and load factor in one compact block (the vertical speed is in the air data). */
  let { fields }: { fields: Fields } = $props()
</script>

<div class="attitude">
  <Compass {fields} />
  <GMeter {fields} />
</div>

<style>
  .attitude {
    flex: 1;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 8px;
    min-height: 0;
  }

  .attitude > :global(*) {
    min-height: 0;
  }
</style>
