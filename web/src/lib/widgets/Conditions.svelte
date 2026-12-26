<script lang="ts">
  import { conditions } from '../conditions'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'

  /** Conditions and effects on the player right now, one chip each. */
  let { fields }: { fields: Fields } = $props()
  const list = $derived(conditions(fields))
</script>

{#if list.length === 0}
  <p class="none"><Icon name="sparkles" size={15} /> {t('widgets.conditions.none')}</p>
{:else}
  <ul class="conditions">
    {#each list as condition (condition.id)}
      <li data-tone={condition.tone}><Icon name={condition.icon} size={15} /> {condition.label}</li>
    {/each}
  </ul>
{/if}

<style>
  .conditions {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 6px;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }

  li {
    --tone: var(--sd-accent);

    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border: 1px solid var(--tone);
    border-radius: var(--sd-chip-radius, 999px);
    clip-path: var(--sd-chip-clip, none);
    font-size: calc(13px * var(--sd-font-scale, 1));
    color: var(--tone);
  }

  [data-tone='ok'] {
    --tone: var(--sd-ok);
  }

  [data-tone='warn'] {
    --tone: var(--sd-warn);
  }

  [data-tone='danger'] {
    --tone: var(--sd-danger);
  }

  .none {
    /* An empty state too wears the style's line under the text. */
    background: var(--sd-edge, none);
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: calc(13px * var(--sd-font-scale, 1));
    color: var(--sd-dim);
  }
</style>
