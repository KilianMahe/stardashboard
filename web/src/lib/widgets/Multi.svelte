<script lang="ts">
  import type { Snippet } from 'svelte'

  /** Several data of one widget, side by side (horizontal) or one above the other (vertical). */
  let { count, direction = 'horizontal', children }: { count: number; direction?: 'horizontal' | 'vertical'; children: Snippet } = $props()
</script>

<div class="multi" data-direction={direction} style:--count={count}>
  {@render children()}
</div>

<style>
  .multi {
    flex: 1;
    display: grid;
    gap: 6px 10px;
    min-width: 0;
    min-height: 0;
  }

  [data-direction='horizontal'] {
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    align-items: center;
  }

  [data-direction='vertical'] {
    grid-template-rows: repeat(var(--count), minmax(0, 1fr));
    align-items: center;
  }

  .multi > :global(*) {
    min-width: 0;
    min-height: 0;
  }

  [data-direction='horizontal'] > :global(* + *) {
    padding-left: 10px;
    border-left: 1px var(--sd-rule, solid) var(--sd-line);
  }

  [data-direction='vertical'] > :global(* + *) {
    padding-top: 6px;
    border-top: 1px var(--sd-rule, solid) var(--sd-line);
  }
</style>
