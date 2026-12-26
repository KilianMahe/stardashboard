<script lang="ts">
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { ANNUNCIATORS, lamp } from './lamps'

  /** A grid of state lamps: the ship's annunciators by default, or any list of fields. */
  interface Props {
    fields: Fields
    ids?: readonly string[]
    /** Labels that replace the fields' short labels, by field id. */
    labels?: Record<string, string>
    columns?: number
  }

  let { fields, ids = ANNUNCIATORS, labels = {}, columns = 5 }: Props = $props()

  const lamps = $derived(ids.map((id) => lamp(fields, id, labels[id])))
</script>

<ul class="grid" style:--columns={columns}>
  {#each lamps as l (l.id)}
    <li class="lamp" data-state={l.state} data-flashing={l.flashing} title={t('widgets.colon', { label: l.longLabel, value: t(`widgets.lamp.state.${l.state}` as Key) })}>
      {l.label}
    </li>
  {/each}
</ul>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .lamp {
    --tone: var(--sd-muted);

    padding: 6px 4px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: 3px;
    clip-path: var(--sd-control-clip, none);
    background: var(--sd-control);
    font-size: calc(13px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    text-align: center;
    color: var(--tone);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  [data-state='nominal'],
  [data-state='on'] {
    --tone: var(--sd-ok);

    border-color: color-mix(in srgb, var(--tone) 45%, transparent);
  }

  [data-state='minor'] {
    --tone: var(--sd-warn);
  }

  [data-state='major'] {
    --tone: var(--sd-danger);
  }

  [data-state='minor'],
  [data-state='major'] {
    border-color: var(--tone);
    background: color-mix(in srgb, var(--tone) 18%, var(--sd-control));
    box-shadow: 0 0 8px -2px var(--tone);
  }

  [data-state='unknown'] {
    opacity: 0.5;
  }

  [data-flashing='true'] {
    animation: sd-pulse 0.8s infinite;
  }
</style>
