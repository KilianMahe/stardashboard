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
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    padding: 2px 0;
    font-size: 13px;
    color: var(--sd-fg);
  }

  li span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  time {
    font-size: 11px;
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
    margin: 0;
    font-size: 13px;
    color: var(--sd-dim);
  }
</style>
