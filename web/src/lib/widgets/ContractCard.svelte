<script lang="ts">
  import { onDestroy } from 'svelte'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { reading } from './reading'
  import { formatDuration } from './units'

  /** The tracked contract: title, giver, current objective, progress and time left. */
  let { fields }: { fields: Fields } = $props()

  let now = $state(Date.now())
  const timer = setInterval(() => (now = Date.now()), 1000)
  onDestroy(() => clearInterval(timer))

  const title = $derived(fields['sd.contract_title']?.text)
  const giver = $derived(fields['sd.contract_giver']?.text)
  const objective = $derived(fields['sd.contract_objective']?.text)
  const progress = $derived(reading(fields, 'sd.contract_progress'))
  const endsAt = $derived(fields['sd.contract_ends_at']?.value)
  const left = $derived(typeof endsAt === 'number' ? (endsAt - now) / 1000 : null)
</script>

<div class="contract">
  {#if title}
    <div class="title">{title}</div>
    {#if giver}<div class="giver">{giver}</div>{/if}
    {#if objective}
      <div class="objective"><span class="mark" aria-hidden="true">›</span>{objective}</div>
    {/if}
    <div class="foot">
      <span class="label">{t('widgets.contract.objectives')}</span>
      <span class="sd-num">{progress.present ? fields['sd.contract_progress']?.text : '—'}</span>
      <div class="track"><div class="fill" style:width="{(progress.ratio ?? 0) * 100}%"></div></div>
      {#if left !== null}<span class="time sd-num" data-late={left < 300}>{formatDuration(left)}</span>{/if}
    </div>
  {:else}
    <div class="none">{t('widgets.noContract')}.</div>
  {/if}
</div>

<style>
  .contract {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .title {
    font-size: calc(17px * var(--sd-font-scale, 1));
    font-weight: 700;
  }

  .giver {
    font-size: calc(13px * var(--sd-font-scale, 1));
    color: var(--sd-dim);
  }

  .objective {
    display: flex;
    gap: 6px;
    font-size: calc(14px * var(--sd-font-scale, 1));
    color: var(--sd-label);
  }

  .mark {
    color: var(--sd-accent);
  }

  .foot {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .label {
    font-size: calc(12px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.1em * var(--sd-tracking, 1));
    color: var(--sd-dim);
  }

  .track {
    flex: 1;
    height: 6px;
    border-radius: min(2px, var(--sd-gauge-radius, 2px));
    background: var(--sd-track);
    overflow: hidden;
  }

  .fill {
    height: 100%;
    background: var(--sd-accent);
    mask-image: var(--sd-gauge-mask-x, none);
  }

  .time {
    color: var(--sd-label);
  }

  .time[data-late='true'] {
    color: var(--sd-warn);
  }

  .none {
    /* An empty state too wears the style's line under the text. */
    background: var(--sd-edge, none);
    color: var(--sd-muted);
  }
</style>
