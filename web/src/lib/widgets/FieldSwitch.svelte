<script lang="ts">
  import { fieldDef } from '../catalog'
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import { type ActionPort, switchState } from './action'
  import ActionButton from './ActionButton.svelte'

  /**
   * A switch for a field the game can toggle (gear, lights, decoupled…): it shows the field's
   * state and fires the field's own action on click. A cycle field (transformation) gets one
   * button per direction.
   */
  interface Props {
    fields: Fields
    port: ActionPort
    field: string
    label?: string
  }

  let { fields, port, field, label }: Props = $props()

  const def = $derived(fieldDef(field))
  const state = $derived(switchState(def, fields[field]?.value))
  const text = $derived(fields[field]?.text)
</script>

{#if def?.access.kind === 'toggle'}
  <ActionButton {port} action={def.access.action} label={label ?? def.label} active={state.on} unavailable={!state.available} />
{:else if def?.access.kind === 'cycle'}
  <div class="cycle">
    <ActionButton {port} action={def.access.back} label="‹" />
    <span class="state" title={def.longLabel}>{label ?? def.label}<b>{text ?? '—'}</b></span>
    <ActionButton {port} action={def.access.forward} label="›" />
  </div>
{:else}
  <span class="readonly" title={t('widgets.fieldSwitch.readonly')}>{label ?? def?.label ?? field}</span>
{/if}

<style>
  .cycle {
    display: flex;
    align-items: stretch;
    gap: 4px;
  }

  .state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 90px;
    font-size: 11px;
    letter-spacing: 0.1em;
    color: var(--sd-dim);
  }

  b {
    font-size: 14px;
    color: var(--sd-fg);
  }

  .readonly {
    color: var(--sd-muted);
  }
</style>
