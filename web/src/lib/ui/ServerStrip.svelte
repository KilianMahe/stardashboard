<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import type { SessionItem } from '../session'
  import { t } from '../i18n/index.svelte'
  import Icon from './Icon.svelte'

  /**
   * The session values the player chose, in the top bar; a click opens the Session panel. Nothing is
   * cut: when they do not all fit, the text gets smaller, then the last values give way to « +N »
   * (they stay in the panel). With a mouse, a pencil over its corner chooses the values; it takes
   * no room and does not show on a touch screen.
   */
  let { items, onopen, onedit }: { items: SessionItem[]; onopen: () => void; onedit?: () => void } = $props()

  let strip = $state<HTMLButtonElement>()
  let compact = $state(false)
  let shown = $state(Infinity)
  const visible = $derived(items.slice(0, shown))
  const hidden = $derived(items.length - visible.length)

  const over = () => (strip ? strip.scrollWidth > strip.clientWidth + 1 : false)
  let fitting = false
  async function fit() {
    if (fitting) return
    fitting = true
    compact = false
    shown = Infinity
    await tick()
    if (over()) {
      compact = true
      await tick()
    }
    while (over() && shown > 0) {
      shown = Math.min(shown, items.length) - 1
      await tick()
    }
    fitting = false
  }

  // Fitted again when the bar changes size or the values change length.
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => void fit())
  $effect(() => {
    if (!strip || !observer) return
    observer.observe(strip.parentElement!.parentElement ?? strip)
    return () => observer.disconnect()
  })
  $effect(() => {
    void items.map((item) => `${item.id}:${item.value.length}`).join('|')
    void fit()
  })
  onDestroy(() => observer?.disconnect())
</script>

<div class="wrap">
  <button type="button" class={{ strip: true, compact }} bind:this={strip} onclick={onopen} title={t('ui.strip.title')} aria-haspopup="dialog" data-testid="server-strip">
    {#each visible as item (item.id)}
      <span class="item" data-item={item.id} data-severity={item.severity} title={item.label}>
        <Icon name={item.icon} size={compact ? 12 : 14} />
        <span class="sd-num">{item.value}</span>
      </span>
    {/each}
    {#if items.length === 0}<Icon name="globe" size={14} />{/if}
    {#if hidden > 0}<span class="more" data-testid="strip-more" title={t('ui.strip.more', { n: hidden })}>+{hidden}</span>{/if}
  </button>
  {#if onedit}
    <button type="button" class="edit" onclick={onedit} title={t('session.display.edit')} aria-label={t('session.display.edit')} data-testid="strip-edit">✎</button>
  {/if}
</div>

<style>
  .wrap {
    position: relative;
    display: flex;
    flex: 0 1 auto;
    min-width: 0;
    margin-left: auto;
  }

  .strip {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    max-width: 100%;
    height: 34px;
    padding: 0 12px;
    overflow: hidden;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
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

  .compact {
    gap: 8px;
    padding: 0 8px;
  }

  .compact .item {
    gap: 3px;
    font-size: 11px;
  }

  .more {
    font-size: 12px;
    color: var(--sd-label);
    white-space: nowrap;
  }

  /* Over the strip's corner, only while the mouse is on it: no room taken in the bar. */
  .edit {
    position: absolute;
    top: -8px;
    right: -8px;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 1px solid var(--sd-accent);
    border-radius: 50%;
    background: var(--sd-nav);
    color: var(--sd-accent);
    font-size: 12px;
    line-height: 1;
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
  }

  .wrap:hover .edit,
  .edit:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }

  @media (hover: none) {
    .edit {
      display: none;
    }
  }

  [data-severity='warning'] {
    color: var(--sd-warn);
  }

  [data-severity='danger'],
  [data-severity='critical'] {
    color: var(--sd-danger);
  }
</style>
