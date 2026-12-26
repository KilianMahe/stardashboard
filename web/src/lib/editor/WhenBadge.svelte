<script lang="ts">
  import { alertLabel, conditionLabel, type Condition } from '../screens/when'
  import { t } from '../i18n/index.svelte'
  import Icon from '../ui/Icon.svelte'

  /** In the editors: when a widget with conditions shows. */
  let { when, whenMode, type = '' }: { when: readonly Condition[] | undefined; whenMode?: 'all' | 'any'; type?: string } = $props()
  const label = $derived([alertLabel(type), conditionLabel(when, whenMode)].filter(Boolean).join(' · ') || null)
</script>

{#if label}
  <span class="badge" data-testid="when-badge" title={t('when.badge', { when: label })}><Icon name="orbit" size={12} /> {label}</span>
{/if}

<style>
  .badge {
    position: absolute;
    top: 4px;
    right: 4px;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: calc(100% - 8px);
    padding: 1px 6px;
    border: 1px solid var(--sd-accent);
    border-radius: var(--sd-chip-radius, 999px);
    clip-path: var(--sd-chip-clip, none);
    background: var(--sd-bg, #050b14);
    color: var(--sd-accent);
    font-size: 11px;
    line-height: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
</style>
