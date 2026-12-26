<script lang="ts">
  import { type Key, t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import { AUEC_UNIT } from '../money'
  import type { IconName } from '../ui/icons'
  import { type ReadingOptions, reading } from './reading'
  import { toneColor } from './tone'

  /**
   * The pilot at a glance, for the ship views: health, heart rate, hunger and thirst on one line,
   * then the tracked contract with its current objective and progress, and the balance.
   */
  let { fields }: { fields: Fields } = $props()

  const VITALS: { field: string; label: Key; icon: IconName; options?: ReadingOptions }[] = [
    { field: 'health', label: 'widgets.pilot.health', icon: 'heart-pulse' },
    { field: 'heart_rate', label: 'widgets.pilot.pulse', icon: 'activity', options: { high: { warning: 140, danger: 170 } } },
    { field: 'hunger', label: 'widgets.pilot.hunger', icon: 'utensils' },
    { field: 'thirst', label: 'widgets.pilot.thirst', icon: 'droplet' },
  ]

  const vitals = $derived(VITALS.map((v) => ({ ...v, label: t(v.label), r: reading(fields, v.field, v.options) })))
  const title = $derived(fields['sd.contract_title']?.text)
  const objective = $derived(fields['sd.contract_objective']?.text)
  const progress = $derived(reading(fields, 'sd.contract_progress'))
  const balance = $derived(reading(fields, 'uec'))
</script>

<div class="pilot">
  <ul class="vitals">
    {#each vitals as v (v.field)}
      <li title={v.label} style:--tone={v.r.present ? toneColor(v.r.severity, 'var(--sd-accent)') : 'var(--sd-muted)'}>
        <Icon name={v.icon} size={16} />
        <span class="value sd-num">{v.r.display}<small>{v.r.present && v.r.unit ? v.r.unit : ''}</small></span>
        <span class="label">{v.label}</span>
      </li>
    {/each}
  </ul>
  <div class="contract">
    {#if title}
      <div class="title"><Icon name="scroll-text" size={14} /> <span>{title}</span></div>
      {#if objective}<div class="objective" title={objective}>› {objective}</div>{/if}
    {:else}
      <div class="none"><Icon name="scroll-text" size={14} /> {t('widgets.noContract')}</div>
    {/if}
    <div class="foot">
      {#if title}
        <div class="progress">
          <span class="sd-num">{fields['sd.contract_progress']?.text ?? '—'}</span>
          <div class="track"><div class="fill" style:width="{(progress.ratio ?? 0) * 100}%"></div></div>
        </div>
      {/if}
      <div class="balance" title={t('widgets.pilot.balance')}>
      <Icon name="wallet" size={14} />
      <span class="sd-num" data-field="uec">{balance.display}</span>{#if balance.present}<small>{balance.unit || AUEC_UNIT}</small>{/if}
      </div>
    </div>
  </div>
</div>

<style>
  .pilot {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }

  .vitals {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .vitals li {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    padding: 4px 2px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    color: var(--tone);
  }

  .value {
    font-size: calc(18px * var(--sd-font-scale, 1));
    line-height: 1.1;
  }

  small {
    margin-left: 2px;
    font-size: 0.55em;
    color: var(--sd-dim);
  }

  .label {
    font-size: calc(10px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-label);
    text-transform: uppercase;
  }

  .contract {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-height: 0;
    min-width: 0;
  }

  .title,
  .none {
    /* An empty state too wears the style's line under the text. */
    background: var(--sd-edge, none);
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: calc(14px * var(--sd-font-scale, 1));
    font-weight: 700;
  }

  .title span,
  .objective {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .none {
    /* An empty state too wears the style's line under the text. */
    background: var(--sd-edge, none);
    font-weight: 400;
    color: var(--sd-dim);
  }

  .objective {
    flex: none;
    font-size: calc(13px * var(--sd-font-scale, 1));
    line-height: 1.35;
    color: var(--sd-fg);
  }

  .foot {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .balance {
    flex: none;
    margin-left: auto;
    display: flex;
    align-items: baseline;
    gap: 6px;
    font-size: calc(15px * var(--sd-font-scale, 1));
    color: var(--sd-accent);
  }

  .balance :global(svg) {
    align-self: center;
    color: var(--sd-label);
  }

  .progress {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: calc(13px * var(--sd-font-scale, 1));
  }

  .track {
    flex: 1;
    height: 4px;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    background: var(--sd-track);
  }

  .fill {
    height: 100%;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    background: var(--sd-accent);
    mask-image: var(--sd-gauge-mask-x, none);
  }
</style>
