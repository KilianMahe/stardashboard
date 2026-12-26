<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { ActionStatus } from '../protocol'
  import { type ActionPort, actionHint, actionMessage } from './action'

  /**
   * A button that fires one game action per click. It never repeats, never fires on its own and
   * ignores clicks while the previous one is in flight.
   */
  interface Props {
    port: ActionPort
    action: string
    label: string
    /** `active` lights the button, for a switch that shows its state. */
    active?: boolean | null
    tone?: 'accent' | 'warn' | 'danger'
    /** The game reports the setting missing on this vehicle. */
    unavailable?: boolean
    /** Added to the tooltip: how the state shown is known (« état déduit »). */
    note?: string
    /** The state is not known: « — » under the label. */
    unknown?: boolean
  }

  let { port, action, label, active = null, tone = 'accent', unavailable = false, note, unknown = false }: Props = $props()

  let busy = $state(false)
  let outcome: ActionStatus | null = $state(null)
  let clear: ReturnType<typeof setTimeout> | undefined
  const listed = $derived(port.canTrigger(action))
  const enabled = $derived(listed && !unavailable)
  /** Why the button is greyed out, shown under its label. */
  const hint = $derived(actionHint(action))
  const reason = $derived(!listed ? t('widgets.action.reason.unlisted') : unavailable ? t('widgets.action.reason.absent') : null)

  async function click(): Promise<void> {
    if (busy || !enabled) return
    busy = true
    clearTimeout(clear)
    outcome = await port.trigger(action)
    busy = false
    clear = setTimeout(() => (outcome = null), outcome === 'ok' ? 1500 : 4000)
  }
</script>

<button
  type="button"
  class="action"
  data-tone={tone}
  data-active={active}
  data-outcome={outcome}
  aria-pressed={active ?? undefined}
  disabled={!enabled}
  aria-busy={busy}
  title={(outcome
    ? t('widgets.colon', { label: action, value: `${actionMessage(outcome)}${hint ? ` (${hint})` : ''}` })
    : !listed
      ? t('widgets.colon', { label: action, value: t('widgets.action.title.unlisted') })
      : unavailable
        ? t('widgets.colon', { label: action, value: t('widgets.action.title.absent') })
        : hint
          ? t('widgets.colon', { label: action, value: hint })
          : action) + (note ? ` · ${note}` : '')}
  onclick={click}
>
  <span class="led" aria-hidden="true" data-shown={active !== null}></span>
  <span class="label">{label}</span>
  {#if outcome}
    <span class="outcome" role="status">{actionMessage(outcome)}</span>
  {:else if reason}
    <span class="outcome reason">{reason}</span>
  {:else if unknown}
    <span class="outcome reason" data-testid="state-unknown">—</span>
  {:else}
    <span class="outcome" aria-hidden="true"></span>
  {/if}
</button>

<style>
  .action {
    --tone: var(--sd-accent);

    /* Every button has the same size: the LED and the outcome line keep their row even when empty,
       and the label stays on one line. */
    display: inline-grid;
    grid-template-rows: 6px minmax(0, 1fr) 10px;
    justify-items: center;
    align-items: center;
    row-gap: 1px;
    height: var(--sd-button-height, 44px);
    min-width: 0;
    padding: 4px 8px;
    border: var(--sd-control-border, 1px solid) var(--sd-line);
    border-radius: var(--sd-radius-control);
    background: var(--sd-control);
    clip-path: var(--sd-control-clip, none);
    color: var(--sd-fg);
    font-size: calc(13px * var(--sd-font-scale, 1));
    font-weight: 600;
    letter-spacing: calc(0.06em * var(--sd-tracking, 1));
    text-transform: uppercase;
    cursor: pointer;
    transition:
      background 0.1s,
      border-color 0.1s;
  }

  [data-tone='warn'] {
    --tone: var(--sd-warn);
  }

  [data-tone='danger'] {
    --tone: var(--sd-danger);
  }

  .action:hover:enabled {
    border-color: var(--tone);
  }

  .action:active:enabled {
    background: var(--sd-control-active);
  }

  .action:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  /* Active: the tone fills it as the style says (inverse video in some), its bar underneath. */
  [data-active='true'] {
    border-color: var(--tone);
    background: var(--sd-active-texture, none), color-mix(in srgb, var(--tone) var(--sd-active-fill, 0%), var(--sd-control-active));
    color: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--sd-fg));
    box-shadow: inset 0 calc(-1 * var(--sd-active-bar, 2px)) 0 var(--tone);
  }

  .label,
  .outcome {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .led[data-shown='false'] {
    visibility: hidden;
  }

  .led {
    width: 6px;
    height: 6px;
    border-radius: var(--sd-lamp-radius, 50%);
    background: var(--sd-track);
    rotate: var(--sd-lamp-turn, 0deg);
  }

  [data-active='true'] .led {
    background: color-mix(in srgb, var(--sd-bg) var(--sd-active-fill, 0%), var(--tone));
    box-shadow: 0 0 calc(6px * var(--sd-glow, 1)) var(--tone);
  }

  [data-outcome='ok'] {
    border-color: var(--sd-ok);
  }

  [data-outcome]:not([data-outcome='ok']) {
    border-color: var(--sd-warn);
  }

  .outcome {
    font-size: calc(10px * var(--sd-font-scale, 1));
    letter-spacing: calc(0.04em * var(--sd-tracking, 1));
    text-transform: none;
    color: var(--sd-warn);
  }

  [data-outcome='ok'] .outcome {
    color: var(--sd-ok);
  }

  .reason {
    color: var(--sd-muted);
  }
</style>
