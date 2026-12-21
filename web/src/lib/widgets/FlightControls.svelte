<script lang="ts" module>
  import type { Key } from '../i18n/index.svelte'

  /** Master mode buttons: one click sends one action, lit by the mode the game reports. */
  export const FLIGHT_MODES: readonly { kind: 'nav' | 'scm' | 'quantum'; label: Key; action: string }[] = [
    { kind: 'nav', label: 'widgets.flight.nav', action: 'v_master_mode_set_nav' },
    { kind: 'scm', label: 'widgets.flight.scm', action: 'v_master_mode_set_scm' },
    { kind: 'quantum', label: 'widgets.quantum', action: 'v_set_quantum_mode' },
  ]

  /** IFCS settings shown with the modes; each is a field switch with its own toggle action. */
  export const FLIGHT_SWITCHES: readonly { field: string; label: Key }[] = [
    { field: 'ifcs_coupled', label: 'widgets.flight.coupled' },
    { field: 'ifcs_cruise', label: 'widgets.flight.cruise' },
    { field: 'ifcs_g_safe', label: 'widgets.flight.gsafe' },
  ]
</script>

<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Fields } from '../protocol'
  import type { ActionPort } from './action'
  import ActionButton from './ActionButton.svelte'
  import FieldSwitch from './FieldSwitch.svelte'
  import { masterMode } from './mode'

  /** Flight mode on click: NAV, SCM and quantum, then the main IFCS switches. */
  let { fields, port }: { fields: Fields; port: ActionPort } = $props()

  const mode = $derived(masterMode(fields))
</script>

<div class="flight">
  {#each FLIGHT_MODES as m (m.action)}
    <ActionButton {port} action={m.action} label={t(m.label)} active={mode === null ? null : mode.kind === m.kind} />
  {/each}
  {#each FLIGHT_SWITCHES as s (s.field)}
    <FieldSwitch {fields} {port} field={s.field} label={t(s.label)} />
  {/each}
</div>

<style>
  .flight {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-auto-rows: var(--sd-button-height, 44px);
    align-content: center;
    gap: 8px;
    min-height: 0;
  }
</style>
