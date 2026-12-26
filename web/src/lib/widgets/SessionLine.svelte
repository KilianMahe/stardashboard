<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { DEBUG_ENTRIES, DEFAULT_SESSION_ENTRIES, type SessionEntry, sessionEntry } from '../session'
  import Icon from '../ui/Icon.svelte'

  /**
   * The Session widget: a line of session values chosen by the player (shard, PC time, universe
   * time, ping, frame rates), colored like the top bar. Its text shrinks with the cell and wraps,
   * so nothing is cut off.
   */
  let { fields, entries = DEFAULT_SESSION_ENTRIES }: { fields: Fields; entries?: readonly SessionEntry[] } = $props()

  const items = $derived(
    entries.map((entry) => {
      const item = sessionEntry(fields, entry)
      return { ...item, entry, missing: item.value === '—' && DEBUG_ENTRIES.has(entry) }
    }),
  )
  const hint = $derived(t('widgets.sessionLine.debugHint'))
  /**
   * About how wide the line is, in em: each value (about 0.6 em a character) with its icon and
   * gap. The text is as large as one line allows, or two lines when that is larger.
   */
  const width = $derived(items.reduce((sum, item) => sum + 2.4 + 0.6 * item.value.length, 0))
</script>

<div class="session-line" data-testid="session-line" style:--width={width.toFixed(1)}>
  <div class="items">
    {#each items as item (item.id)}
      <span class="item" data-item={item.entry} data-severity={item.severity} title={item.missing ? `${item.label} : ${hint}` : item.label}>
        <Icon name={item.icon} size="1.05em" />
        <span class="sd-num">{item.value}</span>
      </span>
    {/each}
  </div>
</div>

<style>
  .session-line {
    container-type: size;
    width: 100%;
    height: 100%;
    min-height: 1.5em;
  }

  .items {
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    align-items: center;
    gap: 0.2em 1em;
    height: 100%;
    color: var(--sd-fg);
    font-size: clamp(10px, max(min(68cqh, calc(100cqw / var(--width))), min(34cqh, calc(190cqw / var(--width)))), 24px);
    line-height: 1.25;
  }

  .item {
    /* The style's line under the text (none in some styles). */
    background: var(--sd-edge, none);
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .item :global(svg) {
    flex-shrink: 0;
    color: var(--sd-dim);
  }

  [data-severity='warning'] {
    color: var(--sd-warn);
  }

  /* An alert is also told by a sign before the value (styles that set one). */
  [data-severity='warning'] .sd-num::before {
    content: var(--sd-sign-warn, none);
  }

  [data-severity='danger'] .sd-num::before,
  [data-severity='critical'] .sd-num::before {
    content: var(--sd-sign-danger, none);
  }

  [data-severity='danger'],
  [data-severity='critical'] {
    color: var(--sd-danger);
  }
</style>
