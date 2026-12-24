<script lang="ts">
  import { t, type Key } from '../i18n/index.svelte'
  import { DEFAULT_STRIP, SESSION_BLOCKS, type SessionBlock, type SessionDisplay, type SessionEntry } from '../session'
  import SessionEntryList from './SessionEntryList.svelte'

  /** What the top bar strip and the Session panel show: two lists of values (checked, in order)
   * and the blocks of the panel. The connection block always shows. */
  let { value, onchange }: { value: SessionDisplay; onchange: (next: SessionDisplay) => void } = $props()

  const BLOCKS: Record<SessionBlock, Key> = {
    session: 'session.group.session',
    server: 'session.server',
    network: 'session.group.network',
    client: 'session.group.client',
  }

  const strip = $derived(value.strip ?? [...DEFAULT_STRIP])
  const panel = $derived(value.panel ?? [])
  const hide = $derived(value.hide ?? [])

  /** The same as the default is not kept: the default may change with a later version. */
  function set(changes: Partial<SessionDisplay>) {
    const next = { ...value, ...changes }
    const out: SessionDisplay = {}
    if (next.strip && !(next.strip.length === DEFAULT_STRIP.length && next.strip.every((e, i) => e === DEFAULT_STRIP[i]))) out.strip = next.strip
    if (next.panel && next.panel.length > 0) out.panel = next.panel
    if (next.hide && next.hide.length > 0) out.hide = SESSION_BLOCKS.filter((b) => next.hide!.includes(b))
    onchange(out)
  }
</script>

<div class="display" data-testid="session-display">
  <section>
    <h4>{t('session.display.strip')}</h4>
    <p class="hint">{t('session.display.stripHint')}</p>
    <SessionEntryList entries={strip} allowEmpty testid="strip-entries" onchange={(next: SessionEntry[]) => set({ strip: next })} />
  </section>
  <section>
    <h4>{t('session.display.panel')}</h4>
    <p class="hint">{t('session.display.panelHint')}</p>
    <SessionEntryList entries={panel} allowEmpty testid="panel-entries" onchange={(next: SessionEntry[]) => set({ panel: next })} />
    <h5>{t('session.display.blocks')}</h5>
    <div class="blocks" data-testid="panel-blocks">
      {#each SESSION_BLOCKS as block (block)}
        <label class="check">
          <input type="checkbox" checked={!hide.includes(block)} onchange={(e) => set({ hide: e.currentTarget.checked ? hide.filter((b) => b !== block) : [...hide, block] })} />
          {t(BLOCKS[block])}
        </label>
      {/each}
      <label class="check">
        <input type="checkbox" checked disabled />
        {t('session.group.telemetry')}
      </label>
    </div>
    <p class="hint">{t('session.display.telemetryHint')}</p>
  </section>
</div>

<style>
  .display {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 16px;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  h4,
  h5 {
    margin: 0;
    color: var(--sd-label);
    font-size: 13px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  h5 {
    margin-top: 8px;
    font-size: 12px;
  }

  .hint {
    margin: 0;
    color: var(--sd-muted);
    font-size: 0.75rem;
  }

  .blocks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 4px 12px;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 36px;
    font-size: 0.85rem;
    color: var(--sd-fg);
  }

  .check input {
    width: 18px;
    height: 18px;
  }
</style>
