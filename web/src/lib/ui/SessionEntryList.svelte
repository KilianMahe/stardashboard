<script lang="ts">
  import { t, type Key } from '../i18n/index.svelte'
  import { SESSION_ENTRIES, type SessionEntry } from '../session'

  /** Session values to show, checked and in order (arrows), then the others: in the Session widget,
   * the top bar strip and the Session panel. */
  interface Props {
    entries: readonly SessionEntry[]
    onchange: (next: SessionEntry[]) => void
    /** Everything may be unchecked (the widget keeps one). */
    allowEmpty?: boolean
    testid?: string
  }

  let { entries, onchange, allowEmpty = false, testid }: Props = $props()

  const LABELS: Record<SessionEntry, Key> = {
    shard: 'fields.shard',
    localTime: 'fields.localTime',
    universeTime: 'fields.universeTime',
    ping: 'editor.inspector.session.ping',
    fps: 'editor.inspector.session.fps',
    serverFps: 'session.serverFps',
    vram: 'session.vram',
    playSession: 'fields.playSession',
    playTotal: 'fields.playTotal',
  }
  const rows = $derived([...entries, ...SESSION_ENTRIES.filter((e) => !entries.includes(e))])

  function move(entry: SessionEntry, by: -1 | 1) {
    const i = entries.indexOf(entry)
    const j = i + by
    if (i < 0 || j < 0 || j >= entries.length) return
    const next = [...entries]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    onchange(next)
  }
</script>

<div class="list" data-testid={testid}>
  {#each rows as entry (entry)}
    {const shown = $derived(entries.includes(entry))}
    <div class="entry" data-entry={entry}>
      <label class="check">
        <input
          type="checkbox"
          checked={shown}
          disabled={shown && entries.length === 1 && !allowEmpty}
          onchange={(e) => onchange(e.currentTarget.checked ? [...entries, entry] : entries.filter((x) => x !== entry))}
        />
        {t(LABELS[entry])}
      </label>
      {#if shown}
        <button type="button" class="small" disabled={entries.indexOf(entry) === 0} onclick={() => move(entry, -1)} aria-label={t('editor.inspector.session.up', { name: t(LABELS[entry]) })}>↑</button>
        <button type="button" class="small" disabled={entries.indexOf(entry) === entries.length - 1} onclick={() => move(entry, 1)} aria-label={t('editor.inspector.session.down', { name: t(LABELS[entry]) })}>↓</button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .entry {
    display: grid;
    grid-template-columns: 1fr 36px 36px;
    align-items: center;
    gap: 4px;
    min-height: 36px;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.85rem;
    color: var(--sd-fg);
  }

  .check input {
    width: 18px;
    height: 18px;
  }

  .small {
    min-height: 34px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    color: var(--sd-fg);
    font: inherit;
    cursor: pointer;
  }

  .small:disabled {
    opacity: 0.4;
    cursor: default;
  }
</style>
