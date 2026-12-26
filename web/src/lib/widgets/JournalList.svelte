<script lang="ts">
  import { intlTag, t } from '../i18n/index.svelte'
  import type { JournalEntry } from '../journal.svelte'
  import Icon from '../ui/Icon.svelte'

  /** The session journal, newest first. */
  let { entries }: { entries: JournalEntry[] } = $props()
  const time = $derived(new Intl.DateTimeFormat(intlTag(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
</script>

{#if entries.length === 0}
  <p class="empty">{t('widgets.journal.empty')}</p>
{:else}
  <ol class="journal">
    {#each entries as entry (entry.id)}
      <li data-tone={entry.tone}>
        <time class="sd-num" datetime={entry.at.toISOString()}>{time.format(entry.at)}</time>
        <Icon name={entry.icon} size={14} />
        <span title={entry.text}>{entry.text}</span>
      </li>
    {/each}
  </ol>
{/if}

<style>
  .journal {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }

  li {
    /* The style's line under the text (none in some styles). */
    background: var(--sd-edge, none);
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    padding: 2px 0;
    font-size: calc(13px * var(--sd-font-scale, 1));
    color: var(--sd-fg);
  }

  /* A long line wraps rather than being cut: the list scrolls. */
  li span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  time {
    font-size: calc(11px * var(--sd-font-scale, 1));
    color: var(--sd-dim);
  }

  [data-tone='ok'] {
    color: var(--sd-ok);
  }

  [data-tone='warn'] {
    color: var(--sd-warn);
  }

  [data-tone='danger'] {
    color: var(--sd-danger);
  }

  .empty {
    /* An empty state too wears the style's line under the text. */
    background: var(--sd-edge, none);
    margin: 0;
    font-size: calc(13px * var(--sd-font-scale, 1));
    color: var(--sd-dim);
  }
</style>
