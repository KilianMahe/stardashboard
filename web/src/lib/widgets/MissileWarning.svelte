<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { missileWarning } from '../screens/when'
  import Icon from '../ui/Icon.svelte'

  /**
   * "Incoming missile" (ticket 491): the game's warning light `ann_misl`, nothing more. The game
   * gives neither a count nor a distance, so none is shown. Outside the editors, the widget only
   * shows while the warning is on.
   */
  let { fields }: { fields: Fields } = $props()

  const warning = $derived(missileWarning(fields))
</script>

<div
  class="missile"
  role="status"
  aria-live="assertive"
  data-level={warning?.level ?? 'none'}
  data-flashing={warning?.flashing || undefined}
  data-testid="missile-warning"
>
  <Icon name="siren" size={20} />
  <span class="text">{t('widgets.missile.incoming')}</span>
</div>

<style>
  .missile {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    height: 100%;
    min-height: 0;
    padding: 4px 10px;
    border: 2px solid var(--sd-line, currentColor);
    border-radius: 6px;
    color: var(--sd-muted, currentColor);
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .missile[data-level='minor'] {
    border-color: var(--sd-warn);
    color: var(--sd-warn);
  }

  .missile[data-level='major'] {
    border-color: var(--sd-danger);
    color: var(--sd-danger);
    background: color-mix(in srgb, var(--sd-danger) 14%, transparent);
  }

  .missile[data-flashing] {
    animation: blink 0.8s steps(2, start) infinite;
  }

  @keyframes blink {
    to {
      visibility: hidden;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .missile[data-flashing] {
      animation: none;
    }
  }
</style>
