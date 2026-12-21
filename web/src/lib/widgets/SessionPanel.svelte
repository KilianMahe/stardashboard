<script lang="ts">
  import { debugMissing, type SessionGroup } from '../session'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'

  /** Every session value, by group, each with its icon. */
  let { groups, fields }: { groups: SessionGroup[]; fields: Fields } = $props()
</script>

<div class="session">
  {#if debugMissing(fields)}
    <p class="hint">
      {t('widgets.session.debug.before')} <code>server.game.telemetry.debug.displayinfo</code>
      {t('widgets.session.debug.after')} <code>user.cfg</code>).
    </p>
  {/if}
  <div class="groups">
    {#each groups as group (group.title)}
      <section>
        <h3><Icon name={group.icon} size={15} /> {group.title}</h3>
        <dl>
          {#each group.items as item (item.id)}
            <div data-severity={item.severity}>
              <dt><Icon name={item.icon} size={14} /> {item.label}</dt>
              <dd class="sd-num" title={item.value}>{item.value}</dd>
            </div>
          {/each}
        </dl>
      </section>
    {/each}
  </div>
</div>

<style>
  .session {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
    overflow: auto;
  }

  .hint {
    margin: 0;
    padding: 6px 10px;
    border: 1px solid var(--sd-warn);
    border-radius: var(--sd-radius-control);
    font-size: 13px;
    color: var(--sd-warn);
  }

  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px 18px;
  }

  h3 {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 0 4px;
    font-size: 12px;
    letter-spacing: 0.14em;
    color: var(--sd-accent);
    text-transform: uppercase;
  }

  dl {
    margin: 0;
  }

  dl > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    padding: 3px 0;
    border-bottom: 1px solid var(--sd-line);
  }

  dt {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--sd-label);
  }

  dd {
    margin: 0;
    overflow: hidden;
    font-size: 15px;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  [data-severity='warning'] dd {
    color: var(--sd-warn);
  }

  [data-severity='danger'] dd,
  [data-severity='critical'] dd {
    color: var(--sd-danger);
  }
</style>
