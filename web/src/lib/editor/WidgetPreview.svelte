<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import WidgetHost from '../screens/WidgetHost.svelte'
  import type { Widget } from '../screens/schema'
  import { alertLabel, conditionLabel, isRule, rulesMet, type Rule } from '../screens/when'
  import Panel from '../ui/Panel.svelte'
  import type { ActionPort } from '../widgets/action'
  import { sampleFields } from './sample'

  /**
   * The preview of a widget in its settings window (ticket 509): drawn at its real size and
   * proportions (its box on the dashboard or on the game's screen), then shrunk to fit, so that
   * every setting shows as it will be: size, scale, opacity, frame, data, limits. On example values
   * when asked, or when the game sends nothing. Never hidden by its conditions: their state is said
   * below.
   */
  interface Props {
    widget: Widget
    /** Live data from the bridge. */
    fields: Fields
    port: ActionPort
    /** The widget's real box, in CSS pixels. */
    width: number
    height: number
    /** Zoom of the content inside the box (the overlay's scale). */
    zoom?: number
    opacity?: number
    /** The panel without background nor border. */
    bare?: boolean
    /** Theme variables of the screen. */
    style?: string
    /** More about when it shows (the overlay's contexts). */
    shownIn?: string
  }

  let { widget, fields, port, width, height, zoom = 1, opacity = 1, bare = false, style = '', shownIn }: Props = $props()

  const SAMPLES = sampleFields()
  // Example values by default, so that every setting shows (thresholds, bounds, colours) even on
  // foot or without the game; the player may switch to the game's values.
  let sample = $state(true)
  const data = $derived(sample ? SAMPLES : fields)

  let areaWidth = $state(0)
  let areaHeight = $state(0)
  /** Shrinks (or grows a little) the real box to the room of the preview. */
  const fit = $derived(width > 0 && height > 0 && areaWidth > 0 && areaHeight > 0 ? Math.min(areaWidth / width, areaHeight / height, 2) : 1)

  const rules = $derived((widget.when ?? []).filter(isRule) as Rule[])
  const summary = $derived([alertLabel(widget.type), conditionLabel(widget.when, widget.whenMode)].filter(Boolean).join(' · '))
  const met = $derived(rules.length > 0 ? rulesMet(rules, widget.whenMode, fields) : null)
</script>

<div class="preview-wrap">
  <div class="area" inert bind:clientWidth={areaWidth} bind:clientHeight={areaHeight}>
    <div class="box" data-testid="widget-preview" style:width="{width}px" style:height="{height}px" style:zoom={fit} style:opacity {style}>
      <div class="zoom" style:zoom>
        {#if widget.title || bare}
          <Panel title={widget.title ?? ''} tone={widget.tone} icon={widget.icon} header={!widget.hideHeader} {bare}>
            <WidgetHost {widget} fields={data} {port} />
          </Panel>
        {:else}
          <WidgetHost {widget} fields={data} {port} />
        {/if}
      </div>
    </div>
  </div>
  <div class="status" data-testid="widget-preview-status">
    <label class="check">
      <input type="checkbox" bind:checked={sample} data-testid="preview-sample" />
      <span>{t('editor.preview.sample')}</span>
    </label>
    {#if summary}
      <p>
        {t('editor.preview.when', { when: summary })}
        {#if met !== null}<strong class={met ? 'ok' : 'off'}>{t(met ? 'editor.when.status.met' : 'editor.when.status.unmet')}</strong>{/if}
      </p>
    {/if}
    {#if shownIn}<p>{shownIn}</p>{/if}
  </div>
</div>

<style>
  .preview-wrap {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
  }

  .area {
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    overflow: hidden;
  }

  .box {
    display: flex;
    flex-direction: column;
    background: var(--sd-bg);
    color: var(--sd-fg);
  }

  .zoom {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .zoom > :global(*) {
    flex: 1;
    min-height: 0;
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    color: var(--sd-dim);
    font-size: 0.78rem;
  }

  .status p {
    margin: 0;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
  }

  .ok {
    color: var(--sd-ok);
  }

  .off {
    color: var(--sd-warn);
  }
</style>
