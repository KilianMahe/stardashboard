<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import Icon from '../ui/Icon.svelte'
  import type { ActionPort } from './action'
  import ActionButton from './ActionButton.svelte'

  /**
   * Helmet: the game does not say whether the helmet is worn, only whether the air is breathable.
   * A lamp says when the helmet is needed, and a button puts it on or takes it off (one click, one
   * action).
   */
  let { fields, port }: { fields: Fields; port: ActionPort } = $props()

  const breathable = $derived(fields.breathable === undefined ? null : fields.breathable.value === true)
</script>

<div class="helmet">
  <div class="lamp" data-state={breathable === null ? 'unknown' : breathable ? 'ok' : 'warn'} role="status">
    <Icon name="wind" size={16} />
    <span>{t(breathable === null ? 'widgets.helmet.noData' : breathable ? 'widgets.helmet.breathable' : 'widgets.helmet.required')}</span>
  </div>
  <ActionButton {port} action="toggleEquipHelmet" label={t('widgets.helmet.button')} />
</div>

<style>
  .helmet {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
    grid-auto-rows: var(--sd-button-height, 44px);
    align-content: center;
    gap: 8px;
    min-height: 0;
  }

  .lamp {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    padding: 0 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    clip-path: var(--sd-control-clip, none);
    font-size: calc(13px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.06em * var(--sd-tracking, 1));
    text-transform: uppercase;
    color: var(--sd-dim);
    white-space: nowrap;
    overflow: hidden;
  }

  .lamp[data-state='ok'] {
    border-color: color-mix(in srgb, var(--sd-ok) 50%, transparent);
    color: var(--sd-ok);
  }

  .lamp[data-state='warn'] {
    border-color: var(--sd-warn);
    background: color-mix(in srgb, var(--sd-warn) 14%, transparent);
    color: var(--sd-warn);
  }
</style>
