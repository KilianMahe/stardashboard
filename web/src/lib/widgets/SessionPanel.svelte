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
    font-size: calc(13px * var(--sd-font-scale, 1));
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
    font-size: calc(12px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.14em * var(--sd-tracking, 1));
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
    border-bottom: 1px var(--sd-rule, solid) var(--sd-line);
  }

  dt {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: calc(12px * var(--sd-font-scale, 1));
    color: var(--sd-label);
  }

  dd {
    margin: 0;
    overflow: hidden;
    font-size: calc(15px * var(--sd-font-scale, 1));
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  [data-severity='warning'] dd {
    color: var(--sd-warn);
  }

  /* An alert is also told by a sign before the value (styles that set one). */
  [data-severity='warning'] dd::before {
    content: var(--sd-sign-warn, none);
    color: var(--sd-warn);
  }

  [data-severity='danger'] dd::before,
  [data-severity='critical'] dd::before {
    content: var(--sd-sign-danger, none);
    color: var(--sd-danger);
  }


  [data-severity='danger'] dd,
  [data-severity='critical'] dd {
    color: var(--sd-danger);
  }
</style>
